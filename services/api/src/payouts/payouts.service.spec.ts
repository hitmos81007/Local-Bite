import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { PayoutsService } from './payouts.service';
import { PrismaService } from '../database/prisma.service';
import { LedgerService } from '../database/ledger.service';
import { AuditService } from '../auth/audit.service';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { RoleType, UserStatus } from '@localbite/shared-types';

describe('PayoutsService (Maker-Checker Dual Control)', () => {
  let service: PayoutsService;
  let prisma: any;
  let ledgerService: any;
  let audit: any;
  let featureFlags: any;

  const mockMaker = {
    id: 'user-finance-maker-1',
    displayName: 'Finance Maker',
    status: UserStatus.ACTIVE,
    roles: [{ id: 'r1', role: RoleType.FINANCE_ANALYST, resourceType: 'platform', active: true }],
  };

  const mockChecker = {
    id: 'user-finance-checker-2',
    displayName: 'Finance Approver',
    status: UserStatus.ACTIVE,
    roles: [{ id: 'r2', role: RoleType.FINANCE_APPROVER, resourceType: 'platform', active: true }],
  };

  const mockPayoutBatch = {
    id: 'payout-batch-101',
    vendorId: 'vendor-1',
    riderId: null,
    batchReference: 'BATCH_VND_TEST1',
    periodStart: new Date('2026-10-11T00:00:00Z'),
    periodEnd: new Date('2026-10-18T00:00:00Z'),
    amountPaise: 92200n, // 922.00 INR
    status: 'PENDING_APPROVAL',
    createdBy: 'user-finance-maker-1', // Maker created it
    approvedBy: null,
    approvedAt: null,
    rejectionReason: null,
    createdAt: new Date(),
    settledAt: null,
    vendor: { displayName: 'Shivaji Nagar Dosa Camp' },
    createdByUser: { displayName: 'Finance Maker' },
    approvedByUser: null,
    items: [],
  };

  beforeEach(async () => {
    prisma = {
      payout: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue(mockPayoutBatch),
        findMany: jest.fn().mockResolvedValue([mockPayoutBatch]),
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn().mockImplementation((args) =>
          Promise.resolve({
            id: 'payout-batch-101',
            createdAt: new Date(),
            ...args.data,
            vendor: { displayName: 'Shivaji Nagar Dosa Camp' },
            createdByUser: { displayName: 'Finance Maker' },
            approvedByUser: null,
            items: [],
          }),
        ),
        update: jest.fn().mockImplementation((args) =>
          Promise.resolve({
            ...mockPayoutBatch,
            ...args.data,
            approvedByUser: { displayName: 'Finance Approver' },
          }),
        ),
      },
      order: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'order-1',
            foodSubtotalPaise: 100000n,
            packagingPaise: 5000n,
            commissionBps: 1000,
          },
        ]),
      },
      deliveryTask: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'task-1',
            finalRiderPayPaise: 6500n,
            expectedRiderPayPaise: 6500n,
          },
        ]),
      },
    };

    ledgerService = {
      ensureAccount: jest.fn().mockResolvedValue('acc-ledger-1'),
      postJournalTransaction: jest
        .fn()
        .mockResolvedValue({ id: 'journal-payout-1', postingStatus: 'POSTED' }),
    };

    audit = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    featureFlags = {
      isEnabled: jest.fn().mockResolvedValue(true), // live/sandbox execution enabled in tests
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PayoutsService,
        { provide: PrismaService, useValue: prisma },
        { provide: LedgerService, useValue: ledgerService },
        { provide: AuditService, useValue: audit },
        { provide: FeatureFlagsService, useValue: featureFlags },
      ],
    }).compile();

    service = module.get<PayoutsService>(PayoutsService);
  });

  it('prepares vendor payout batch and marks PENDING_APPROVAL', async () => {
    const batch = await service.preparePayoutBatch({
      beneficiaryType: 'vendor',
      periodStart: new Date('2026-10-11T00:00:00Z'),
      periodEnd: new Date('2026-10-18T00:00:00Z'),
      vendorId: 'vendor-1',
      makerUser: mockMaker as any,
    });

    expect(batch.id).toBe('payout-batch-101');
    expect(batch.status).toBe('pending_approval');
    expect(batch.createdBy).toBe(mockMaker.id);
    expect(audit.logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'PAYOUT_BATCH_PREPARED',
      }),
    );
  });

  it('STRICT DUAL CONTROL: rejects when maker attempts to approve their own payout batch', async () => {
    // mockMaker created it, and now mockMaker attempts to approve it
    await expect(
      service.approvePayoutBatch('payout-batch-101', mockMaker as any, 'Self-approval attempt'),
    ).rejects.toThrow(ForbiddenException);

    expect(ledgerService.postJournalTransaction).not.toHaveBeenCalled();
  });

  it('allows independent checker to approve batch and posts double-entry settlement journal', async () => {
    const approved = await service.approvePayoutBatch(
      'payout-batch-101',
      mockChecker as any,
      'Approved after ledger audit',
    );

    expect(approved.approvedBy).toBe(mockChecker.id);
    expect(approved.status).toBe('settled');
    expect(ledgerService.postJournalTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        journalType: 'PAYOUT_SETTLEMENT',
        entries: expect.arrayContaining([
          expect.objectContaining({ direction: 'debit', amountPaise: 92200n }),
          expect.objectContaining({ direction: 'credit', amountPaise: 92200n }),
        ]),
      }),
    );
    expect(audit.logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'PAYOUT_BATCH_APPROVED',
      }),
    );
  });

  it('allows checker to reject a payout batch with reason', async () => {
    const rejected = await service.rejectPayoutBatch(
      'payout-batch-101',
      mockChecker as any,
      'Discrepancy with vendor banking IFSC code',
    );

    expect(rejected.status).toBe('rejected');
    expect(rejected.rejectionReason).toContain('Discrepancy');
    expect(audit.logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'PAYOUT_BATCH_REJECTED',
      }),
    );
  });
});
