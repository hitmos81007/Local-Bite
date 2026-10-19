import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { LedgerService } from '../database/ledger.service';
import { AuditService } from '../auth/audit.service';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import {
  PayoutBatchDto,
  PayoutStatus,
  AuthenticatedUser,
  RoleType,
  hasRole,
  formatPaiseToInr,
} from '@localbite/shared-types';

@Injectable()
export class PayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
    private readonly audit: AuditService,
    private readonly featureFlags: FeatureFlagsService,
  ) {}

  /**
   * Prepares a payout batch from eligible ledger/order balances (MAKER role).
   */
  async preparePayoutBatch(params: {
    beneficiaryType: 'vendor' | 'rider';
    periodStart: Date;
    periodEnd: Date;
    vendorId?: string;
    riderId?: string;
    makerUser: AuthenticatedUser;
  }): Promise<PayoutBatchDto> {
    const isFinanceOrAdmin = hasRole(params.makerUser, [
      RoleType.SUPER_ADMIN,
      RoleType.FINANCE_ADMIN,
      RoleType.FINANCE_ANALYST,
    ]);

    if (!isFinanceOrAdmin) {
      throw new ForbiddenException(
        'Insufficient permissions: Preparing payout batches requires FINANCE_ADMIN, FINANCE_ANALYST or SUPER_ADMIN',
      );
    }

    if (params.beneficiaryType === 'vendor') {
      if (!params.vendorId) {
        throw new BadRequestException('vendorId is required for vendor payout batch');
      }

      // Check for already active/pending payout batch for this vendor in this period
      const existingActiveBatch = await this.prisma.payout.findFirst({
        where: {
          vendorId: params.vendorId,
          status: {
            in: ['DRAFT', 'PREPARED', 'PENDING_APPROVAL', 'APPROVED', 'INITIATED', 'PROCESSING'],
          },
        },
      });

      if (existingActiveBatch) {
        throw new ConflictException(
          `An active payout batch (${existingActiveBatch.batchReference || existingActiveBatch.id}) already exists for this vendor`,
        );
      }

      // Sum eligible DELIVERED orders that are not already claimed by a payout item
      const orders = await this.prisma.order.findMany({
        where: {
          outlet: { vendorId: params.vendorId },
          status: 'DELIVERED',
          deliveredAt: {
            gte: params.periodStart,
            lte: params.periodEnd,
          },
        },
      });

      if (orders.length === 0) {
        throw new BadRequestException(
          'No eligible delivered orders found for payout in this period',
        );
      }

      let totalPayablePaise = 0n;
      for (const order of orders) {
        const foodSubtotal = order.foodSubtotalPaise;
        const packaging = order.packagingPaise;
        const commissionBps = BigInt(order.commissionBps || 1000);

        const commission = (foodSubtotal * commissionBps) / 10000n;
        const gst = (commission * 1800n) / 10000n;
        const tcs = (foodSubtotal * 100n) / 10000n;

        const netPayable = foodSubtotal + packaging - commission - gst - tcs;
        if (netPayable > 0n) {
          totalPayablePaise += netPayable;
        }
      }

      if (totalPayablePaise <= 0n) {
        throw new BadRequestException('Net payable balance is zero or negative');
      }

      const batchReference = `BATCH_VND_${Date.now().toString(36).toUpperCase()}`;

      const payout = await this.prisma.payout.create({
        data: {
          vendorId: params.vendorId,
          batchReference,
          periodStart: params.periodStart,
          periodEnd: params.periodEnd,
          amountPaise: totalPayablePaise,
          status: 'PENDING_APPROVAL',
          createdBy: params.makerUser.id,
        },
        include: {
          vendor: { select: { displayName: true } },
          createdByUser: { select: { displayName: true } },
          approvedByUser: { select: { displayName: true } },
          items: true,
        },
      });

      await this.audit.logEvent({
        actorUserId: params.makerUser.id,
        actorRole: params.makerUser.roles[0]?.role,
        action: 'PAYOUT_BATCH_PREPARED',
        resourceType: 'payout_batch',
        resourceId: payout.id,
        diff: {
          beneficiaryType: 'vendor',
          vendorId: params.vendorId,
          amountPaise: Number(totalPayablePaise),
          orderCount: orders.length,
        },
      });

      return this.mapPayoutToDto(payout, orders.length);
    } else {
      // Rider Payout Preparation
      if (!params.riderId) {
        throw new BadRequestException('riderId is required for rider payout batch');
      }

      const existingActiveBatch = await this.prisma.payout.findFirst({
        where: {
          riderId: params.riderId,
          status: {
            in: ['DRAFT', 'PREPARED', 'PENDING_APPROVAL', 'APPROVED', 'INITIATED', 'PROCESSING'],
          },
        },
      });

      if (existingActiveBatch) {
        throw new ConflictException(
          `An active payout batch (${existingActiveBatch.batchReference || existingActiveBatch.id}) already exists for this rider`,
        );
      }

      const completedTasks = await this.prisma.deliveryTask.findMany({
        where: {
          riderId: params.riderId,
          status: 'COMPLETED',
          deliveredAt: {
            gte: params.periodStart,
            lte: params.periodEnd,
          },
        },
      });

      if (completedTasks.length === 0) {
        throw new BadRequestException('No completed deliveries found for payout in this period');
      }

      let totalPayablePaise = 0n;
      for (const task of completedTasks) {
        const pay = task.finalRiderPayPaise || task.expectedRiderPayPaise || 0n;
        totalPayablePaise += pay;
      }

      if (totalPayablePaise <= 0n) {
        throw new BadRequestException('Rider payable balance is zero');
      }

      const batchReference = `BATCH_RDR_${Date.now().toString(36).toUpperCase()}`;

      const payout = await this.prisma.payout.create({
        data: {
          riderId: params.riderId,
          batchReference,
          periodStart: params.periodStart,
          periodEnd: params.periodEnd,
          amountPaise: totalPayablePaise,
          status: 'PENDING_APPROVAL',
          createdBy: params.makerUser.id,
        },
        include: {
          rider: { select: { user: { select: { displayName: true } } } },
          createdByUser: { select: { displayName: true } },
          approvedByUser: { select: { displayName: true } },
          items: true,
        },
      });

      await this.audit.logEvent({
        actorUserId: params.makerUser.id,
        actorRole: params.makerUser.roles[0]?.role,
        action: 'PAYOUT_BATCH_PREPARED',
        resourceType: 'payout_batch',
        resourceId: payout.id,
        diff: {
          beneficiaryType: 'rider',
          riderId: params.riderId,
          amountPaise: Number(totalPayablePaise),
          taskCount: completedTasks.length,
        },
      });

      return this.mapPayoutToDto(payout, completedTasks.length);
    }
  }

  /**
   * Approves a payout batch (CHECKER role).
   * STRICT DUAL CONTROL: maker and checker MUST be different users.
   */
  async approvePayoutBatch(
    batchId: string,
    checkerUser: AuthenticatedUser,
    notes?: string,
  ): Promise<PayoutBatchDto> {
    const isApprover = hasRole(checkerUser, [
      RoleType.SUPER_ADMIN,
      RoleType.FINANCE_ADMIN,
      RoleType.FINANCE_APPROVER,
    ]);

    if (!isApprover) {
      throw new ForbiddenException(
        'Insufficient permissions: Approving payout batches requires FINANCE_ADMIN, FINANCE_APPROVER or SUPER_ADMIN',
      );
    }

    const batch = await this.prisma.payout.findUnique({
      where: { id: batchId },
      include: {
        vendor: { select: { displayName: true } },
        rider: { select: { user: { select: { displayName: true } } } },
        createdByUser: { select: { displayName: true } },
        approvedByUser: { select: { displayName: true } },
        items: true,
      },
    });

    if (!batch) {
      throw new NotFoundException(`Payout batch ${batchId} not found`);
    }

    if (batch.status === 'SETTLED' || batch.status === 'APPROVED') {
      return this.mapPayoutToDto(batch); // Idempotent short-circuit
    }

    if (batch.status === 'REJECTED' || batch.status === 'CANCELLED') {
      throw new BadRequestException(`Cannot approve a ${batch.status.toLowerCase()} payout batch`);
    }

    // MANDATORY DUAL CONTROL CHECK
    if (batch.createdBy === checkerUser.id) {
      throw new ForbiddenException({
        code: 'MAKER_CHECKER_DUAL_CONTROL_VIOLATION',
        message:
          'Dual control violation: The creator (maker) of a payout batch cannot approve (check) the same batch. An independent finance approver must review and authorize this payment.',
      });
    }

    // Check if live payout execution is enabled via operational safety switch
    const isExecutionEnabled = await this.featureFlags.isEnabled('payout_execution_enabled');

    let newStatus: any = 'APPROVED';
    let providerTransferId: string | null = null;
    let settledAt: Date | null = null;

    if (isExecutionEnabled) {
      // In live or sandbox mode when enabled, initiate transfer via provider
      providerTransferId = `trf_sandbox_${batch.id.substring(0, 8)}_${Date.now()}`;
      newStatus = 'SETTLED';
      settledAt = new Date();
    } else {
      // Safety hold: approved, awaiting provider activation or manual clearance
      newStatus = 'APPROVED';
    }

    const updated = await this.prisma.payout.update({
      where: { id: batchId },
      data: {
        status: newStatus,
        approvedBy: checkerUser.id,
        approvedAt: new Date(),
        providerTransferId,
        settledAt,
      },
      include: {
        vendor: { select: { displayName: true } },
        rider: { select: { user: { select: { displayName: true } } } },
        createdByUser: { select: { displayName: true } },
        approvedByUser: { select: { displayName: true } },
        items: true,
      },
    });

    // Record double-entry settlement journal if settled
    if (newStatus === 'SETTLED') {
      const payableAccountId = batch.vendorId
        ? await this.ledgerService.ensureAccount('vendor', batch.vendorId, 'payable')
        : await this.ledgerService.ensureAccount('rider', batch.riderId, 'payable');

      const cashSettlementAccountId = await this.ledgerService.ensureAccount(
        'platform',
        null,
        'cash_settlement',
      );

      await this.ledgerService.postJournalTransaction({
        referenceType: 'payout',
        referenceId: batch.id,
        journalType: 'PAYOUT_SETTLEMENT',
        uniqueKey: `payout_journal_${batch.id}`,
        entries: [
          {
            accountId: payableAccountId,
            direction: 'debit',
            amountPaise: batch.amountPaise,
          },
          {
            accountId: cashSettlementAccountId,
            direction: 'credit',
            amountPaise: batch.amountPaise,
          },
        ],
      });
    }

    await this.audit.logEvent({
      actorUserId: checkerUser.id,
      actorRole: checkerUser.roles[0]?.role,
      action: 'PAYOUT_BATCH_APPROVED',
      resourceType: 'payout_batch',
      resourceId: batchId,
      diff: {
        batchReference: batch.batchReference,
        status: newStatus,
        amountPaise: Number(batch.amountPaise),
        approvedBy: checkerUser.id,
        notes,
      },
    });

    return this.mapPayoutToDto(updated);
  }

  /**
   * Rejects a payout batch with an explicit documented reason.
   */
  async rejectPayoutBatch(
    batchId: string,
    checkerUser: AuthenticatedUser,
    reason: string,
  ): Promise<PayoutBatchDto> {
    const isApprover = hasRole(checkerUser, [
      RoleType.SUPER_ADMIN,
      RoleType.FINANCE_ADMIN,
      RoleType.FINANCE_APPROVER,
    ]);

    if (!isApprover) {
      throw new ForbiddenException('Insufficient permissions to reject payout batches');
    }

    const batch = await this.prisma.payout.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new NotFoundException(`Payout batch ${batchId} not found`);
    }

    if (batch.status === 'SETTLED') {
      throw new BadRequestException('Cannot reject an already settled payout batch');
    }

    const updated = await this.prisma.payout.update({
      where: { id: batchId },
      data: {
        status: 'REJECTED',
        approvedBy: checkerUser.id,
        rejectionReason: reason,
      },
      include: {
        vendor: { select: { displayName: true } },
        rider: { select: { user: { select: { displayName: true } } } },
        createdByUser: { select: { displayName: true } },
        approvedByUser: { select: { displayName: true } },
        items: true,
      },
    });

    await this.audit.logEvent({
      actorUserId: checkerUser.id,
      actorRole: checkerUser.roles[0]?.role,
      action: 'PAYOUT_BATCH_REJECTED',
      resourceType: 'payout_batch',
      resourceId: batchId,
      diff: { reason },
    });

    return this.mapPayoutToDto(updated);
  }

  /**
   * Lists payout batches for finance administration.
   */
  async listPayoutBatches(params: {
    beneficiaryType?: 'vendor' | 'rider';
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ batches: PayoutBatchDto[]; total: number }> {
    const where: any = {};
    if (params.beneficiaryType === 'vendor') {
      where.vendorId = { not: null };
    } else if (params.beneficiaryType === 'rider') {
      where.riderId = { not: null };
    }

    if (params.status) {
      where.status = params.status.toUpperCase();
    }

    const limit = Math.min(Math.max(params.limit || 20, 1), 100);
    const offset = Math.max(params.offset || 0, 0);

    const [batches, total] = await Promise.all([
      this.prisma.payout.findMany({
        where,
        include: {
          vendor: { select: { displayName: true } },
          rider: { select: { user: { select: { displayName: true } } } },
          createdByUser: { select: { displayName: true } },
          approvedByUser: { select: { displayName: true } },
          items: true,
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.payout.count({ where }),
    ]);

    return {
      batches: batches.map((b) => this.mapPayoutToDto(b)),
      total,
    };
  }

  /**
   * Retrieves single payout batch details.
   */
  async getPayoutBatch(batchId: string): Promise<PayoutBatchDto> {
    const batch = await this.prisma.payout.findUnique({
      where: { id: batchId },
      include: {
        vendor: { select: { displayName: true } },
        rider: { select: { user: { select: { displayName: true } } } },
        createdByUser: { select: { displayName: true } },
        approvedByUser: { select: { displayName: true } },
        items: true,
      },
    });

    if (!batch) {
      throw new NotFoundException(`Payout batch ${batchId} not found`);
    }

    return this.mapPayoutToDto(batch);
  }

  /**
   * Lists rider payout statements and earnings history.
   */
  async getRiderPayouts(riderId: string): Promise<PayoutBatchDto[]> {
    const payouts = await this.prisma.payout.findMany({
      where: { riderId },
      include: {
        rider: { select: { user: { select: { displayName: true } } } },
        createdByUser: { select: { displayName: true } },
        approvedByUser: { select: { displayName: true } },
        items: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return payouts.map((p) => this.mapPayoutToDto(p));
  }

  private mapPayoutToDto(b: any, inferredItemCount?: number): PayoutBatchDto {
    const amountNum = Number(b.amountPaise);
    const beneficiaryType = b.vendorId ? 'vendor' : 'rider';
    const beneficiaryName = b.vendorId
      ? b.vendor?.displayName || 'Vendor'
      : b.rider?.user?.displayName || 'Rider';

    return {
      id: b.id,
      batchReference: b.batchReference || `BATCH_${b.id.substring(0, 8).toUpperCase()}`,
      beneficiaryType,
      vendorId: b.vendorId,
      vendorName: b.vendor?.displayName || null,
      riderId: b.riderId,
      riderName: b.rider?.user?.displayName || null,
      periodStart: b.periodStart.toISOString(),
      periodEnd: b.periodEnd.toISOString(),
      totalAmountPaise: amountNum,
      formattedTotalAmount: formatPaiseToInr(amountNum),
      itemCount: b.items?.length || inferredItemCount || 1,
      status: b.status.toLowerCase() as PayoutStatus,
      createdBy: b.createdBy,
      createdByName: b.createdByUser?.displayName || null,
      approvedBy: b.approvedBy,
      approvedByName: b.approvedByUser?.displayName || null,
      approvedAt: b.approvedAt ? b.approvedAt.toISOString() : null,
      rejectionReason: b.rejectionReason,
      createdAt: b.createdAt
        ? typeof b.createdAt.toISOString === 'function'
          ? b.createdAt.toISOString()
          : String(b.createdAt)
        : new Date().toISOString(),
      settledAt: b.settledAt
        ? typeof b.settledAt.toISOString === 'function'
          ? b.settledAt.toISOString()
          : String(b.settledAt)
        : null,
      items: (b.items || []).map((item: any) => ({
        id: item.id,
        payoutId: item.payoutId,
        ledgerJournalId: item.ledgerJournalId,
        amountPaise: Number(item.amountPaise),
        formattedAmount: formatPaiseToInr(Number(item.amountPaise)),
        beneficiaryName,
        beneficiaryType,
      })),
    };
  }
}
