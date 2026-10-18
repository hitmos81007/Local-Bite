import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { LedgerService } from '../database/ledger.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  AuthenticatedUser,
  canAccessVendor,
  formatPaiseToInr,
  OrderStatus,
  PaymentStatus,
  VendorOrderDto,
  VendorOrderItemDto,
  VendorOrderSummaryDto,
  OrderTimelineEventDto,
} from '@localbite/shared-types';
import {
  AcceptOrderOutput,
  RejectOrderInput,
  RejectOrderOutput,
  StartPreparingInput,
  ReadyForPickupInput,
  ToggleAcceptingOrdersInput,
  ToggleAcceptingOrdersOutput,
  VendorOrdersQueryOutput,
} from '@localbite/shared-validation';

@Injectable()
export class VendorOrdersService {
  private readonly logger = new Logger(VendorOrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
    private readonly realtimeService: RealtimeService,
  ) {}

  /**
   * Retrieves active or historical orders for a specific vendor outlet.
   * Excludes unconfirmed/abandoned checkout reservations.
   */
  async getOutletOrders(
    user: AuthenticatedUser,
    outletId: string,
    query?: Partial<VendorOrdersQueryOutput>,
  ) {
    const outlet = await this.prisma.outlet.findUnique({
      where: { id: outletId },
      include: { vendor: true },
    });

    if (!outlet) {
      throw new NotFoundException({
        code: 'OUTLET_NOT_FOUND',
        message: 'Vendor outlet not found',
      });
    }

    if (!canAccessVendor(user, outlet.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to view orders for this outlet',
      });
    }

    const page = Math.max(1, query?.page || 1);
    const limit = Math.min(100, Math.max(1, query?.limit || 20));
    const skip = (page - 1) * limit;

    const whereClause: any = {
      outletId,
      paymentStatus: 'CAPTURED', // Only show paid, confirmed orders
    };

    if (query?.status) {
      const s = query.status.toUpperCase();
      if (s === 'NEW') {
        whereClause.status = 'PLACED';
      } else if (s === 'ACTIVE') {
        whereClause.status = { in: ['ACCEPTED', 'PREPARING'] };
      } else if (s === 'READY') {
        whereClause.status = 'READY_FOR_PICKUP';
      } else if (s !== 'ALL') {
        whereClause.status = s as any;
      }
    }

    if (query?.search) {
      whereClause.publicOrderNo = {
        contains: query.search.trim().toUpperCase(),
        mode: 'insensitive',
      };
    }

    if (query?.from) {
      whereClause.placedAt = {
        ...(whereClause.placedAt || {}),
        gte: new Date(query.from),
      };
    }

    if (query?.to) {
      whereClause.placedAt = {
        ...(whereClause.placedAt || {}),
        lte: new Date(query.to),
      };
    }

    // Active orders are sorted FIFO (placedAt ASC) so older waiting orders appear first
    const isKitchenQueue =
      query?.status === 'NEW' ||
      query?.status === 'PLACED' ||
      query?.status === 'ACTIVE' ||
      query?.status === 'ACCEPTED' ||
      query?.status === 'PREPARING';

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where: whereClause,
        include: {
          outlet: true,
          customer: true,
          items: true,
          statusEvents: { orderBy: { occurredAt: 'asc' } },
        },
        orderBy: { placedAt: isKitchenQueue ? 'asc' : 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.order.count({ where: whereClause }),
    ]);

    return {
      orders: orders.map((o) => this.mapToVendorOrderDto(o)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Retrieves full vendor order details with items, customizations, and operational timeline.
   */
  async getOrderDetails(
    user: AuthenticatedUser,
    orderId: string,
  ): Promise<VendorOrderDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        outlet: { include: { vendor: true } },
        customer: true,
        items: true,
        statusEvents: { orderBy: { occurredAt: 'asc' } },
      },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    if (!canAccessVendor(user, order.outlet.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to view this order',
      });
    }

    return this.mapToVendorOrderDto(order);
  }

  /**
   * Vendor accepts a newly placed order and confirms preparation duration.
   * Transitions PLACED -> ACCEPTED.
   * Idempotent & protected by database optimistic locking.
   */
  async acceptOrder(
    user: AuthenticatedUser,
    orderId: string,
    dto: AcceptOrderOutput,
  ): Promise<VendorOrderDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { outlet: { include: { vendor: true } } },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    if (!canAccessVendor(user, order.outlet.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to accept orders for this outlet',
      });
    }

    if (order.outlet.vendor.status === 'SUSPENDED') {
      throw new BadRequestException({
        code: 'VENDOR_SUSPENDED',
        message: 'Cannot accept orders while vendor organization is administratively suspended',
      });
    }

    // Idempotent short-circuit
    if (order.status === 'ACCEPTED') {
      return this.getOrderDetails(user, orderId);
    }

    if (order.status !== 'PLACED') {
      throw new BadRequestException({
        code: 'INVALID_ORDER_STATE',
        message: `Order cannot be accepted from current status '${order.status}'. Must be 'PLACED'.`,
      });
    }

    if (order.paymentStatus !== 'CAPTURED') {
      throw new BadRequestException({
        code: 'PAYMENT_NOT_CAPTURED',
        message: 'Cannot accept order before payment capture is verified',
      });
    }

    const prepTimeMinutes = dto.prepTimeMinutes || order.outlet.prepMinutes || 15;

    // Atomic compare-and-set transition
    await this.prisma.runInTransaction(async (tx) => {
      const updateRes = await tx.order.updateMany({
        where: { id: orderId, status: 'PLACED' },
        data: {
          status: 'ACCEPTED',
          acceptedAt: new Date(),
          version: { increment: 1 },
        },
      });

      if (updateRes.count === 0) {
        throw new ConflictException({
          code: 'CONCURRENT_MUTATION_CONFLICT',
          message: 'Order status was modified concurrently by another staff action',
        });
      }

      await tx.orderStatusEvent.create({
        data: {
          orderId,
          fromStatus: 'PLACED',
          toStatus: 'ACCEPTED',
          actorId: user.id,
          actorKind: 'VENDOR_STAFF',
          reasonCode: 'VENDOR_ACCEPTED',
          metadataJson: {
            prepTimeMinutes,
            staffName: user.displayName || user.email || user.id,
          },
        },
      });

      // Durable transactional outbox event
      await tx.outboxEvent.create({
        data: {
          aggregateType: 'ORDER',
          aggregateId: order.id,
          eventType: 'order.accepted.v1',
          uniqueKey: `outbox_order_accepted_${order.id}`,
          payload: {
            orderId: order.id,
            publicOrderNo: order.publicOrderNo,
            outletId: order.outletId,
            prepTimeMinutes,
            acceptedAt: new Date().toISOString(),
          },
        },
      });
    });

    // Real-time broadcast
    this.realtimeService.emitOrderEvent({
      eventId: `evt_accepted_${order.id}_${Date.now()}`,
      eventType: 'order.accepted.v1',
      orderId: order.id,
      outletId: order.outletId,
      publicOrderNo: order.publicOrderNo,
      status: OrderStatus.ACCEPTED,
      occurredAt: new Date().toISOString(),
      data: { prepTimeMinutes },
    });

    return this.getOrderDetails(user, orderId);
  }

  /**
   * Vendor rejects an order with a mandatory structured reason code.
   * If the order was prepaid (CAPTURED), creates a formal Refund record and posts a double-entry liability adjustment.
   * Transitions PLACED -> CANCELLED.
   */
  async rejectOrder(
    user: AuthenticatedUser,
    orderId: string,
    dto: RejectOrderInput | RejectOrderOutput,
  ): Promise<VendorOrderDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { outlet: { include: { vendor: true } } },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    if (!canAccessVendor(user, order.outlet.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to reject orders for this outlet',
      });
    }

    // Idempotent short-circuit
    if (order.status === 'CANCELLED') {
      return this.getOrderDetails(user, orderId);
    }

    if (order.status !== 'PLACED') {
      throw new BadRequestException({
        code: 'INVALID_ORDER_STATE',
        message: `Orders can only be rejected before kitchen acceptance. Current status: '${order.status}'.`,
      });
    }

    const reasonCode = (dto.reasonCode || (dto as any).reason_code || 'other') as string;
    const rejectionText = dto.reason
      ? `${reasonCode}: ${dto.reason}`
      : reasonCode;

    await this.prisma.runInTransaction(async (tx) => {
      const updateRes = await tx.order.updateMany({
        where: { id: orderId, status: 'PLACED' },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          rejectionReason: rejectionText,
          version: { increment: 1 },
        },
      });

      if (updateRes.count === 0) {
        throw new ConflictException({
          code: 'CONCURRENT_MUTATION_CONFLICT',
          message: 'Order status was modified concurrently by another staff action',
        });
      }

      await tx.orderStatusEvent.create({
        data: {
          orderId,
          fromStatus: 'PLACED',
          toStatus: 'CANCELLED',
          actorId: user.id,
          actorKind: 'VENDOR_STAFF',
          reasonCode,
          metadataJson: {
            reason: dto.reason,
            staffName: user.displayName || user.email || user.id,
          },
        },
      });

      // FINANCIAL EXCEPTION & REFUND LIABILITY BOOKING:
      if (order.paymentStatus === 'CAPTURED') {
        const paymentAttempt = await tx.paymentAttempt.findFirst({
          where: { orderId: order.id, status: 'CAPTURED' },
        });

        if (paymentAttempt) {
          await tx.refund.create({
            data: {
              orderId: order.id,
              paymentAttemptId: paymentAttempt.id,
              amountPaise: order.totalPaise,
              reasonCode,
              status: 'REQUESTED',
              requestedBy: user.id,
            },
          });
        }

        // Durable Outbox event notifying refund coordinator
        await tx.outboxEvent.create({
          data: {
            aggregateType: 'ORDER',
            aggregateId: order.id,
            eventType: 'order.cancelled.v1',
            uniqueKey: `outbox_order_cancelled_${order.id}`,
            payload: {
              orderId: order.id,
              publicOrderNo: order.publicOrderNo,
              outletId: order.outletId,
              reasonCode,
              reason: dto.reason,
              refundRequired: true,
              refundAmountPaise: Number(order.totalPaise),
              cancelledAt: new Date().toISOString(),
            },
          },
        });
      }
    });

    // Post double-entry reversal journal to ensure financial liability balances
    if (order.paymentStatus === 'CAPTURED') {
      try {
        await this.postRejectionRefundJournal(order);
      } catch (err: any) {
        this.logger.error(
          `Failed to post refund journal for rejected order ${order.id}: ${err.message}`,
          err.stack,
        );
      }
    }

    // Real-time broadcast
    this.realtimeService.emitOrderEvent({
      eventId: `evt_cancelled_${order.id}_${Date.now()}`,
      eventType: 'order.cancelled.v1',
      orderId: order.id,
      outletId: order.outletId,
      publicOrderNo: order.publicOrderNo,
      status: OrderStatus.CANCELLED,
      occurredAt: new Date().toISOString(),
      data: {
        reasonCode,
        reason: dto.reason,
        refundRequired: order.paymentStatus === 'CAPTURED',
      },
    });

    return this.getOrderDetails(user, orderId);
  }

  /**
   * Vendor starts preparation and food cooking.
   * Transitions ACCEPTED -> PREPARING.
   */
  async startPreparing(
    user: AuthenticatedUser,
    orderId: string,
    dto?: StartPreparingInput,
  ): Promise<VendorOrderDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { outlet: { include: { vendor: true } } },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    if (!canAccessVendor(user, order.outlet.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to manage food preparation for this outlet',
      });
    }

    // Idempotent short-circuit
    if (order.status === 'PREPARING') {
      return this.getOrderDetails(user, orderId);
    }

    if (order.status !== 'ACCEPTED') {
      throw new BadRequestException({
        code: 'INVALID_ORDER_STATE',
        message: `Order must be in ACCEPTED state to start cooking. Current status: '${order.status}'.`,
      });
    }

    await this.prisma.runInTransaction(async (tx) => {
      const updateRes = await tx.order.updateMany({
        where: { id: orderId, status: 'ACCEPTED' },
        data: {
          status: 'PREPARING',
          version: { increment: 1 },
        },
      });

      if (updateRes.count === 0) {
        throw new ConflictException({
          code: 'CONCURRENT_MUTATION_CONFLICT',
          message: 'Order status was modified concurrently by another action',
        });
      }

      await tx.orderStatusEvent.create({
        data: {
          orderId,
          fromStatus: 'ACCEPTED',
          toStatus: 'PREPARING',
          actorId: user.id,
          actorKind: 'VENDOR_STAFF',
          reasonCode: 'PREPARATION_STARTED',
          metadataJson: {
            note: dto?.note,
            staffName: user.displayName || user.email || user.id,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'ORDER',
          aggregateId: order.id,
          eventType: 'order.preparing.v1',
          uniqueKey: `outbox_order_preparing_${order.id}`,
          payload: {
            orderId: order.id,
            publicOrderNo: order.publicOrderNo,
            outletId: order.outletId,
            timestamp: new Date().toISOString(),
          },
        },
      });
    });

    this.realtimeService.emitOrderEvent({
      eventId: `evt_preparing_${order.id}_${Date.now()}`,
      eventType: 'order.preparing.v1',
      orderId: order.id,
      outletId: order.outletId,
      publicOrderNo: order.publicOrderNo,
      status: OrderStatus.PREPARING,
      occurredAt: new Date().toISOString(),
      data: { note: dto?.note },
    });

    return this.getOrderDetails(user, orderId);
  }

  /**
   * Vendor marks food preparation complete and packed for pickup.
   * Transitions PREPARING -> READY_FOR_PICKUP.
   * Emits durable order.ready.v1 event for future Phase 08 rider dispatch.
   */
  async markReadyForPickup(
    user: AuthenticatedUser,
    orderId: string,
    dto?: ReadyForPickupInput,
  ): Promise<VendorOrderDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { outlet: { include: { vendor: true } } },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    if (!canAccessVendor(user, order.outlet.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to mark orders ready for this outlet',
      });
    }

    // Idempotent short-circuit
    if (order.status === 'READY_FOR_PICKUP') {
      return this.getOrderDetails(user, orderId);
    }

    if (order.status !== 'PREPARING' && order.status !== 'ACCEPTED') {
      throw new BadRequestException({
        code: 'INVALID_ORDER_STATE',
        message: `Order must be PREPARING or ACCEPTED before being marked ready. Current status: '${order.status}'.`,
      });
    }

    await this.prisma.runInTransaction(async (tx) => {
      const updateRes = await tx.order.updateMany({
        where: { id: orderId, status: { in: ['PREPARING', 'ACCEPTED'] } },
        data: {
          status: 'READY_FOR_PICKUP',
          readyAt: new Date(),
          version: { increment: 1 },
        },
      });

      if (updateRes.count === 0) {
        throw new ConflictException({
          code: 'CONCURRENT_MUTATION_CONFLICT',
          message: 'Order status was modified concurrently by another action',
        });
      }

      await tx.orderStatusEvent.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: 'READY_FOR_PICKUP',
          actorId: user.id,
          actorKind: 'VENDOR_STAFF',
          reasonCode: 'FOOD_READY',
          metadataJson: {
            note: dto?.note,
            staffName: user.displayName || user.email || user.id,
          },
        },
      });

      // Durable outbox event for Phase 08 dispatch engine
      await tx.outboxEvent.create({
        data: {
          aggregateType: 'ORDER',
          aggregateId: order.id,
          eventType: 'order.ready.v1',
          uniqueKey: `outbox_order_ready_${order.id}`,
          payload: {
            orderId: order.id,
            publicOrderNo: order.publicOrderNo,
            outletId: order.outletId,
            readyAt: new Date().toISOString(),
          },
        },
      });
    });

    this.realtimeService.emitOrderEvent({
      eventId: `evt_ready_${order.id}_${Date.now()}`,
      eventType: 'order.ready.v1',
      orderId: order.id,
      outletId: order.outletId,
      publicOrderNo: order.publicOrderNo,
      status: OrderStatus.READY_FOR_PICKUP,
      occurredAt: new Date().toISOString(),
      data: { note: dto?.note },
    });

    return this.getOrderDetails(user, orderId);
  }

  /**
   * Retrieves operational summary metrics for a vendor outlet.
   */
  async getOrderSummary(
    user: AuthenticatedUser,
    outletId: string,
  ): Promise<VendorOrderSummaryDto> {
    const outlet = await this.prisma.outlet.findUnique({
      where: { id: outletId },
      include: { vendor: true },
    });

    if (!outlet) {
      throw new NotFoundException({
        code: 'OUTLET_NOT_FOUND',
        message: 'Vendor outlet not found',
      });
    }

    if (!canAccessVendor(user, outlet.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to view metrics for this outlet',
      });
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      newOrdersCount,
      acceptedCount,
      preparingCount,
      readyCount,
      completedTodayCount,
      cancelledTodayCount,
    ] = await Promise.all([
      this.prisma.order.count({
        where: { outletId, status: 'PLACED', paymentStatus: 'CAPTURED' },
      }),
      this.prisma.order.count({
        where: { outletId, status: 'ACCEPTED', paymentStatus: 'CAPTURED' },
      }),
      this.prisma.order.count({
        where: { outletId, status: 'PREPARING', paymentStatus: 'CAPTURED' },
      }),
      this.prisma.order.count({
        where: { outletId, status: 'READY_FOR_PICKUP', paymentStatus: 'CAPTURED' },
      }),
      this.prisma.order.count({
        where: {
          outletId,
          status: 'DELIVERED',
          placedAt: { gte: todayStart },
        },
      }),
      this.prisma.order.count({
        where: {
          outletId,
          status: 'CANCELLED',
          placedAt: { gte: todayStart },
        },
      }),
    ]);

    return {
      outletId: outlet.id,
      outletName: outlet.name,
      newOrdersCount,
      acceptedCount,
      preparingCount,
      readyCount,
      completedTodayCount,
      cancelledTodayCount,
      isPaused: outlet.isPaused,
      maxParallelOrders: outlet.capacity,
      prepMinutesDefault: outlet.prepMinutes,
    };
  }

  /**
   * Fast capacity control: pause or unpause new incoming customer orders.
   */
  async toggleAcceptingOrders(
    user: AuthenticatedUser,
    outletId: string,
    dto: ToggleAcceptingOrdersInput | ToggleAcceptingOrdersOutput,
  ) {
    const outlet = await this.prisma.outlet.findUnique({
      where: { id: outletId },
      include: { vendor: true },
    });

    if (!outlet) {
      throw new NotFoundException({
        code: 'OUTLET_NOT_FOUND',
        message: 'Outlet not found',
      });
    }

    if (!canAccessVendor(user, outlet.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to change operational status of this outlet',
      });
    }

    if (!dto.isPaused && outlet.vendor.status === 'SUSPENDED') {
      throw new BadRequestException({
        code: 'VENDOR_SUSPENDED',
        message: 'Cannot open outlet while vendor organization is administratively suspended',
      });
    }

    const updated = await this.prisma.outlet.update({
      where: { id: outletId },
      data: { isPaused: dto.isPaused },
    });

    if (dto.isPaused && dto.reason) {
      await this.prisma.outletShiftException.create({
        data: {
          outletId,
          beginsAt: new Date(),
          endsAt: dto.pausedUntil
            ? new Date(dto.pausedUntil)
            : new Date(Date.now() + 2 * 60 * 60 * 1000), // Default 2 hours
          status: 'closed',
          reason: dto.reason,
        },
      });
    }

    return {
      outletId: updated.id,
      outletName: updated.name,
      isPaused: updated.isPaused,
      reason: dto.reason,
      pausedUntil: dto.pausedUntil,
    };
  }

  /**
   * Operations Admin API: List active and recent orders across outlets.
   */
  async adminListOrders(query?: {
    outletId?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, query?.page || 1);
    const limit = Math.min(100, Math.max(1, query?.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = { paymentStatus: 'CAPTURED' };
    if (query?.outletId) where.outletId = query.outletId;
    if (query?.status) where.status = query.status.toUpperCase();

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: {
          outlet: { include: { vendor: true } },
          customer: true,
          items: true,
          statusEvents: { orderBy: { occurredAt: 'asc' } },
        },
        orderBy: { placedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      orders: orders.map((o) => this.mapToVendorOrderDto(o)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Operations Admin API: Identify orders requiring immediate intervention.
   */
  async adminGetExceptions() {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    const fortyFiveMinutesAgo = new Date(Date.now() - 45 * 60 * 1000);

    const [unacceptedOverdue, rejectedPrepaid, longPreparing] = await Promise.all([
      // 1. Orders awaiting acceptance for > 5 minutes
      this.prisma.order.findMany({
        where: {
          status: 'PLACED',
          paymentStatus: 'CAPTURED',
          placedAt: { lte: fiveMinutesAgo },
        },
        include: {
          outlet: { include: { vendor: true } },
          customer: true,
          items: true,
          statusEvents: { orderBy: { occurredAt: 'asc' } },
        },
        orderBy: { placedAt: 'asc' },
      }),
      // 2. Rejected prepaid orders awaiting refund processing
      this.prisma.order.findMany({
        where: {
          status: 'CANCELLED',
          paymentStatus: 'CAPTURED',
          refunds: { some: { status: 'REQUESTED' } },
        },
        include: {
          outlet: { include: { vendor: true } },
          customer: true,
          items: true,
          refunds: true,
          statusEvents: { orderBy: { occurredAt: 'asc' } },
        },
        orderBy: { cancelledAt: 'desc' },
      }),
      // 3. Orders stuck in PREPARING for > 45 minutes
      this.prisma.order.findMany({
        where: {
          status: 'PREPARING',
          paymentStatus: 'CAPTURED',
          acceptedAt: { lte: fortyFiveMinutesAgo },
        },
        include: {
          outlet: { include: { vendor: true } },
          customer: true,
          items: true,
          statusEvents: { orderBy: { occurredAt: 'asc' } },
        },
        orderBy: { acceptedAt: 'asc' },
      }),
    ]);

    return {
      unacceptedOverdue: unacceptedOverdue.map((o) => this.mapToVendorOrderDto(o)),
      rejectedPrepaid: rejectedPrepaid.map((o) => this.mapToVendorOrderDto(o)),
      longPreparing: longPreparing.map((o) => this.mapToVendorOrderDto(o)),
      totalExceptions:
        unacceptedOverdue.length + rejectedPrepaid.length + longPreparing.length,
    };
  }

  /**
   * Posts balanced double-entry accounting journal for vendor order rejection:
   * Debits previously allocated VENDOR_PAYABLE, PLATFORM_REVENUE, DELIVERY_PAYABLE, GST_TAX_LIABILITY
   * Credits REFUND_LIABILITY = totalPaidPaise.
   */
  private async postRejectionRefundJournal(order: any): Promise<void> {
    const vendorId = order.outlet?.vendorId || null;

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
    const refundLiabilityAccount = await this.ledgerService.ensureAccount(
      'platform',
      null,
      'REFUND_LIABILITY',
    );

    const totalPaidPaise = BigInt(order.totalPaise);
    const foodSubtotal = BigInt(order.foodSubtotalPaise);
    const packaging = BigInt(order.packagingPaise || 0);
    const delivery = BigInt(order.deliveryFeePaise || 0);
    const platformFee = BigInt(order.platformFeePaise || 0);
    const taxTotal = BigInt(order.taxTotalPaise || 0);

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

    // DEBITS: Reversing previous allocation
    if (vendorNetPaise > 0n) {
      entries.push({
        accountId: vendorPayableAccount,
        direction: 'debit',
        amountPaise: vendorNetPaise,
      });
    }
    if (platformCreditPaise > 0n) {
      entries.push({
        accountId: platformRevenueAccount,
        direction: 'debit',
        amountPaise: platformCreditPaise,
      });
    }
    if (delivery > 0n) {
      entries.push({
        accountId: deliveryPayableAccount,
        direction: 'debit',
        amountPaise: delivery,
      });
    }
    if (taxTotal > 0n) {
      entries.push({
        accountId: taxLiabilityAccount,
        direction: 'debit',
        amountPaise: taxTotal,
      });
    }

    // CREDIT: Booking customer refund liability
    entries.push({
      accountId: refundLiabilityAccount,
      direction: 'credit',
      amountPaise: totalPaidPaise,
    });

    await this.ledgerService.postJournalTransaction({
      referenceType: 'order',
      referenceId: order.id,
      journalType: 'ORDER_REJECTION_REFUND_BOOKED',
      uniqueKey: `ledger_refund_liability_${order.id}`,
      orderId: order.id,
      entries,
    });
  }

  private mapToVendorOrderDto(order: any): VendorOrderDto {
    const addressSnapshot = (order.addressSnapshot as any) || {};

    const items: VendorOrderItemDto[] = (order.items || []).map((i: any) => ({
      id: i.id,
      menuItemId: i.menuItemId,
      name: i.itemNameSnapshot,
      quantity: i.quantity,
      unitPricePaise: Number(i.unitPricePaise),
      lineTotalPaise: Number(i.lineTotalPaise),
      formattedLineTotal: formatPaiseToInr(i.lineTotalPaise),
      options: (i.optionsSnapshot as any[]) || [],
      note: i.note || undefined,
    }));

    const timeline: OrderTimelineEventDto[] = (order.statusEvents || []).map(
      (ev: any) => ({
        status: ev.toStatus.toLowerCase(),
        occurredAt: ev.occurredAt.toISOString(),
        reasonCode: ev.reasonCode || undefined,
        actorKind: ev.actorKind || undefined,
        metadata: ev.metadataJson || undefined,
      }),
    );

    // Extract accepted prep time if recorded in statusEvents
    const acceptedEvent = order.statusEvents?.find(
      (e: any) => e.toStatus === 'ACCEPTED',
    );
    const estimatedPrepMinutes =
      (acceptedEvent?.metadataJson as any)?.prepTimeMinutes ??
      order.outlet?.prepMinutes ??
      15;

    // Mask phone number for privacy: "+91 98*** **210"
    let phoneMasked: string | null = null;
    const phone =
      addressSnapshot.phoneE164 ||
      addressSnapshot.phone_e164 ||
      order.customer?.phoneE164;
    if (phone && phone.length >= 8) {
      phoneMasked = `${phone.slice(0, 5)}*** **${phone.slice(-3)}`;
    }

    return {
      id: order.id,
      publicOrderNo: order.publicOrderNo,
      customerId: order.customerId,
      customer: {
        id: order.customerId,
        displayName:
          addressSnapshot.recipientName ||
          addressSnapshot.recipient_name ||
          order.customer?.displayName ||
          'Customer',
        phoneMasked,
      },
      outletId: order.outletId,
      outletName: order.outlet?.name || '',
      status: (order.status.toLowerCase() as OrderStatus),
      paymentStatus: (order.paymentStatus.toLowerCase() as PaymentStatus),
      fulfillmentStatus: (order.fulfillmentStatus || 'pending').toLowerCase(),
      foodSubtotalPaise: Number(order.foodSubtotalPaise),
      packagingPaise: Number(order.packagingPaise),
      totalPaise: Number(order.totalPaise),
      formattedTotal: formatPaiseToInr(order.totalPaise),
      placedAt: order.placedAt.toISOString(),
      acceptedAt: order.acceptedAt ? order.acceptedAt.toISOString() : null,
      readyAt: order.readyAt ? order.readyAt.toISOString() : null,
      cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
      rejectionReason: order.rejectionReason || null,
      estimatedPrepMinutes,
      specialInstructions: addressSnapshot.serviceNote || null,
      items,
      timeline,
      version: order.version || 1,
    };
  }
}
