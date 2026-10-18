import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { LedgerService } from '../database/ledger.service';
import { AuditService } from '../auth/audit.service';
import { RazorpayAdapter } from '../payments/razorpay.adapter';
import {
  OrderStatus,
  RefundStatus,
  RefundDto,
  RefundEligibilityDto,
  CancellationAssessmentDto,
  AuthenticatedUser,
  RoleType,
  hasRole,
  formatPaiseToInr,
} from '@localbite/shared-types';

@Injectable()
export class RefundsService {
  private readonly logger = new Logger(RefundsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
    private readonly audit: AuditService,
    private readonly razorpayAdapter: RazorpayAdapter,
  ) {}

  /**
   * Assesses cancellation eligibility and refundable amount for an order.
   */
  async assessCancellationEligibility(
    orderId: string,
    user: AuthenticatedUser,
  ): Promise<CancellationAssessmentDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        paymentAttempts: {
          where: { status: 'CAPTURED' },
        },
      },
    });

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }

    const isOps = hasRole(user, [RoleType.ADMIN_OPS, RoleType.SUPER_ADMIN]);
    if (!isOps && order.customerId !== user.id) {
      throw new ForbiddenException('You do not have access to this order');
    }

    const totalPaise = Number(order.totalPaise);
    const foodSubtotalPaise = Number(order.foodSubtotalPaise);

    switch (order.status) {
      case 'PLACED':
        return {
          orderId,
          currentStatus: order.status.toLowerCase() as OrderStatus,
          eligibleForCancellation: true,
          eligibleRefundPaise: totalPaise,
          formattedEligibleRefund: formatPaiseToInr(totalPaise),
          cancellationFeePaise: 0,
          reasonCode: 'PRE_ACCEPTANCE_FULL_REFUND',
          explanation: 'Food preparation has not started. Full refund is eligible.',
        };

      case 'ACCEPTED':
      case 'PREPARING':
        // If already preparing, food subtotal is retained by vendor, customer refunded delivery & platform fees
        const refundablePostPrep = Math.max(0, totalPaise - foodSubtotalPaise);
        return {
          orderId,
          currentStatus: order.status.toLowerCase() as OrderStatus,
          eligibleForCancellation: true,
          eligibleRefundPaise: refundablePostPrep,
          formattedEligibleRefund: formatPaiseToInr(refundablePostPrep),
          cancellationFeePaise: foodSubtotalPaise,
          reasonCode: 'FOOD_PREP_COMMENCED',
          explanation:
            'Vendor has commenced food preparation. Food amount is retained for kitchen cost; fees are refundable.',
        };

      case 'READY_FOR_PICKUP':
      case 'PICKED_UP':
      case 'EN_ROUTE':
        return {
          orderId,
          currentStatus: order.status.toLowerCase() as OrderStatus,
          eligibleForCancellation: isOps, // Ops staff can cancel in-flight in emergency
          eligibleRefundPaise: 0,
          formattedEligibleRefund: formatPaiseToInr(0),
          cancellationFeePaise: totalPaise,
          reasonCode: 'IN_FLIGHT_DISPATCH',
          explanation:
            'Order is ready or in-flight with delivery partner. Standard cancellation is closed.',
        };

      case 'DELIVERED':
        return {
          orderId,
          currentStatus: order.status.toLowerCase() as OrderStatus,
          eligibleForCancellation: false,
          eligibleRefundPaise: 0,
          formattedEligibleRefund: formatPaiseToInr(0),
          cancellationFeePaise: totalPaise,
          reasonCode: 'ORDER_ALREADY_DELIVERED',
          explanation: 'Order has already been delivered. Please open a support dispute.',
        };

      case 'CANCELLED':
      case 'DELIVERY_FAILED':
        return {
          orderId,
          currentStatus: order.status.toLowerCase() as OrderStatus,
          eligibleForCancellation: false,
          eligibleRefundPaise: 0,
          formattedEligibleRefund: formatPaiseToInr(0),
          cancellationFeePaise: 0,
          reasonCode: 'ALREADY_TERMINATED',
          explanation: 'Order is already cancelled or terminated.',
        };

      default:
        return {
          orderId,
          currentStatus: (order.status as string).toLowerCase() as OrderStatus,
          eligibleForCancellation: false,
          eligibleRefundPaise: 0,
          formattedEligibleRefund: formatPaiseToInr(0),
          cancellationFeePaise: 0,
          reasonCode: 'UNSUPPORTED_STATUS',
          explanation: 'Cancellation policy cannot be evaluated for this status.',
        };
    }
  }

  /**
   * Processes a customer cancellation request with race-condition safety.
   */
  async requestCancellation(
    orderId: string,
    reason: string,
    user: AuthenticatedUser,
  ): Promise<{ status: string; orderStatus: string; refundIssued: boolean; refundPaise: number }> {
    const assessment = await this.assessCancellationEligibility(orderId, user);
    if (!assessment.eligibleForCancellation) {
      throw new BadRequestException({
        code: 'CANCELLATION_INELIGIBLE',
        message: assessment.explanation,
        reasonCode: assessment.reasonCode,
      });
    }

    return this.prisma.runInTransaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          paymentAttempts: {
            where: { status: 'CAPTURED' },
            take: 1,
          },
        },
      });

      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found`);
      }

      if (order.status === 'CANCELLED' || order.status === 'DELIVERED') {
        throw new ConflictException(`Order cannot be cancelled in status ${order.status}`);
      }

      // If PLACED (no vendor acceptance yet), immediately cancel
      if (order.status === 'PLACED') {
        await tx.order.update({
          where: { id: orderId },
          data: {
            status: 'CANCELLED',
            cancelledAt: new Date(),
            cancellationReason: reason,
            cancellationStatus: 'APPROVED',
            cancellationRequestedAt: new Date(),
            cancellationProcessedAt: new Date(),
            cancellationProcessedBy: user.id,
            version: { increment: 1 },
          },
        });

        await tx.orderStatusEvent.create({
          data: {
            orderId,
            fromStatus: order.status,
            toStatus: 'CANCELLED',
            actorId: user.id,
            actorKind: 'customer',
            reasonCode: 'CUSTOMER_CANCELLED',
            metadataJson: { reason },
          },
        });

        // If captured payment exists, issue immediate full refund
        const capturedAttempt = order.paymentAttempts[0];
        let refundIssued = false;
        let refundPaise = 0;

        if (capturedAttempt && Number(capturedAttempt.amountPaise) > 0) {
          refundPaise = Number(capturedAttempt.amountPaise);
          const refund = await tx.refund.create({
            data: {
              orderId,
              paymentAttemptId: capturedAttempt.id,
              amountPaise: capturedAttempt.amountPaise,
              reasonCode: 'CUSTOMER_PRE_ACCEPT_CANCELLATION',
              status: 'APPROVED',
              requestedBy: user.id,
              approvalNotes: 'Auto-approved: cancellation before vendor acceptance',
              idempotencyKey: `cancel_rfnd_${orderId}`,
            },
          });

          refundIssued = true;

          // Perform provider initiation and ledger posting asynchronously / safely
          setImmediate(() => {
            this.executeApprovedRefund(refund.id, user).catch((e) =>
              this.logger.error(`Async execution for cancellation refund failed: ${e.message}`),
            );
          });
        }

        await this.audit.logEvent({
          actorUserId: user.id,
          action: 'ORDER_CANCELLED_AUTO_APPROVED',
          resourceType: 'order',
          resourceId: orderId,
          diff: { reason, refundPaise },
        });

        return {
          status: 'ok',
          orderStatus: 'cancelled',
          refundIssued,
          refundPaise,
        };
      } else {
        // In-flight or preparing: record cancellation request for review
        await tx.order.update({
          where: { id: orderId },
          data: {
            cancellationReason: reason,
            cancellationStatus: 'REQUESTED',
            cancellationRequestedAt: new Date(),
            version: { increment: 1 },
          },
        });

        await this.audit.logEvent({
          actorUserId: user.id,
          action: 'ORDER_CANCELLATION_REQUESTED',
          resourceType: 'order',
          resourceId: orderId,
          diff: { reason, currentStatus: order.status },
        });

        return {
          status: 'ok',
          orderStatus: order.status.toLowerCase(),
          refundIssued: false,
          refundPaise: 0,
        };
      }
    });
  }

  /**
   * Assesses total and remaining refundable capacity for an order.
   * INVARIANT: Total completed + approved refunds cannot exceed captured payment amount.
   */
  async evaluateRefundEligibility(orderId: string): Promise<RefundEligibilityDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        paymentAttempts: {
          where: { status: 'CAPTURED' },
        },
        refunds: {
          where: { status: { not: 'REJECTED' } },
        },
      },
    });

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }

    const capturedPaymentPaise = order.paymentAttempts.reduce(
      (sum, p) => sum + Number(p.amountPaise),
      0,
    );

    const previouslyRefundedPaise = order.refunds.reduce(
      (sum, r) => sum + Number(r.amountPaise),
      0,
    );

    const remainingRefundablePaise = Math.max(0, capturedPaymentPaise - previouslyRefundedPaise);

    return {
      orderId,
      capturedPaymentPaise,
      previouslyRefundedPaise,
      remainingRefundablePaise,
      maxRefundPaise: remainingRefundablePaise,
      isEligible: remainingRefundablePaise > 0,
      recommendedPaise: remainingRefundablePaise,
      reason:
        remainingRefundablePaise > 0
          ? `Available balance: ${formatPaiseToInr(remainingRefundablePaise)}`
          : 'Payment already fully refunded or not captured.',
    };
  }

  /**
   * Proposes or creates a refund request with validation against remaining refundable amount.
   */
  async createRefundRequest(params: {
    orderId: string;
    amountPaise: number;
    reasonCode: string;
    approvalNotes?: string;
    requestedByUser: AuthenticatedUser;
  }): Promise<RefundDto> {
    const eligibility = await this.evaluateRefundEligibility(params.orderId);

    if (params.amountPaise <= 0) {
      throw new BadRequestException('Refund amount must be strictly greater than 0 paise');
    }

    if (params.amountPaise > eligibility.remainingRefundablePaise) {
      throw new BadRequestException({
        code: 'EXCEEDS_REFUNDABLE_CAPACITY',
        message: `Requested refund of ${formatPaiseToInr(params.amountPaise)} exceeds available remaining capacity (${formatPaiseToInr(eligibility.remainingRefundablePaise)})`,
        remainingRefundablePaise: eligibility.remainingRefundablePaise,
      });
    }

    const order = await this.prisma.order.findUnique({
      where: { id: params.orderId },
      include: {
        paymentAttempts: {
          where: { status: 'CAPTURED' },
          take: 1,
        },
      },
    });

    const capturedAttempt = order?.paymentAttempts[0];
    if (!capturedAttempt) {
      throw new BadRequestException('No captured payment found for this order');
    }

    const idempotencyKey = `rfnd_req_${params.orderId}_${params.amountPaise}_${Date.now()}`;

    const refund = await this.prisma.refund.create({
      data: {
        orderId: params.orderId,
        paymentAttemptId: capturedAttempt.id,
        amountPaise: BigInt(params.amountPaise),
        reasonCode: params.reasonCode,
        status: 'REQUESTED',
        requestedBy: params.requestedByUser.id,
        approvalNotes: params.approvalNotes || null,
        idempotencyKey,
      },
      include: {
        order: { select: { publicOrderNo: true } },
      },
    });

    await this.audit.logEvent({
      actorUserId: params.requestedByUser.id,
      actorRole: params.requestedByUser.roles[0]?.role,
      action: 'REFUND_REQUESTED',
      resourceType: 'refund',
      resourceId: refund.id,
      diff: {
        orderId: params.orderId,
        amountPaise: params.amountPaise,
        reasonCode: params.reasonCode,
      },
    });

    return this.mapRefundToDto(refund);
  }

  /**
   * Approves an existing refund and executes provider refund and ledger posting.
   * Maker-checker separation: approver cannot approve their own high-value refund request.
   */
  async approveRefund(
    refundId: string,
    approver: AuthenticatedUser,
    approvalNotes?: string,
  ): Promise<RefundDto> {
    const isSupervisor = hasRole(approver, [
      RoleType.SUPER_ADMIN,
      RoleType.FINANCE_ADMIN,
      RoleType.SUPPORT_SUPERVISOR,
      RoleType.FINANCE_APPROVER,
    ]);

    if (!isSupervisor) {
      throw new ForbiddenException(
        'Insufficient permissions: Refund approval requires SUPPORT_SUPERVISOR, FINANCE_ADMIN or SUPER_ADMIN',
      );
    }

    const refund = await this.prisma.refund.findUnique({
      where: { id: refundId },
      include: {
        order: { select: { publicOrderNo: true } },
      },
    });

    if (!refund) {
      throw new NotFoundException(`Refund ${refundId} not found`);
    }

    if (refund.status === 'PROCESSED' || refund.status === 'COMPLETED') {
      return this.mapRefundToDto(refund); // Idempotent short-circuit
    }

    if (refund.status === 'REJECTED') {
      throw new BadRequestException('Cannot approve an already rejected refund');
    }

    // Maker-checker dual control: user cannot approve own refund if above 5,000 INR (500,000 paise)
    if (refund.requestedBy === approver.id && Number(refund.amountPaise) > 500000) {
      throw new ForbiddenException({
        code: 'DUAL_CONTROL_VIOLATION',
        message: 'Dual control required: requester cannot approve high-value refund request',
      });
    }

    await this.prisma.refund.update({
      where: { id: refundId },
      data: {
        status: 'APPROVED',
        approvedBy: approver.id,
        approvalNotes: approvalNotes || refund.approvalNotes,
      },
    });

    // Execute provider refund & double-entry ledger posting
    await this.executeApprovedRefund(refund.id, approver);

    const finalized = await this.prisma.refund.findUnique({
      where: { id: refundId },
      include: {
        order: { select: { publicOrderNo: true } },
      },
    });

    await this.audit.logEvent({
      actorUserId: approver.id,
      actorRole: approver.roles[0]?.role,
      action: 'REFUND_APPROVED',
      resourceType: 'refund',
      resourceId: refundId,
      diff: { amountPaise: Number(refund.amountPaise), approvedBy: approver.id },
    });

    return this.mapRefundToDto(finalized);
  }

  /**
   * Rejects a refund request with documented reason.
   */
  async rejectRefund(
    refundId: string,
    approver: AuthenticatedUser,
    rejectionReason: string,
  ): Promise<RefundDto> {
    const isSupervisor = hasRole(approver, [
      RoleType.SUPER_ADMIN,
      RoleType.FINANCE_ADMIN,
      RoleType.SUPPORT_SUPERVISOR,
      RoleType.FINANCE_APPROVER,
    ]);

    if (!isSupervisor) {
      throw new ForbiddenException('Insufficient permissions to reject refund');
    }

    const refund = await this.prisma.refund.findUnique({
      where: { id: refundId },
      include: {
        order: { select: { publicOrderNo: true } },
      },
    });

    if (!refund) {
      throw new NotFoundException(`Refund ${refundId} not found`);
    }

    if (refund.status === 'PROCESSED' || refund.status === 'COMPLETED') {
      throw new BadRequestException('Cannot reject an already processed refund');
    }

    const updated = await this.prisma.refund.update({
      where: { id: refundId },
      data: {
        status: 'REJECTED',
        approvedBy: approver.id,
        failureReason: rejectionReason,
      },
      include: {
        order: { select: { publicOrderNo: true } },
      },
    });

    await this.audit.logEvent({
      actorUserId: approver.id,
      actorRole: approver.roles[0]?.role,
      action: 'REFUND_REJECTED',
      resourceType: 'refund',
      resourceId: refundId,
      diff: { rejectionReason },
    });

    return this.mapRefundToDto(updated);
  }

  /**
   * Executes approved refund via Razorpay adapter and records double-entry ledger journals.
   */
  async executeApprovedRefund(refundId: string, _actor?: AuthenticatedUser): Promise<void> {
    const refund = await this.prisma.refund.findUnique({
      where: { id: refundId },
      include: {
        order: {
          include: { outlet: true },
        },
        paymentAttempt: true,
      },
    });

    if (!refund) return;

    // 1. Mark PROCESSING
    await this.prisma.refund.update({
      where: { id: refund.id },
      data: { status: 'PROCESSING' },
    });

    try {
      // 2. Invoke provider refund outside DB transaction
      const providerPaymentId = refund.paymentAttempt.providerPaymentId || 'pay_test_sandbox';
      const providerRes = await this.razorpayAdapter.createRefund({
        paymentId: providerPaymentId,
        amountPaise: Number(refund.amountPaise),
        receipt: `rfnd_${refund.id.substring(0, 8)}`,
      });

      // 3. Post Balanced Double-Entry Financial Ledger Journal
      // Ensure ledger accounts
      const vendorAccountId = await this.ledgerService.ensureAccount(
        'vendor',
        refund.order.outlet.vendorId,
        'payable',
      );
      const gatewayClearingAccountId = await this.ledgerService.ensureAccount(
        'platform',
        null,
        'gateway_clearing',
      );

      const refundPaise = refund.amountPaise;

      // Post balanced journal: Debit vendor_payable, Credit gateway_clearing
      await this.ledgerService.postJournalTransaction({
        referenceType: 'refund',
        referenceId: refund.id,
        journalType: 'REFUND_POSTING',
        uniqueKey: `refund_journal_${refund.id}`,
        orderId: refund.orderId,
        entries: [
          {
            accountId: vendorAccountId,
            direction: 'debit',
            amountPaise: refundPaise,
          },
          {
            accountId: gatewayClearingAccountId,
            direction: 'credit',
            amountPaise: refundPaise,
          },
        ],
      });

      // 4. Mark refund PROCESSED
      await this.prisma.refund.update({
        where: { id: refund.id },
        data: {
          status: 'PROCESSED',
          providerRefundId: providerRes.id,
          processedAt: new Date(),
        },
      });

      this.logger.log(`Refund ${refund.id} processed successfully: providerRef ${providerRes.id}`);
    } catch (err: unknown) {
      this.logger.error(`Refund execution failed for ${refund.id}: ${(err as Error).message}`);
      await this.prisma.refund.update({
        where: { id: refund.id },
        data: {
          status: 'FAILED',
          failureReason: (err as Error).message,
        },
      });
    }
  }

  /**
   * Lists refunds for operations management.
   */
  async listRefunds(params: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ refunds: RefundDto[]; total: number }> {
    const where: any = {};
    if (params.status) {
      where.status = params.status.toUpperCase();
    }

    const limit = Math.min(Math.max(params.limit || 20, 1), 100);
    const offset = Math.max(params.offset || 0, 0);

    const [refunds, total] = await Promise.all([
      this.prisma.refund.findMany({
        where,
        include: { order: { select: { publicOrderNo: true } } },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.refund.count({ where }),
    ]);

    return {
      refunds: refunds.map((r) => this.mapRefundToDto(r)),
      total,
    };
  }

  /**
   * Retrieves single refund by ID.
   */
  async getRefund(refundId: string): Promise<RefundDto> {
    const refund = await this.prisma.refund.findUnique({
      where: { id: refundId },
      include: { order: { select: { publicOrderNo: true } } },
    });
    if (!refund) {
      throw new NotFoundException(`Refund ${refundId} not found`);
    }
    return this.mapRefundToDto(refund);
  }

  /**
   * Lists all refunds for a specific order.
   */
  async getOrderRefunds(orderId: string): Promise<RefundDto[]> {
    const refunds = await this.prisma.refund.findMany({
      where: { orderId },
      include: { order: { select: { publicOrderNo: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return refunds.map((r) => this.mapRefundToDto(r));
  }

  private mapRefundToDto(r: any): RefundDto {
    const amountNum = Number(r.amountPaise);
    return {
      id: r.id,
      orderId: r.orderId,
      publicOrderNo: r.order?.publicOrderNo || 'N/A',
      paymentAttemptId: r.paymentAttemptId,
      providerRefundId: r.providerRefundId,
      amountPaise: amountNum,
      formattedAmount: formatPaiseToInr(amountNum),
      reasonCode: r.reasonCode,
      status: r.status.toLowerCase() as RefundStatus,
      requestedBy: r.requestedBy,
      approvedBy: r.approvedBy,
      approvalNotes: r.approvalNotes,
      failureReason: r.failureReason,
      idempotencyKey: r.idempotencyKey,
      createdAt: r.createdAt.toISOString(),
      processedAt: r.processedAt ? r.processedAt.toISOString() : null,
    };
  }
}
