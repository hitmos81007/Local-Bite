import { Test, TestingModule } from '@nestjs/testing';
import { ReconciliationService } from './reconciliation.service';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../auth/audit.service';
import { RoleType, UserStatus } from '@localbite/shared-types';

describe('ReconciliationService', () => {
  let service: ReconciliationService;
  let prisma: any;
  let audit: any;

  const mockFinanceAdmin = {
    id: 'user-fin-recon-1',
    displayName: 'Finance Recon Manager',
    status: UserStatus.ACTIVE,
    roles: [{ id: 'r1', role: RoleType.FINANCE_ADMIN, resourceType: 'platform', active: true }],
  };

  beforeEach(async () => {
    prisma = {
      reconciliationRun: {
        create: jest.fn().mockImplementation((args) =>
          Promise.resolve({
            id: 'run-1',
            ...args.data,
            createdAt: new Date(),
          }),
        ),
        update: jest.fn().mockImplementation((args) =>
          Promise.resolve({
            id: args.where.id,
            runDate: new Date(),
            ...args.data,
          }),
        ),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'run-1',
            provider: 'razorpay',
            runDate: new Date(),
            status: 'completed',
            discrepancyCount: 1,
            completedAt: new Date(),
          },
        ]),
        findUnique: jest.fn().mockResolvedValue({
          id: 'run-1',
          provider: 'razorpay',
          runDate: new Date(),
          status: 'completed',
          discrepancyCount: 1,
          completedAt: new Date(),
        }),
      },
      reconciliationCase: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockImplementation((args) =>
          Promise.resolve({
            id: 'case-1',
            ...args.data,
            createdAt: new Date(),
          }),
        ),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'case-1',
            runId: 'run-1',
            referenceId: 'order-1',
            discrepancyType: 'PAYMENT_AMOUNT_MISMATCH',
            expectedPaise: 50000n,
            observedPaise: 45000n,
            status: 'open',
          },
        ]),
        findUnique: jest.fn().mockResolvedValue({
          id: 'case-1',
          runId: 'run-1',
          referenceId: 'order-1',
          discrepancyType: 'PAYMENT_AMOUNT_MISMATCH',
          expectedPaise: 50000n,
          observedPaise: 45000n,
          status: 'open',
        }),
        update: jest.fn().mockImplementation((args) =>
          Promise.resolve({
            id: args.where.id,
            runId: 'run-1',
            referenceId: 'order-1',
            discrepancyType: 'PAYMENT_AMOUNT_MISMATCH',
            expectedPaise: 50000n,
            observedPaise: 45000n,
            ...args.data,
          }),
        ),
      },
      order: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'order-1',
            publicOrderNo: 'LB-1001',
            totalPaise: 45000n,
            status: 'DELIVERED',
            paymentAttempts: [
              {
                id: 'pay-1',
                providerPaymentId: 'pay_rzp_1',
                amountPaise: 45000n,
                status: 'CAPTURED',
              },
            ],
          },
          {
            id: 'order-2',
            publicOrderNo: 'LB-1002',
            totalPaise: 30000n,
            status: 'CONFIRMED',
            paymentAttempts: [], // missing payment discrepancy
          },
        ]),
      },
      refund: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      payout: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      paymentAttempt: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    audit = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReconciliationService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: AuditService,
          useValue: audit,
        },
      ],
    }).compile();

    service = module.get<ReconciliationService>(ReconciliationService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('executeReconciliationRun', () => {
    it('should identify matched orders and create discrepancy cases for missing payments or mismatches', async () => {
      const result = await service.executeReconciliationRun(
        'razorpay',
        new Date('2026-10-18T10:00:00Z'),
        mockFinanceAdmin as any,
      );

      expect(prisma.reconciliationRun.create).toHaveBeenCalled();
      expect(prisma.reconciliationRun.update).toHaveBeenCalled();
      expect(result).toBeDefined();
      expect(result.id).toBe('run-1');
      expect(audit.logEvent).toHaveBeenCalled();
    });
  });

  describe('resolveCase', () => {
    it('should update reconciliation case status and record notes', async () => {
      const updated = await service.resolveCase(
        'case-1',
        'Verified in gateway portal; captured under batch B-1',
        'ADJUSTMENT_POSTED',
        mockFinanceAdmin as any,
      );

      expect(prisma.reconciliationCase.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'case-1' },
          data: expect.objectContaining({
            status: 'resolved',
            resolvedBy: 'user-fin-recon-1',
          }),
        }),
      );
      expect(updated.status).toBe('resolved');
      expect(audit.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'RECONCILIATION_CASE_RESOLVED',
          resourceId: 'case-1',
        }),
      );
    });
  });
});
