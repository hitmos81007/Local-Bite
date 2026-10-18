import { LedgerService, JournalEntryInput } from './ledger.service';
import { PrismaService } from './prisma.service';
import { BadRequestException } from '@nestjs/common';

describe('LedgerService (Double-Entry Accounting)', () => {
  let ledgerService: LedgerService;
  let mockPrisma: Partial<PrismaService>;

  beforeEach(() => {
    mockPrisma = {
      runInTransaction: jest.fn(),
    };
    ledgerService = new LedgerService(mockPrisma as PrismaService);
  });

  describe('validateBalancedEntries', () => {
    it('should approve balanced entries where debits equal credits', () => {
      const entries: JournalEntryInput[] = [
        {
          accountId: 'acc-cash',
          direction: 'debit',
          amountPaise: 10000n, // ₹100.00
          currency: 'INR',
        },
        {
          accountId: 'acc-revenue',
          direction: 'credit',
          amountPaise: 8750n, // ₹87.50
          currency: 'INR',
        },
        {
          accountId: 'acc-tax',
          direction: 'credit',
          amountPaise: 1250n, // ₹12.50
          currency: 'INR',
        },
      ];

      expect(() => ledgerService.validateBalancedEntries(entries)).not.toThrow();
    });

    it('should reject unbalanced journal where debits exceed credits', () => {
      const entries: JournalEntryInput[] = [
        {
          accountId: 'acc-cash',
          direction: 'debit',
          amountPaise: 10000n,
          currency: 'INR',
        },
        {
          accountId: 'acc-revenue',
          direction: 'credit',
          amountPaise: 8000n, // 2000 paise short
          currency: 'INR',
        },
      ];

      expect(() => ledgerService.validateBalancedEntries(entries)).toThrow(BadRequestException);
      expect(() => ledgerService.validateBalancedEntries(entries)).toThrow(
        /Unbalanced journal in INR/,
      );
    });

    it('should reject journal with non-positive or zero amounts', () => {
      const entriesZero: JournalEntryInput[] = [
        { accountId: 'acc-1', direction: 'debit', amountPaise: 0n, currency: 'INR' },
        { accountId: 'acc-2', direction: 'credit', amountPaise: 0n, currency: 'INR' },
      ];

      expect(() => ledgerService.validateBalancedEntries(entriesZero)).toThrow(BadRequestException);
      expect(() => ledgerService.validateBalancedEntries(entriesZero)).toThrow(
        /strictly greater than 0 paise/,
      );
    });

    it('should reject journal with fewer than 2 entries', () => {
      const entriesSingle: JournalEntryInput[] = [
        { accountId: 'acc-1', direction: 'debit', amountPaise: 5000n, currency: 'INR' },
      ];

      expect(() => ledgerService.validateBalancedEntries(entriesSingle)).toThrow(
        BadRequestException,
      );
      expect(() => ledgerService.validateBalancedEntries(entriesSingle)).toThrow(
        /at least two entries/,
      );
    });
  });

  describe('postJournalTransaction', () => {
    it('should reject unbalanced post without executing database transaction', async () => {
      const input = {
        referenceType: 'order_payment',
        referenceId: 'ref-123',
        journalType: 'customer_checkout',
        uniqueKey: 'idemp-order-123',
        entries: [
          { accountId: 'acc-1', direction: 'debit' as const, amountPaise: 5000n },
          { accountId: 'acc-2', direction: 'credit' as const, amountPaise: 4000n },
        ],
      };

      await expect(ledgerService.postJournalTransaction(input)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockPrisma.runInTransaction).not.toHaveBeenCalled();
    });
  });
});
