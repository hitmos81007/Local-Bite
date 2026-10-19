import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../auth/audit.service';
import {
  VendorSettlementStatementDto,
  VendorSettlementLineItemDto,
  AuthenticatedUser,
  formatPaiseToInr,
  RoleType,
  hasRole,
} from '@localbite/shared-types';

@Injectable()
export class SettlementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Sanitizes string values to prevent CSV Formula Injection (CWE-1236).
   * Characters =, +, -, @, \t, \r are prepended with an apostrophe.
   */
  sanitizeCsvCell(val: string | number | null | undefined): string {
    if (val === null || val === undefined) return '';
    const str = String(val).trim();
    if (/^[=+\-@\t\r]/.test(str)) {
      return `"'${str.replace(/"/g, '""')}"`;
    }
    // Escape quotes
    return `"${str.replace(/"/g, '""')}"`;
  }

  /**
   * Generates or retrieves a detailed settlement statement for a vendor and date range.
   */
  async getVendorSettlementStatement(
    vendorId: string,
    periodStart: Date,
    periodEnd: Date,
    user: AuthenticatedUser,
  ): Promise<VendorSettlementStatementDto> {
    const isOps = hasRole(user, [RoleType.ADMIN_OPS, RoleType.SUPER_ADMIN, RoleType.FINANCE_ADMIN]);
    const isVendorMember = user.vendorMemberships?.some((m) => m.vendorId === vendorId);

    if (!isOps && !isVendorMember) {
      throw new ForbiddenException('Access denied to vendor settlement statements');
    }

    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      include: {
        commissionPlan: true,
        agreements: {
          where: {
            effectiveFrom: { lte: periodEnd },
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: periodStart } }],
          },
          include: { plan: true },
          take: 1,
        },
      },
    });

    if (!vendor) {
      throw new NotFoundException(`Vendor ${vendorId} not found`);
    }

    // Find all DELIVERED orders for this vendor in this period
    const orders = await this.prisma.order.findMany({
      where: {
        outlet: { vendorId },
        status: 'DELIVERED',
        deliveredAt: {
          gte: periodStart,
          lte: periodEnd,
        },
      },
      include: {
        refunds: { where: { status: 'PROCESSED' } },
      },
      orderBy: { deliveredAt: 'desc' },
    });

    let totalGrossFoodPaise = 0;
    let totalPackagingPaise = 0;
    let totalCommissionPaise = 0;
    let totalGstOnCommissionPaise = 0;
    let totalTcsPaise = 0;
    let totalRefundAdjustmentsPaise = 0;
    let totalNetPayablePaise = 0;

    const lineItems: VendorSettlementLineItemDto[] = orders.map((order) => {
      const foodSubtotalPaise = Number(order.foodSubtotalPaise);
      const packagingPaise = Number(order.packagingPaise);
      const commissionBps = order.commissionBps || 1000; // Historical snapshot on order

      // Commission calculated strictly on eligible food revenue
      const commissionPaise = Math.round((foodSubtotalPaise * commissionBps) / 10000);
      const gstOnCommissionPaise = Math.round((commissionPaise * 1800) / 10000); // 18% GST on platform service fee
      const tcsPaise = Math.round((foodSubtotalPaise * 100) / 10000); // 1% TCS on gross food under CGST Act
      const vendorFundedDiscountPaise = 0; // standard platform promo
      const platformFundedDiscountPaise = Number(order.discountPaise || 0);

      const netPayablePaise = Math.max(
        0,
        foodSubtotalPaise + packagingPaise - commissionPaise - gstOnCommissionPaise - tcsPaise,
      );

      totalGrossFoodPaise += foodSubtotalPaise;
      totalPackagingPaise += packagingPaise;
      totalCommissionPaise += commissionPaise;
      totalGstOnCommissionPaise += gstOnCommissionPaise;
      totalTcsPaise += tcsPaise;
      totalNetPayablePaise += netPayablePaise;

      return {
        orderId: order.id,
        publicOrderNo: order.publicOrderNo,
        deliveredAt: order.deliveredAt
          ? order.deliveredAt.toISOString()
          : order.placedAt.toISOString(),
        foodSubtotalPaise,
        packagingPaise,
        vendorFundedDiscountPaise,
        platformFundedDiscountPaise,
        commissionBps,
        commissionPaise,
        gstOnCommissionPaise,
        tcsPaise,
        netPayablePaise,
        formattedNetPayable: formatPaiseToInr(netPayablePaise),
        status: 'SETTLED',
      };
    });

    return {
      vendorId: vendor.id,
      vendorName: vendor.displayName,
      periodStart: periodStart.toISOString(),
      periodEnd: periodEnd.toISOString(),
      orderCount: lineItems.length,
      totalGrossFoodPaise,
      formattedGrossFood: formatPaiseToInr(totalGrossFoodPaise),
      totalPackagingPaise,
      totalCommissionPaise,
      formattedCommission: formatPaiseToInr(totalCommissionPaise),
      totalGstOnCommissionPaise,
      totalTcsPaise,
      totalRefundAdjustmentsPaise,
      totalNetPayablePaise,
      formattedNetPayable: formatPaiseToInr(totalNetPayablePaise),
      settlementStatus: lineItems.length > 0 ? 'ELIGIBLE' : 'NO_ORDERS',
      lineItems,
    };
  }

  /**
   * Generates CSV string for statement export with Formula Injection protection.
   */
  async exportStatementCsv(
    vendorId: string,
    periodStart: Date,
    periodEnd: Date,
    user: AuthenticatedUser,
  ): Promise<string> {
    const statement = await this.getVendorSettlementStatement(
      vendorId,
      periodStart,
      periodEnd,
      user,
    );

    const headers = [
      'Order No',
      'Delivery Date',
      'Food Amount (INR)',
      'Packaging (INR)',
      'Commission Rate (%)',
      'Commission (INR)',
      'GST on Commission (INR)',
      'TCS 1% (INR)',
      'Net Payable (INR)',
    ];

    const rows = statement.lineItems.map((item) => [
      this.sanitizeCsvCell(item.publicOrderNo),
      this.sanitizeCsvCell(item.deliveredAt),
      this.sanitizeCsvCell((item.foodSubtotalPaise / 100).toFixed(2)),
      this.sanitizeCsvCell((item.packagingPaise / 100).toFixed(2)),
      this.sanitizeCsvCell((item.commissionBps / 100).toFixed(2)),
      this.sanitizeCsvCell((item.commissionPaise / 100).toFixed(2)),
      this.sanitizeCsvCell((item.gstOnCommissionPaise / 100).toFixed(2)),
      this.sanitizeCsvCell((item.tcsPaise / 100).toFixed(2)),
      this.sanitizeCsvCell((item.netPayablePaise / 100).toFixed(2)),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    return csvContent;
  }

  /**
   * Lists available Commission Plans for platform administration.
   */
  async getCommissionPlans() {
    return this.prisma.commissionPlan.findMany({
      orderBy: { commissionBps: 'asc' },
      include: {
        _count: { select: { vendors: true, agreements: true } },
      },
    });
  }

  /**
   * Creates a new Commission Plan (e.g., introductory 1000 bps = 10%).
   */
  async createCommissionPlan(
    name: string,
    commissionBps: number,
    effectiveFrom: Date,
    actor: AuthenticatedUser,
  ) {
    const plan = await this.prisma.commissionPlan.create({
      data: {
        name,
        commissionBps,
        effectiveFrom,
        approvedBy: actor.id,
      },
    });

    await this.audit.logEvent({
      actorUserId: actor.id,
      actorRole: actor.roles[0]?.role,
      action: 'COMMISSION_PLAN_CREATED',
      resourceType: 'commission_plan',
      resourceId: plan.id,
      diff: { name, commissionBps },
    });

    return plan;
  }
}
