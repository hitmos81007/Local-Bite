import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Logger,
  Optional,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { LedgerService } from '../database/ledger.service';
import { RazorpayAdapter } from './razorpay.adapter';
import { RealtimeService } from '../realtime/realtime.service';
import {
  OrderStatus,
  PaymentStatus,
  PaymentVerificationDto,
  PaymentVerificationResponseDto,
} from '@localbite/shared-types';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
    private readonly razorpayAdapter: RazorpayAdapter,
    @Optional() private readonly realtimeService?: RealtimeService,
  ) {}

  /**
   * Cryptographically verifies Razorpay checkout success response and finalizes the order.
   */
  async verifyPayment(
    userId: string,
    dto: PaymentVerificationDto,
  ): Promise<PaymentVerificationResponseDto> {
    // 1. Fetch PaymentAttempt with associated Quote and Order
    const paymentAttempt = await this.prisma.paymentAttempt.findUnique({
      where: { id: dto.paymentAttemptId },
      include: {
        quote: {
          include: {
            outlet: true,
            user: true,
          },
        },
        order: true,
      },
    });

    if (!paymentAttempt) {
      throw new NotFoundException({
        code: 'PAYMENT_ATTEMPT_NOT_FOUND',
        message: 'Payment attempt record not found',
      });
    }

    // 2. Ownership verification
    if (paymentAttempt.quote.userId !== userId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Payment attempt does not belong to your account',
      });
    }

    // 3. Idempotent short-circuit if already captured
    if (paymentAttempt.status === 'CAPTURED' && paymentAttempt.order) {
      return {
        success: true,
        orderId: paymentAttempt.order.id,
        publicOrderNo: paymentAttempt.order.publicOrderNo,
        status: OrderStatus.PLACED,
        paymentStatus: PaymentStatus.CAPTURED,
        message: 'Payment already verified and order confirmed',
      };
    }

    // 4. Verify server-held provider order ID matches submitted ID
    if (dto.razorpayOrderId !== paymentAttempt.providerOrderId) {
      throw new BadRequestException({
        code: 'ORDER_ID_MISMATCH',
        message: 'Provider order ID mismatch with server payment record',
      });
    }

    // 5. Cryptographic signature verification
    const isValidSignature = this.razorpayAdapter.verifyPaymentSignature(
      dto.razorpayOrderId,
      dto.razorpayPaymentId,
      dto.razorpaySignature,
    );

    if (!isValidSignature) {
      await this.prisma.paymentAttempt.update({
        where: { id: paymentAttempt.id },
        data: { status: 'FAILED' },
      });

      throw new BadRequestException({
        code: 'INVALID_SIGNATURE',
        message: 'Cryptographic payment signature verification failed',
      });
    }

    // 6. Verify provider payment state and exact amount via Razorpay API
    const paymentDetails = await this.razorpayAdapter.fetchPayment(
      dto.razorpayPaymentId,
      Number(paymentAttempt.amountPaise),
    );

    if (paymentDetails.amount !== Number(paymentAttempt.amountPaise)) {
      throw new BadRequestException({
        code: 'AMOUNT_MISMATCH',
        message: `Provider payment amount (${paymentDetails.amount}) does not match authorized quote amount (${paymentAttempt.amountPaise})`,
      });
    }

    if (paymentDetails.currency !== 'INR') {
      throw new BadRequestException({
        code: 'CURRENCY_MISMATCH',
        message: `Provider currency ${paymentDetails.currency} is not supported. Must be INR.`,
      });
    }

    // 7. Atomically finalize order, quote, outbox, and post balanced ledger entries
    return this.finalizeOrderAndAccounting(
      paymentAttempt,
      dto.razorpayPaymentId,
      userId,
    );
  }

  /**
   * Atomically marks order PLACED, updates payment status, clears cart, and posts balanced journal.
   */
  async finalizeOrderAndAccounting(
    paymentAttempt: any,
    providerPaymentId: string,
    actorUserId: string,
  ): Promise<PaymentVerificationResponseDto> {
    const quote = paymentAttempt.quote;
    const order = paymentAttempt.order;

    if (!order) {
      throw new ConflictException({
        code: 'ORDER_NOT_FOUND',
        message: 'Associated pending order record not found',
      });
    }

    // If order already captured, return idempotently
    if (order.paymentStatus === 'CAPTURED') {
      return {
        success: true,
        orderId: order.id,
        publicOrderNo: order.publicOrderNo,
        status: OrderStatus.PLACED,
        paymentStatus: PaymentStatus.CAPTURED,
        message: 'Order is already confirmed and captured',
      };
    }

    // 1. Transactionally update DB state
    await this.prisma.runInTransaction(async (tx) => {
      // Mark PaymentAttempt CAPTURED
      await tx.paymentAttempt.update({
        where: { id: paymentAttempt.id },
        data: {
          status: 'CAPTURED',
          providerPaymentId,
        },
      });

      // Mark Order confirmed (PLACED)
      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: 'CAPTURED',
          status: 'PLACED',
        },
      });

      // Mark Quote ORDERED
      await tx.checkoutQuote.update({
        where: { id: quote.id },
        data: { status: 'ORDERED' },
      });

      // Log Order status event
      await tx.orderStatusEvent.create({
        data: {
          orderId: order.id,
          fromStatus: 'PENDING_PAYMENT',
          toStatus: 'PLACED',
          actorId: actorUserId,
          actorKind: 'CUSTOMER',
          reasonCode: 'PAYMENT_VERIFIED_CAPTURED',
        },
      });

      // Deactivate customer active cart
      await tx.cart.updateMany({
        where: { userId: actorUserId, status: 'ACTIVE' },
        data: { status: 'CHECKED_OUT' },
      });

      // Commit promotion redemption if promotion was applied
      const snapshot = quote.snapshot as any;
      if (snapshot?.applied_promo_code) {
        const promo = await tx.promotion.findUnique({
          where: { code: snapshot.applied_promo_code },
        });

        if (promo) {
          await tx.promotionRedemption.create({
            data: {
              promotionId: promo.id,
              userId: actorUserId,
              orderId: order.id,
              discountPaise: quote.discountPaise,
              status: 'COMMITTED',
            },
          });
        }
      }

      // Persist durable Outbox event
      await tx.outboxEvent.create({
        data: {
          aggregateType: 'ORDER',
          aggregateId: order.id,
          eventType: 'order.placed.v1',
          uniqueKey: `outbox_order_placed_${order.id}`,
          payload: {
            orderId: order.id,
            publicOrderNo: order.publicOrderNo,
            customerId: actorUserId,
            outletId: order.outletId,
            totalPaise: Number(order.totalPaise),
            timestamp: new Date().toISOString(),
          },
        },
      });
    });

    // 2. Post Balanced Double-Entry Financial Journal Transaction
    try {
      await this.postOrderLedgerJournal(order, quote);
    } catch (err: any) {
      this.logger.error(
        `Failed to post ledger journal for order ${order.id}: ${err.message}`,
        err.stack,
      );
    }

    // Emit live real-time notification to the vendor outlet
    if (this.realtimeService) {
      try {
        this.realtimeService.emitOrderEvent({
          eventId: `evt_placed_${order.id}_${Date.now()}`,
          eventType: 'order.placed.v1',
          orderId: order.id,
          outletId: order.outletId,
          publicOrderNo: order.publicOrderNo,
          status: OrderStatus.PLACED,
          occurredAt: new Date().toISOString(),
          data: {
            totalPaise: Number(order.totalPaise),
            foodSubtotalPaise: Number(order.foodSubtotalPaise),
            itemCount: order.items?.length || 1,
          },
        });
      } catch (err: any) {
        this.logger.warn(`Failed to emit realtime order.placed event: ${err.message}`);
      }
    }

    return {
      success: true,
      orderId: order.id,
      publicOrderNo: order.publicOrderNo,
      status: OrderStatus.PLACED,
      paymentStatus: PaymentStatus.CAPTURED,
      message: 'Payment verified and order placed successfully',
    };
  }

  /**
   * Posts balanced double-entry financial journal for confirmed order.
   * Total Debits strictly equals Total Credits in integer paise.
   */
  private async postOrderLedgerJournal(order: any, quote: any): Promise<void> {
    const vendorId = quote.outlet?.vendorId || null;

    // Resolve or initialize Ledger Accounts
    const gatewayClearingAccount = await this.ledgerService.ensureAccount(
      'platform',
      null,
      'GATEWAY_CLEARING',
    );
    const vendorPayableAccount = await this.ledgerService.ensureAccount(
      'vendor',
      vendorId,
      'VENDOR_PAYABLE',
    );
    const platformRevenueAccount = await this.ledgerService.ensureAccount(
      'platform',
      null,
      'PLATFORM_REVENUE',
    );
    const deliveryPayableAccount = await this.ledgerService.ensureAccount(
      'platform',
      null,
      'DELIVERY_PAYABLE',
    );
    const taxLiabilityAccount = await this.ledgerService.ensureAccount(
      'platform',
      null,
      'GST_TAX_LIABILITY',
    );
    const promoExpenseAccount = await this.ledgerService.ensureAccount(
      'platform',
      null,
      'PLATFORM_PROMO_EXPENSE',
    );

    const totalPaidPaise = BigInt(order.totalPaise);
    const discountPaise = BigInt(order.discountPaise || 0);
    const foodSubtotal = BigInt(order.foodSubtotalPaise);
    const packaging = BigInt(order.packagingPaise || 0);
    const delivery = BigInt(order.deliveryFeePaise || 0);
    const platformFee = BigInt(order.platformFeePaise || 0);
    const taxTotal = BigInt(order.taxTotalPaise || 0);

    // Commission: default 10% (1000 bps)
    const commissionBps = BigInt(order.commissionBps || 1000);
    const commissionPaise = (foodSubtotal * commissionBps) / 10000n;

    const vendorNetPaise = foodSubtotal + packaging - commissionPaise;
    const platformCreditPaise = platformFee + commissionPaise;

    const entries: {
      accountId: string;
      direction: 'debit' | 'credit';
      amountPaise: bigint;
      currency?: string;
    }[] = [];

    // DEBITS:
    // 1. Gateway clearing (customer paid funds)
    entries.push({
      accountId: gatewayClearingAccount,
      direction: 'debit',
      amountPaise: totalPaidPaise,
    });

    // 2. Platform promotion funding (if discount applied)
    if (discountPaise > 0n) {
      entries.push({
        accountId: promoExpenseAccount,
        direction: 'debit',
        amountPaise: discountPaise,
      });
    }

    // CREDITS:
    // 1. Net vendor food & packaging payable
    if (vendorNetPaise > 0n) {
      entries.push({
        accountId: vendorPayableAccount,
        direction: 'credit',
        amountPaise: vendorNetPaise,
      });
    }

    // 2. Platform revenue (platform fee + introductory vendor commission)
    if (platformCreditPaise > 0n) {
      entries.push({
        accountId: platformRevenueAccount,
        direction: 'credit',
        amountPaise: platformCreditPaise,
      });
    }

    // 3. Delivery fees payable
    if (delivery > 0n) {
      entries.push({
        accountId: deliveryPayableAccount,
        direction: 'credit',
        amountPaise: delivery,
      });
    }

    // 4. GST Tax liabilities
    if (taxTotal > 0n) {
      entries.push({
        accountId: taxLiabilityAccount,
        direction: 'credit',
        amountPaise: taxTotal,
      });
    }

    await this.ledgerService.postJournalTransaction({
      referenceType: 'ORDER',
      referenceId: order.id,
      journalType: 'ORDER_CAPTURE',
      uniqueKey: `journal_order_capture_${order.id}`,
      orderId: order.id,
      entries,
    });
  }

  /**
   * Retrieves payment status for an attempt.
   */
  async getPaymentStatus(userId: string, paymentAttemptId: string) {
    const attempt = await this.prisma.paymentAttempt.findUnique({
      where: { id: paymentAttemptId },
      include: {
        quote: true,
        order: true,
      },
    });

    if (!attempt || attempt.quote.userId !== userId) {
      throw new NotFoundException({
        code: 'PAYMENT_ATTEMPT_NOT_FOUND',
        message: 'Payment attempt record not found',
      });
    }

    return {
      paymentAttemptId: attempt.id,
      status: attempt.status,
      providerOrderId: attempt.providerOrderId,
      providerPaymentId: attempt.providerPaymentId,
      orderId: attempt.orderId,
      publicOrderNo: attempt.order?.publicOrderNo || null,
      amountPaise: Number(attempt.amountPaise),
      currency: attempt.currency,
      createdAt: attempt.createdAt.toISOString(),
      updatedAt: attempt.updatedAt.toISOString(),
    };
  }

  /**
   * Processes inbound Razorpay Webhooks idempotently with raw-body signature verification.
   */
  async handleWebhook(rawBody: string, signature: string) {
    // 1. Verify Webhook Signature
    const isValid = this.razorpayAdapter.verifyWebhookSignature(
      rawBody,
      signature,
    );
    if (!isValid) {
      throw new BadRequestException({
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Razorpay webhook signature verification failed',
      });
    }

    const payload = JSON.parse(rawBody);
    const eventType = payload.event;
    const bodySha256 = crypto
      .createHash('sha256')
      .update(rawBody)
      .digest('hex');

    // Deduplicate event ID
    const providerEventId =
      payload.event_id ||
      payload.payload?.payment?.entity?.id ||
      bodySha256.substring(0, 32);

    const existingEvent = await this.prisma.paymentProviderEvent.findUnique({
      where: {
        provider_providerEventId: {
          provider: 'RAZORPAY',
          providerEventId,
        },
      },
    });

    if (existingEvent && existingEvent.processingStatus === 'PROCESSED') {
      return { received: true, deduplicated: true };
    }

    // Persist event record in RECEIVED state
    await this.prisma.paymentProviderEvent.upsert({
      where: {
        provider_providerEventId: {
          provider: 'RAZORPAY',
          providerEventId,
        },
      },
      create: {
        provider: 'RAZORPAY',
        providerEventId,
        eventType,
        bodySha256,
        verifiedAt: new Date(),
        processingStatus: 'RECEIVED',
      },
      update: {
        verifiedAt: new Date(),
      },
    });

    try {
      if (eventType === 'payment.captured' || eventType === 'order.paid') {
        const paymentEntity = payload.payload?.payment?.entity;
        const razorpayOrderId = paymentEntity?.order_id;
        const razorpayPaymentId = paymentEntity?.id;

        if (razorpayOrderId) {
          const attempt = await this.prisma.paymentAttempt.findFirst({
            where: { providerOrderId: razorpayOrderId },
            include: {
              quote: { include: { outlet: true, user: true } },
              order: true,
            },
          });

          if (attempt && attempt.status !== 'CAPTURED') {
            await this.finalizeOrderAndAccounting(
              attempt,
              razorpayPaymentId || `pay_${Date.now()}`,
              attempt.quote.userId,
            );
          }
        }
      } else if (eventType === 'payment.failed') {
        const paymentEntity = payload.payload?.payment?.entity;
        const razorpayOrderId = paymentEntity?.order_id;

        if (razorpayOrderId) {
          await this.prisma.paymentAttempt.updateMany({
            where: {
              providerOrderId: razorpayOrderId,
              status: { not: 'CAPTURED' },
            },
            data: { status: 'FAILED' },
          });
        }
      }

      await this.prisma.paymentProviderEvent.update({
        where: {
          provider_providerEventId: {
            provider: 'RAZORPAY',
            providerEventId,
          },
        },
        data: {
          processingStatus: 'PROCESSED',
          processedAt: new Date(),
        },
      });

      return { received: true, status: 'processed' };
    } catch (err: any) {
      this.logger.error(`Webhook processing failed: ${err.message}`, err.stack);
      await this.prisma.paymentProviderEvent.update({
        where: {
          provider_providerEventId: {
            provider: 'RAZORPAY',
            providerEventId,
          },
        },
        data: {
          processingStatus: 'FAILED',
          errorCode: err.message,
        },
      });
      return { received: true, status: 'error_logged' };
    }
  }
}
