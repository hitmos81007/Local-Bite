import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from './prisma.service';

export interface JournalEntryInput {
  accountId: string;
  direction: 'debit' | 'credit';
  amountPaise: bigint;
  currency?: string;
}

export interface PostJournalInput {
  referenceType: string;
  referenceId: string;
  journalType: string;
  uniqueKey: string;
  orderId?: string;
  entries: JournalEntryInput[];
}

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Validates that journal entries obey double-entry accounting rules:
   * 1. At least 2 entries exist.
   * 2. All amounts are strictly positive integer minor currency units (paise > 0).
   * 3. Total debits equal total credits for each currency.
   */
  validateBalancedEntries(entries: JournalEntryInput[]): void {
    if (!entries || entries.length < 2) {
      throw new BadRequestException(
        'A journal must contain at least two entries to balance debits and credits.',
      );
    }

    const currencyTotals: Record<string, { debits: bigint; credits: bigint }> = {};

    for (const entry of entries) {
      const currency = entry.currency || 'INR';
      if (entry.amountPaise <= 0n) {
        throw new BadRequestException(
          `Journal entry amount must be strictly greater than 0 paise. Received: ${entry.amountPaise}`,
        );
      }

      if (!currencyTotals[currency]) {
        currencyTotals[currency] = { debits: 0n, credits: 0n };
      }

      if (entry.direction === 'debit') {
        currencyTotals[currency].debits += entry.amountPaise;
      } else if (entry.direction === 'credit') {
        currencyTotals[currency].credits += entry.amountPaise;
      } else {
        throw new BadRequestException(
          `Invalid entry direction: ${(entry as { direction: string }).direction}`,
        );
      }
    }

    for (const [currency, totals] of Object.entries(currencyTotals)) {
      if (totals.debits !== totals.credits) {
        throw new BadRequestException(
          `Unbalanced journal in ${currency}: Total debits (${totals.debits} paise) must equal total credits (${totals.credits} paise). Imbalance: ${totals.debits - totals.credits} paise.`,
        );
      }
    }
  }

  /**
   * Posts a balanced financial journal transaction atomically.
   */
  async postJournalTransaction(input: PostJournalInput) {
    this.validateBalancedEntries(input.entries);

    return this.prisma.runInTransaction(async (tx) => {
      // 1. Check if uniqueKey already posted (Idempotency)
      const existing = await tx.ledgerJournal.findUnique({
        where: { uniqueKey: input.uniqueKey },
      });

      if (existing) {
        if (existing.postingStatus === 'POSTED') {
          return existing; // Idempotent return
        }
      }

      // 2. Create the journal record in DRAFT
      const journal = await tx.ledgerJournal.create({
        data: {
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          journalType: input.journalType,
          uniqueKey: input.uniqueKey,
          orderId: input.orderId,
          postingStatus: 'DRAFT',
          entries: {
            create: input.entries.map((e) => ({
              accountId: e.accountId,
              direction: e.direction === 'debit' ? 'DEBIT' : 'CREDIT',
              amountPaise: e.amountPaise,
              currency: e.currency || 'INR',
            })),
          },
        },
      });

      // 3. Update status to POSTED (which triggers the database-level check)
      const postedJournal = await tx.ledgerJournal.update({
        where: { id: journal.id },
        data: { postingStatus: 'POSTED' },
        include: { entries: true },
      });

      return postedJournal;
    });
  }

  /**
   * Finds or creates a ledger account idempotently.
   */
  async ensureAccount(
    ownerType: string,
    ownerId: string | null,
    accountType: string,
    currency = 'INR',
  ): Promise<string> {
    const existing = await this.prisma.ledgerAccount.findFirst({
      where: {
        ownerType,
        ownerId: ownerId ?? null,
        accountType,
        currency,
      },
    });

    if (existing) {
      return existing.id;
    }

    const created = await this.prisma.ledgerAccount.create({
      data: {
        ownerType,
        ownerId: ownerId ?? null,
        accountType,
        currency,
      },
    });

    return created.id;
  }
}
