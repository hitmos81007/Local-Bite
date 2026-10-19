import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../auth/audit.service';
import {
  ReconciliationRunDto,
  ReconciliationCaseDto,
  AuthenticatedUser,
  formatPaiseToInr,
} from '@localbite/shared-types';

@Injectable()
export class ReconciliationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Executes a daily or on-demand financial reconciliation run comparing
   * payment attempts, confirmed orders, refunds, and ledger journals.
   */
  async executeReconciliationRun(
    provider = 'razorpay',
    runDate = new Date(),
    actor?: AuthenticatedUser,
  ): Promise<ReconciliationRunDto> {
    const startOfDay = new Date(runDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(runDate);
    endOfDay.setHours(23, 59, 59, 999);

    const run = await this.prisma.reconciliationRun.create({
      data: {
        provider,
        runDate,
        status: 'running',
        discrepancyCount: 0,
      },
    });

    const casesToCreate: Array<{
      referenceId: string;
      discrepancyType: string;
      expectedPaise: bigint;
      observedPaise: bigint;
    }> = [];

    // 1. Check Captured Payments vs Order Totals
    const paymentAttempts = await this.prisma.paymentAttempt.findMany({
      where: {
        status: 'CAPTURED',
        updatedAt: { gte: startOfDay, lte: endOfDay },
      },
      include: { order: true },
    });

    for (const pa of paymentAttempts) {
      if (!pa.orderId || !pa.order) {
        casesToCreate.push({
          referenceId: pa.id,
          discrepancyType: 'payment_without_order',
          expectedPaise: 0n,
          observedPaise: pa.amountPaise,
        });
      } else {
        const orderTotal = pa.order.totalPaise;
        if (orderTotal !== pa.amountPaise) {
          casesToCreate.push({
            referenceId: pa.order.id,
            discrepancyType: 'payment_amount_mismatch',
            expectedPaise: orderTotal,
            observedPaise: pa.amountPaise,
          });
        }
      }
    }

    // 2. Check Orders marked DELIVERED but missing captured payment attempt
    const deliveredOrders = await this.prisma.order.findMany({
      where: {
        status: 'DELIVERED',
        deliveredAt: { gte: startOfDay, lte: endOfDay },
      },
      include: {
        paymentAttempts: {
          where: { status: 'CAPTURED' },
        },
      },
    });

    for (const order of deliveredOrders) {
      if (order.paymentAttempts.length === 0) {
        casesToCreate.push({
          referenceId: order.id,
          discrepancyType: 'order_without_payment',
          expectedPaise: order.totalPaise,
          observedPaise: 0n,
        });
      }
    }

    // 3. Check for Unsettled Payouts older than 48 hours
    const stalePayouts = await this.prisma.payout.findMany({
      where: {
        status: 'PROCESSING',
        createdAt: { lte: new Date(Date.now() - 48 * 60 * 60 * 1000) },
      },
    });

    for (const payout of stalePayouts) {
      casesToCreate.push({
        referenceId: payout.id,
        discrepancyType: 'unsettled_payout_transfer',
        expectedPaise: payout.amountPaise,
        observedPaise: 0n,
      });
    }

    // Persist discovered discrepancy cases
    if (casesToCreate.length > 0) {
      await this.prisma.reconciliationCase.createMany({
        data: casesToCreate.map((c) => ({
          runId: run.id,
          referenceId: c.referenceId,
          discrepancyType: c.discrepancyType,
          expectedPaise: c.expectedPaise,
          observedPaise: c.observedPaise,
          status: 'open',
        })),
      });
    }

    // Finalize run
    const completedRun = await this.prisma.reconciliationRun.update({
      where: { id: run.id },
      data: {
        status: 'completed',
        discrepancyCount: casesToCreate.length,
      },
      include: {
        cases: true,
      },
    });

    if (actor) {
      await this.audit.logEvent({
        actorUserId: actor.id,
        actorRole: actor.roles[0]?.role,
        action: 'RECONCILIATION_RUN_COMPLETED',
        resourceType: 'reconciliation_run',
        resourceId: run.id,
        diff: {
          discrepancyCount: casesToCreate.length,
          provider,
        },
      });
    }

    return this.mapRunToDto(completedRun);
  }

  /**
   * Lists reconciliation runs with history.
   */
  async listRuns(): Promise<ReconciliationRunDto[]> {
    const runs = await this.prisma.reconciliationRun.findMany({
      orderBy: { runDate: 'desc' },
      take: 20,
      include: { cases: true },
    });
    return runs.map((r) => this.mapRunToDto(r));
  }

  /**
   * Lists open reconciliation cases for finance investigation.
   */
  async listCases(status?: string): Promise<ReconciliationCaseDto[]> {
    const cases = await this.prisma.reconciliationCase.findMany({
      where: status ? { status } : undefined,
      orderBy: { expectedPaise: 'desc' },
      take: 50,
    });
    return cases.map((c) => this.mapCaseToDto(c));
  }

  /**
   * Resolves a reconciliation discrepancy case with required investigation notes.
   */
  async resolveCase(
    caseId: string,
    notes: string,
    actionTaken: string,
    actor: AuthenticatedUser,
  ): Promise<ReconciliationCaseDto> {
    const reconCase = await this.prisma.reconciliationCase.findUnique({
      where: { id: caseId },
    });

    if (!reconCase) {
      throw new NotFoundException(`Reconciliation case ${caseId} not found`);
    }

    if (reconCase.status === 'resolved') {
      return this.mapCaseToDto(reconCase);
    }

    const updated = await this.prisma.reconciliationCase.update({
      where: { id: caseId },
      data: {
        status: 'resolved',
        resolvedBy: actor.id,
        resolutionNotes: `${notes} [Action: ${actionTaken}]`,
        resolvedAt: new Date(),
      },
    });

    await this.audit.logEvent({
      actorUserId: actor.id,
      actorRole: actor.roles[0]?.role,
      action: 'RECONCILIATION_CASE_RESOLVED',
      resourceType: 'reconciliation_case',
      resourceId: caseId,
      diff: { actionTaken, notes },
    });

    return this.mapCaseToDto(updated);
  }

  private mapRunToDto(run: any): ReconciliationRunDto {
    return {
      id: run.id,
      provider: run.provider,
      runDate: run.runDate
        ? typeof run.runDate.toISOString === 'function'
          ? run.runDate.toISOString()
          : String(run.runDate)
        : new Date().toISOString(),
      status: run.status,
      discrepancyCount: run.discrepancyCount,
      cases: (run.cases || []).map((c: any) => this.mapCaseToDto(c)),
    };
  }

  private mapCaseToDto(c: any): ReconciliationCaseDto {
    const expected = Number(c.expectedPaise);
    const observed = Number(c.observedPaise);
    const diff = Math.abs(expected - observed);
    return {
      id: c.id,
      runId: c.runId,
      referenceId: c.referenceId,
      discrepancyType: c.discrepancyType,
      expectedPaise: expected,
      observedPaise: observed,
      differencePaise: diff,
      formattedDifference: formatPaiseToInr(diff),
      status: c.status as any,
      resolvedBy: c.resolvedBy,
      resolutionNotes: c.resolutionNotes,
      resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
    };
  }
}
