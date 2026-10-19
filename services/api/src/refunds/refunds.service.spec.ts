import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { RefundsService } from './refunds.service';
import { PrismaService } from '../database/prisma.service';
import { LedgerService } from '../database/ledger.service';
import { AuditService } from '../auth/audit.service';
import { RazorpayAdapter } from '../payments/razorpay.adapter';
import { RoleType, UserStatus } from '@localbite/shared-types';

describe('RefundsService', () => {
  let service: RefundsService;
  let prisma: any;
  let ledgerService: any;
  let audit: any;
  let razorpayAdapter: any;

  const mockCustomer = {
    id: 'user-cust-123',
    displayName: 'Customer One',
    status: UserStatus.ACTIVE,
    roles: [{ id: 'r1', role: RoleType.CUSTOMER, resourceType: 'platform', active: true }],
  };

  const mockAgent = {
    id: 'user-agent-456',
    displayName: 'Support Agent',
    status: UserStatus.ACTIVE,
    roles: [{ id: 'r2', role: RoleType.SUPPORT_AGENT, resourceType: 'platform', active: true }],
  };

  const mockFinanceApprover = {
    id: 'user-fin-789',
    displayName: 'Finance Approver',
    status: UserStatus.ACTIVE,
    roles: [{ id: 'r3', role: RoleType.FINANCE_ADMIN, resourceType: 'platform', active: true }],
  };

  const mockOrder = {
    id: 'order-101',
    publicOrderNo: 'LB-261018-101',
    customerId: 'user-cust-123',
    status: 'PLACED',
    totalPaise: 45000n, // 450.00 INR
    foodSubtotalPaise: 35000n, // 350.00 INR
    packagingPaise: 2000n,
    deliveryFeePaise: 5000n,
    platformFeePaise: 1000n,
    discountPaise: 0n,
    outlet: { id: 'outlet-1', vendorId: 'vendor-1' },
    paymentAttempts: [
      {
        id: 'pa-1',
        status: 'CAPTURED',
        amountPaise: 45000n,
        providerPaymentId: 'pay_test_123',
      },
    ],
    refunds: [],
  };

  beforeEach(async () => {
    prisma = {
      order: {
        findUnique: jest.fn().mockResolvedValue(mockOrder),
        update: jest
          .fn()
          .mockImplementation((args) => Promise.resolve({ ...mockOrder, ...args.data })),
      },
      orderStatusEvent: {
        create: jest.fn().mockResolvedValue({ id: 'event-1' }),
      },
      refund: {
        create: jest.fn().mockImplementation((args) =>
          Promise.resolve({
            id: 'rfnd-001',
            ...args.data,
            order: { publicOrderNo: 'LB-261018-101' },
            createdAt: new Date(),
          }),
        ),
        findUnique: jest.fn().mockImplementation(() =>
          Promise.resolve({
            id: 'rfnd-001',
            orderId: 'order-101',
            paymentAttemptId: 'pa-1',
            amountPaise: 45000n,
            reasonCode: 'CUSTOMER_PRE_ACCEPT_CANCELLATION',
            status: 'REQUESTED',
            requestedBy: 'user-agent-456',
            order: mockOrder,
            paymentAttempt: mockOrder.paymentAttempts[0],
            createdAt: new Date(),
          }),
        ),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        update: jest.fn().mockImplementation((args) =>
          Promise.resolve({
            id: 'rfnd-001',
            orderId: 'order-101',
            amountPaise: 45000n,
            ...args.data,
            order: { publicOrderNo: 'LB-261018-101' },
            createdAt: new Date(),
          }),
        ),
      },
      runInTransaction: jest.fn().mockImplementation((callback) => callback(prisma)),
    };

    ledgerService = {
      ensureAccount: jest.fn().mockResolvedValue('acc-123'),
      postJournalTransaction: jest
        .fn()
        .mockResolvedValue({ id: 'journal-1', postingStatus: 'POSTED' }),
    };

    audit = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    razorpayAdapter = {
      createRefund: jest.fn().mockResolvedValue({
        id: 'rfnd_rzp_test_1',
        status: 'processed',
        amount: 45000,
        currency: 'INR',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefundsService,
        { provide: PrismaService, useValue: prisma },
        { provide: LedgerService, useValue: ledgerService },
        { provide: AuditService, useValue: audit },
        { provide: RazorpayAdapter, useValue: razorpayAdapter },
      ],
    }).compile();

    service = module.get<RefundsService>(RefundsService);
  });

  it('evaluates 100% cancellation refund eligibility before vendor acceptance', async () => {
    const assessment = await service.assessCancellationEligibility(
      'order-101',
      mockCustomer as any,
    );
    expect(assessment.eligibleForCancellation).toBe(true);
    expect(assessment.eligibleRefundPaise).toBe(45000);
    expect(assessment.cancellationFeePaise).toBe(0);
    expect(assessment.reasonCode).toBe('PRE_ACCEPTANCE_FULL_REFUND');
  });

  it('evaluates fee refund and retains food portion when food preparation commenced', async () => {
    prisma.order.findUnique.mockResolvedValueOnce({
      ...mockOrder,
      status: 'PREPARING',
    });

    const assessment = await service.assessCancellationEligibility(
      'order-101',
      mockCustomer as any,
    );
    expect(assessment.eligibleForCancellation).toBe(true);
    // Total (450) - Food (350) = 100 INR refundable fees
    expect(assessment.eligibleRefundPaise).toBe(10000);
    expect(assessment.cancellationFeePaise).toBe(35000);
    expect(assessment.reasonCode).toBe('FOOD_PREP_COMMENCED');
  });

  it('rejects cancellation assessment when order is already delivered', async () => {
    prisma.order.findUnique.mockResolvedValueOnce({
      ...mockOrder,
      status: 'DELIVERED',
    });

    const assessment = await service.assessCancellationEligibility(
      'order-101',
      mockCustomer as any,
    );
    expect(assessment.eligibleForCancellation).toBe(false);
    expect(assessment.reasonCode).toBe('ORDER_ALREADY_DELIVERED');
  });

  it('enforces that refund amount cannot exceed remaining refundable capacity', async () => {
    prisma.order.findUnique.mockResolvedValueOnce({
      ...mockOrder,
      paymentAttempts: [{ id: 'pa-1', status: 'CAPTURED', amountPaise: 45000n }],
      refunds: [{ id: 'rf-prev', status: 'PROCESSED', amountPaise: 30000n }], // 300 INR already refunded
    });

    // Requesting 200 INR when only 150 INR is available
    await expect(
      service.createRefundRequest({
        orderId: 'order-101',
        amountPaise: 20000,
        reasonCode: 'FOOD_QUALITY',
        requestedByUser: mockAgent as any,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('enforces dual-control approval: requester cannot approve high-value refund', async () => {
    prisma.refund.findUnique.mockResolvedValueOnce({
      id: 'rfnd-high',
      orderId: 'order-101',
      amountPaise: 600000n, // 6,000 INR (> 5,000 INR threshold)
      status: 'REQUESTED',
      requestedBy: mockFinanceApprover.id, // Approver is the requester!
      order: mockOrder,
      paymentAttempt: mockOrder.paymentAttempts[0],
    });

    await expect(service.approveRefund('rfnd-high', mockFinanceApprover as any)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('approves refund, executes provider test refund and posts double-entry ledger journal', async () => {
    const approved = await service.approveRefund(
      'rfnd-001',
      mockFinanceApprover as any,
      'Verified complaint',
    );

    expect(approved.id).toBe('rfnd-001');
    expect(razorpayAdapter.createRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: 'pay_test_123',
        amountPaise: 45000,
      }),
    );
    expect(ledgerService.postJournalTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        journalType: 'REFUND_POSTING',
        entries: expect.arrayContaining([
          expect.objectContaining({ direction: 'debit', amountPaise: 45000n }),
          expect.objectContaining({ direction: 'credit', amountPaise: 45000n }),
        ]),
      }),
    );
    expect(audit.logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'REFUND_APPROVED',
      }),
    );
  });
});
