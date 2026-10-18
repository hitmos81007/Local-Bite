import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import {
  AddressDto,
  OrderDto,
  OrderItemDto,
  OrderStatus,
  OrderTimelineEventDto,
  PaymentStatus,
  formatPaiseToInr,
} from '@localbite/shared-types';

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Retrieves paginated orders for the authenticated customer.
   * Excludes incomplete checkout reservations (where paymentStatus != CAPTURED).
   */
  async getOrders(
    userId: string,
    query?: { status?: string; page?: number; limit?: number },
  ) {
    const page = Math.max(1, query?.page || 1);
    const limit = Math.min(50, Math.max(1, query?.limit || 20));
    const skip = (page - 1) * limit;

    const whereClause: any = {
      customerId: userId,
      paymentStatus: 'CAPTURED', // Only show successfully paid, placed orders
    };

    if (query?.status) {
      whereClause.status = query.status.toUpperCase();
    }

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where: whereClause,
        include: {
          outlet: { include: { vendor: true } },
          items: true,
          statusEvents: { orderBy: { occurredAt: 'asc' } },
        },
        orderBy: { placedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.order.count({ where: whereClause }),
    ]);

    return {
      orders: orders.map((o) => this.mapOrderToDto(o)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Retrieves full historical order details by ID, enforcing customer ownership.
   */
  async getOrderDetails(userId: string, orderId: string): Promise<OrderDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        outlet: { include: { vendor: true } },
        items: true,
        statusEvents: { orderBy: { occurredAt: 'asc' } },
        paymentAttempts: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    if (order.customerId !== userId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to view this order',
      });
    }

    return this.mapOrderToDto(order);
  }

  /**
   * Returns lightweight order status for polling / refresh.
   */
  async getOrderStatus(userId: string, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        publicOrderNo: true,
        customerId: true,
        status: true,
        paymentStatus: true,
        fulfillmentStatus: true,
        placedAt: true,
        acceptedAt: true,
        readyAt: true,
      },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    if (order.customerId !== userId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to view this order',
      });
    }

    return {
      orderId: order.id,
      publicOrderNo: order.publicOrderNo,
      status: (order.status.toLowerCase() as OrderStatus),
      paymentStatus: (order.paymentStatus.toLowerCase() as PaymentStatus),
      fulfillmentStatus: order.fulfillmentStatus.toLowerCase(),
      placedAt: order.placedAt.toISOString(),
      acceptedAt: order.acceptedAt?.toISOString() || null,
      readyAt: order.readyAt?.toISOString() || null,
    };
  }

  private mapOrderToDto(order: any): OrderDto {
    const addressSnapshot: AddressDto =
      (order.addressSnapshot as any) || ({} as AddressDto);
    const vendorSnapshot = (order.vendorSnapshot as any) || {};
    const pricingSnapshot = (order.pricingSnapshot as any) || {};

    const items: OrderItemDto[] = order.items.map((i: any) => ({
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

    const timeline: OrderTimelineEventDto[] = order.statusEvents.map(
      (ev: any) => ({
        status: ev.toStatus.toLowerCase(),
        occurredAt: ev.occurredAt.toISOString(),
        reasonCode: ev.reasonCode || undefined,
      }),
    );

    return {
      id: order.id,
      publicOrderNo: order.publicOrderNo,
      customerId: order.customerId,
      outletId: order.outletId,
      outletName: vendorSnapshot.name || order.outlet?.name || '',
      outletPickupAddress:
        vendorSnapshot.pickup_address || order.outlet?.pickupAddress || '',
      status: (order.status.toLowerCase() as OrderStatus),
      paymentStatus: (order.paymentStatus.toLowerCase() as PaymentStatus),
      foodSubtotalPaise: Number(order.foodSubtotalPaise),
      packagingPaise: Number(order.packagingPaise),
      deliveryFeePaise: Number(order.deliveryFeePaise),
      platformFeePaise: Number(order.platformFeePaise),
      discountPaise: Number(order.discountPaise),
      taxTotalPaise: Number(order.taxTotalPaise),
      totalPaise: Number(order.totalPaise),
      formattedTotal: formatPaiseToInr(order.totalPaise),
      placedAt: order.placedAt.toISOString(),
      items,
      addressSnapshot,
      taxLines: pricingSnapshot.tax_lines || [],
      timeline,
    };
  }
}
