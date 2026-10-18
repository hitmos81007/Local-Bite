import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let mockPrisma: any;
  let mockLedgerService: any;
  let mockRazorpayAdapter: any;

  beforeEach(() => {
    mockPrisma = {
      paymentAttempt: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      order: {
        update: jest.fn(),
      },
      checkoutQuote: {
        update: jest.fn(),
      },
      orderStatusEvent: {
        create: jest.fn(),
      },
      cart: {
        updateMany: jest.fn(),
      },
      promotion: {
        findUnique: jest.fn(),
      },
      promotionRedemption: {
        create: jest.fn(),
      },
      outboxEvent: {
        create: jest.fn(),
      },
      paymentProviderEvent: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
      runInTransaction: jest.fn(async (cb) => cb(mockPrisma)),
    };

    mockLedgerService = {
      ensureAccount: jest.fn().mockImplementation((ownerType, _ownerId, type) => `acc_${ownerType}_${type}`),
      postJournalTransaction: jest.fn().mockResolvedValue({ id: 'journal-1', status: 'POSTED' }),
    };

    mockRazorpayAdapter = {
      verifyPaymentSignature: jest.fn(),
      verifyWebhookSignature: jest.fn(),
      fetchPayment: jest.fn(),
    };

    service = new PaymentsService(
      mockPrisma,
      mockLedgerService,
      mockRazorpayAdapter,
    );
  });

  describe('verifyPayment', () => {
    it('throws NotFoundException if payment attempt is not found', async () => {
      mockPrisma.paymentAttempt.findUnique.mockResolvedValue(null);

      await expect(
        service.verifyPayment('user-1', {
          paymentAttemptId: 'attempt-none',
          razorpayOrderId: 'rzp_order_1',
          razorpayPaymentId: 'rzp_pay_1',
          razorpaySignature: 'sig_1',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException if payment attempt belongs to a different customer', async () => {
      mockPrisma.paymentAttempt.findUnique.mockResolvedValue({
        id: 'attempt-1',
        quote: { userId: 'other-user' },
      });

      await expect(
        service.verifyPayment('user-1', {
          paymentAttemptId: 'attempt-1',
          razorpayOrderId: 'rzp_order_1',
          razorpayPaymentId: 'rzp_pay_1',
          razorpaySignature: 'sig_1',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws BadRequestException if submitted razorpay_order_id differs from server record', async () => {
      mockPrisma.paymentAttempt.findUnique.mockResolvedValue({
        id: 'attempt-1',
        providerOrderId: 'server_rzp_order_123',
        quote: { userId: 'user-1' },
        status: 'CREATED',
      });

      await expect(
        service.verifyPayment('user-1', {
          paymentAttemptId: 'attempt-1',
          razorpayOrderId: 'tampered_order_456',
          razorpayPaymentId: 'rzp_pay_1',
          razorpaySignature: 'sig_1',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException and marks attempt FAILED if cryptographic signature is invalid', async () => {
      mockPrisma.paymentAttempt.findUnique.mockResolvedValue({
        id: 'attempt-1',
        providerOrderId: 'server_rzp_order_123',
        quote: { userId: 'user-1' },
        status: 'CREATED',
      });

      mockRazorpayAdapter.verifyPaymentSignature.mockReturnValue(false); // Invalid signature!

      await expect(
        service.verifyPayment('user-1', {
          paymentAttemptId: 'attempt-1',
          razorpayOrderId: 'server_rzp_order_123',
          razorpayPaymentId: 'rzp_pay_1',
          razorpaySignature: 'forged_signature',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.paymentAttempt.update).toHaveBeenCalledWith({
        where: { id: 'attempt-1' },
        data: { status: 'FAILED' },
      });
    });

    it('successfully confirms payment, marks order PLACED, creates outbox event, and posts balanced double-entry ledger journal', async () => {
      mockPrisma.paymentAttempt.findUnique.mockResolvedValue({
        id: 'attempt-1',
        providerOrderId: 'server_rzp_order_123',
        amountPaise: BigInt(25454),
        quote: {
          id: 'quote-1',
          userId: 'user-1',
          foodSubtotalPaise: BigInt(21000),
          packagingPaise: BigInt(1000),
          deliveryFeePaise: BigInt(2000),
          platformFeePaise: BigInt(300),
          discountPaise: BigInt(0),
          taxTotalPaise: BigInt(1154),
          payablePaise: BigInt(25454),
          snapshot: { items: [] },
          outlet: { vendorId: 'vendor-1' },
        },
        order: {
          id: 'order-1',
          publicOrderNo: 'LB-ORDER-123',
          foodSubtotalPaise: BigInt(21000),
          packagingPaise: BigInt(1000),
          deliveryFeePaise: BigInt(2000),
          platformFeePaise: BigInt(300),
          discountPaise: BigInt(0),
          taxTotalPaise: BigInt(1154),
          totalPaise: BigInt(25454),
          commissionBps: 1000,
          paymentStatus: 'PENDING',
        },
        status: 'CREATED',
      });

      mockRazorpayAdapter.verifyPaymentSignature.mockReturnValue(true);
      mockRazorpayAdapter.fetchPayment.mockResolvedValue({
        id: 'pay_valid_123',
        amount: 25454,
        currency: 'INR',
        status: 'captured',
        captured: true,
      });

      const response = await service.verifyPayment('user-1', {
        paymentAttemptId: 'attempt-1',
        razorpayOrderId: 'server_rzp_order_123',
        razorpayPaymentId: 'pay_valid_123',
        razorpaySignature: 'valid_signature',
      });

      expect(response.success).toBe(true);
      expect(response.orderId).toBe('order-1');
      expect(response.publicOrderNo).toBe('LB-ORDER-123');
      expect(response.status).toBe('placed');
      expect(response.paymentStatus).toBe('captured');

      // Assert database transitions
      expect(mockPrisma.paymentAttempt.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'attempt-1' },
          data: expect.objectContaining({ status: 'CAPTURED', providerPaymentId: 'pay_valid_123' }),
        }),
      );

      expect(mockPrisma.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'order-1' },
          data: expect.objectContaining({ paymentStatus: 'CAPTURED', status: 'PLACED' }),
        }),
      );

      // Assert cart deactivation
      expect(mockPrisma.cart.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', status: 'ACTIVE' },
        data: { status: 'CHECKED_OUT' },
      });

      // Assert Outbox event persistence
      expect(mockPrisma.outboxEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            aggregateType: 'ORDER',
            aggregateId: 'order-1',
            eventType: 'order.placed.v1',
          }),
        }),
      );

      // Assert Double-Entry Ledger journal posting
      expect(mockLedgerService.postJournalTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          referenceType: 'ORDER',
          referenceId: 'order-1',
          journalType: 'ORDER_CAPTURE',
        }),
      );
    });
  });

  describe('handleWebhook', () => {
    it('throws BadRequestException when webhook signature is invalid', async () => {
      mockRazorpayAdapter.verifyWebhookSignature.mockReturnValue(false);

      await expect(
        service.handleWebhook(JSON.stringify({ event: 'payment.captured' }), 'bad_sig'),
      ).rejects.toThrow(BadRequestException);
    });

    it('deduplicates previously processed webhook event safely', async () => {
      mockRazorpayAdapter.verifyWebhookSignature.mockReturnValue(true);

      mockPrisma.paymentProviderEvent.findUnique.mockResolvedValue({
        id: 'event-1',
        processingStatus: 'PROCESSED',
      });

      const res = await service.handleWebhook(
        JSON.stringify({ event_id: 'evt_123', event: 'payment.captured' }),
        'valid_sig',
      );

      expect(res.received).toBe(true);
      expect(res.deduplicated).toBe(true);
    });
  });
});
