import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import {
  AdminDashboardMetricsDto,
  LedgerJournalDto,
  formatPaiseToInr,
} from '@localbite/shared-types';

@Injectable()
export class OpsFinanceService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Calculates real-time operational and financial overview KPI metrics
   * directly from PostgreSQL transactional data.
   */
  async getDashboardMetrics(dateFrom?: Date, dateTo?: Date): Promise<AdminDashboardMetricsDto> {
    const from = dateFrom || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days default
    const to = dateTo || new Date();

    const [
      allOrders,
      refundsPendingCount,
      completedRefunds,
      payoutsPendingApprovalCount,
      reconciliationExceptionsCount,
      activeVendorsCount,
      availableRidersCount,
      openSupportTicketsCount,
    ] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          placedAt: { gte: from, lte: to },
        },
        select: {
          status: true,
          totalPaise: true,
          foodSubtotalPaise: true,
          platformFeePaise: true,
          commissionBps: true,
        },
      }),
      this.prisma.refund.count({
        where: { status: { in: ['REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING'] } },
      }),
      this.prisma.refund.findMany({
        where: { status: { in: ['PROCESSED', 'COMPLETED'] } },
        select: { amountPaise: true },
      }),
      this.prisma.payout.count({
        where: { status: 'PENDING_APPROVAL' },
      }),
      this.prisma.reconciliationCase.count({
        where: { status: 'open' },
      }),
      this.prisma.vendor.count({
        where: { status: 'APPROVED' },
      }),
      this.prisma.rider.count({
        where: { available: true },
      }),
      this.prisma.supportTicket.count({
        where: { status: 'OPEN' },
      }),
    ]);

    let ordersConfirmedCount = 0;
    let ordersDeliveredCount = 0;
    let ordersActiveCount = 0;
    let ordersCancelledCount = 0;
    let grossOrderValuePaise = 0;
    let platformCommissionEarnedPaise = 0;
    let platformFeesEarnedPaise = 0;
    let vendorPayableOutstandingPaise = 0;

    for (const order of allOrders) {
      if (order.status !== 'CANCELLED' && order.status !== 'DELIVERY_FAILED') {
        ordersConfirmedCount++;
      }

      if (order.status === 'DELIVERED') {
        ordersDeliveredCount++;
        const total = Number(order.totalPaise);
        const food = Number(order.foodSubtotalPaise);
        const fee = Number(order.platformFeePaise);
        const bps = order.commissionBps || 1000;

        grossOrderValuePaise += total;
        platformFeesEarnedPaise += fee;

        const commission = Math.round((food * bps) / 10000);
        platformCommissionEarnedPaise += commission;

        const gstOnComm = Math.round((commission * 1800) / 10000);
        const tcs = Math.round((food * 100) / 10000);
        const netVendor = Math.max(0, food - commission - gstOnComm - tcs);
        vendorPayableOutstandingPaise += netVendor;
      } else if (
        ['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP', 'EN_ROUTE'].includes(
          order.status,
        )
      ) {
        ordersActiveCount++;
      } else if (order.status === 'CANCELLED') {
        ordersCancelledCount++;
      }
    }

    const refundsCompletedCount = completedRefunds.length;
    const refundsCompletedPaise = completedRefunds.reduce(
      (sum, r) => sum + Number(r.amountPaise),
      0,
    );

    // Approximate rider payable outstanding from completed delivery tasks
    const completedTasks = await this.prisma.deliveryTask.findMany({
      where: { status: 'COMPLETED' },
      select: { finalRiderPayPaise: true, expectedRiderPayPaise: true },
      take: 100,
    });
    const riderPayableOutstandingPaise = completedTasks.reduce(
      (sum, t) => sum + Number(t.finalRiderPayPaise || t.expectedRiderPayPaise || 0n),
      0,
    );

    return {
      ordersConfirmedCount,
      ordersDeliveredCount,
      ordersActiveCount,
      ordersCancelledCount,
      grossOrderValuePaise,
      formattedGrossOrderValue: formatPaiseToInr(grossOrderValuePaise),
      platformCommissionEarnedPaise,
      formattedCommission: formatPaiseToInr(platformCommissionEarnedPaise),
      platformFeesEarnedPaise,
      formattedPlatformFees: formatPaiseToInr(platformFeesEarnedPaise),
      vendorPayableOutstandingPaise,
      formattedVendorPayable: formatPaiseToInr(vendorPayableOutstandingPaise),
      riderPayableOutstandingPaise,
      formattedRiderPayable: formatPaiseToInr(riderPayableOutstandingPaise),
      refundsPendingCount,
      refundsCompletedCount,
      refundsCompletedPaise,
      formattedRefundsCompleted: formatPaiseToInr(refundsCompletedPaise),
      payoutsPendingApprovalCount,
      reconciliationExceptionsCount,
      activeVendorsCount,
      availableRidersCount,
      openSupportTicketsCount,
    };
  }

  /**
   * Retrieves posted ledger journals with entries for double-entry financial inspection.
   */
  async getLedgerJournals(limit = 50, offset = 0): Promise<{ journals: LedgerJournalDto[]; total: number }> {
    const [journals, total] = await Promise.all([
      this.prisma.ledgerJournal.findMany({
        include: {
          order: { select: { publicOrderNo: true } },
          entries: {
            include: { account: true },
          },
        },
        orderBy: { occurredAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.ledgerJournal.count(),
    ]);

    return {
      journals: journals.map((j) => {
        let debits = 0;
        let credits = 0;

        const entries = j.entries.map((e) => {
          const amt = Number(e.amountPaise);
          if (e.direction === 'DEBIT') debits += amt;
          if (e.direction === 'CREDIT') credits += amt;

          return {
            id: e.id,
            accountId: e.accountId,
            accountOwnerType: e.account.ownerType,
            accountType: e.account.accountType,
            direction: e.direction.toLowerCase() as 'debit' | 'credit',
            amountPaise: amt,
            formattedAmount: formatPaiseToInr(amt),
          };
        });

        return {
          id: j.id,
          orderId: j.orderId,
          publicOrderNo: j.order?.publicOrderNo || null,
          referenceType: j.referenceType,
          referenceId: j.referenceId,
          journalType: j.journalType,
          postingStatus: j.postingStatus.toLowerCase(),
          uniqueKey: j.uniqueKey,
          occurredAt: j.occurredAt.toISOString(),
          totalDebitsPaise: debits,
          totalCreditsPaise: credits,
          isBalanced: debits === credits,
          entries,
        };
      }),
      total,
    };
  }

  /**
   * Lists orders that have requested cancellation or were cancelled.
   */
  async listCancellations(limit = 20, offset = 0) {
    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          OR: [
            { cancellationStatus: { not: 'none' } },
            { status: 'CANCELLED' },
          ],
        },
        include: {
          customer: { select: { displayName: true, phoneE164: true } },
          outlet: { select: { name: true } },
          refunds: true,
        },
        orderBy: { placedAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.order.count({
        where: {
          OR: [
            { cancellationStatus: { not: 'none' } },
            { status: 'CANCELLED' },
          ],
        },
      }),
    ]);

    return {
      cancellations: orders.map((o) => ({
        id: o.id,
        publicOrderNo: o.publicOrderNo,
        customerName: o.customer.displayName || 'Customer',
        customerPhone: o.customer.phoneE164,
        outletName: o.outlet.name,
        status: o.status.toLowerCase(),
        cancellationStatus: o.cancellationStatus || 'none',
        cancellationReason: o.cancellationReason || o.rejectionReason,
        cancellationRequestedAt: o.cancellationRequestedAt ? o.cancellationRequestedAt.toISOString() : null,
        totalPaise: Number(o.totalPaise),
        formattedTotal: formatPaiseToInr(Number(o.totalPaise)),
        refundCount: o.refunds.length,
      })),
      total,
    };
  }

  /**
   * Generates customer-visible order receipt with accurate pricing snapshots.
   */
  async getOrderReceipt(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        outlet: { select: { name: true, pickupAddress: true, pincode: true } },
        items: true,
        paymentAttempts: { where: { status: 'CAPTURED' } },
        refunds: true,
      },
    });

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }

    const totalPaise = Number(order.totalPaise);
    const foodSubtotalPaise = Number(order.foodSubtotalPaise);
    const packagingPaise = Number(order.packagingPaise);
    const deliveryFeePaise = Number(order.deliveryFeePaise);
    const platformFeePaise = Number(order.platformFeePaise);
    const discountPaise = Number(order.discountPaise);
    const taxTotalPaise = Number(order.taxTotalPaise);

    return {
      orderId: order.id,
      publicOrderNo: order.publicOrderNo,
      outletName: order.outlet.name,
      outletAddress: order.outlet.pickupAddress,
      status: order.status.toLowerCase(),
      placedAt: order.placedAt.toISOString(),
      deliveredAt: order.deliveredAt ? order.deliveredAt.toISOString() : null,
      foodSubtotalPaise,
      formattedFoodSubtotal: formatPaiseToInr(foodSubtotalPaise),
      packagingPaise,
      formattedPackaging: formatPaiseToInr(packagingPaise),
      deliveryFeePaise,
      formattedDeliveryFee: formatPaiseToInr(deliveryFeePaise),
      platformFeePaise,
      formattedPlatformFee: formatPaiseToInr(platformFeePaise),
      discountPaise,
      formattedDiscount: formatPaiseToInr(discountPaise),
      taxTotalPaise,
      formattedTax: formatPaiseToInr(taxTotalPaise),
      totalPaise,
      formattedTotal: formatPaiseToInr(totalPaise),
      items: order.items.map((i) => ({
        name: i.itemNameSnapshot,
        quantity: i.quantity,
        unitPricePaise: Number(i.unitPricePaise),
        formattedUnitPrice: formatPaiseToInr(Number(i.unitPricePaise)),
        lineTotalPaise: Number(i.lineTotalPaise),
        formattedLineTotal: formatPaiseToInr(Number(i.lineTotalPaise)),
      })),
      paymentMethod: order.paymentAttempts[0]?.provider || 'Razorpay',
      paymentReference: order.paymentAttempts[0]?.providerPaymentId || null,
      refunds: order.refunds.map((r) => ({
        amountPaise: Number(r.amountPaise),
        formattedAmount: formatPaiseToInr(Number(r.amountPaise)),
        status: r.status.toLowerCase(),
      })),
    };
  }
}
