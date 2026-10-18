import {
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  let service: OrdersService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      order: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
      },
    };

    service = new OrdersService(mockPrisma);
  });

  describe('getOrders', () => {
    it('retrieves customer orders filtering strictly by customerId and CAPTURED payment status', async () => {
      mockPrisma.order.findMany.mockResolvedValue([
        {
          id: 'order-1',
          publicOrderNo: 'LB-ORDER-1',
          customerId: 'user-1',
          outletId: 'outlet-1',
          status: 'PLACED',
          paymentStatus: 'CAPTURED',
          foodSubtotalPaise: BigInt(15000),
          packagingPaise: BigInt(1000),
          deliveryFeePaise: BigInt(2000),
          platformFeePaise: BigInt(300),
          discountPaise: BigInt(0),
          taxTotalPaise: BigInt(854),
          totalPaise: BigInt(19154),
          placedAt: new Date(),
          items: [],
          statusEvents: [],
          addressSnapshot: {},
          vendorSnapshot: { name: 'SLV Corner' },
          pricingSnapshot: {},
        },
      ]);
      mockPrisma.order.count.mockResolvedValue(1);

      const result = await service.getOrders('user-1');

      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            customerId: 'user-1',
            paymentStatus: 'CAPTURED', // Strictly excludes pending checkout reservations
          }),
        }),
      );

      expect(result.orders).toHaveLength(1);
      expect(result.orders[0].publicOrderNo).toBe('LB-ORDER-1');
      expect(result.orders[0].status).toBe('placed');
    });
  });

  describe('getOrderDetails', () => {
    it('throws NotFoundException if order does not exist', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(null);

      await expect(
        service.getOrderDetails('user-1', 'non-existent'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException if order belongs to a different customer', async () => {
      mockPrisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        customerId: 'other-user',
      });

      await expect(
        service.getOrderDetails('user-1', 'order-1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns immutable historical order snapshot without recalculating with current menu prices', async () => {
      const historicalPlacedAt = new Date('2026-10-10T10:00:00Z');

      mockPrisma.order.findUnique.mockResolvedValue({
        id: 'order-1',
        publicOrderNo: 'LB-HISTORICAL-1',
        customerId: 'user-1',
        outletId: 'outlet-1',
        status: 'PLACED',
        paymentStatus: 'CAPTURED',
        foodSubtotalPaise: BigInt(10000),
        packagingPaise: BigInt(1000),
        deliveryFeePaise: BigInt(1500),
        platformFeePaise: BigInt(300),
        discountPaise: BigInt(0),
        taxTotalPaise: BigInt(579),
        totalPaise: BigInt(13379),
        placedAt: historicalPlacedAt,
        items: [
          {
            id: 'order-item-1',
            menuItemId: 'dish-1',
            itemNameSnapshot: 'Idli Vada Combo',
            quantity: 2,
            unitPricePaise: BigInt(5000),
            lineTotalPaise: BigInt(10000),
            optionsSnapshot: [],
          },
        ],
        statusEvents: [
          {
            toStatus: 'PLACED',
            occurredAt: historicalPlacedAt,
            reasonCode: 'PAYMENT_VERIFIED_CAPTURED',
          },
        ],
        addressSnapshot: { line1: 'Indiranagar 100ft Rd', city: 'Bengaluru' },
        vendorSnapshot: { name: 'Brahmins Coffee Bar' },
        pricingSnapshot: {},
        paymentAttempts: [],
      });

      const order = await service.getOrderDetails('user-1', 'order-1');

      expect(order.id).toBe('order-1');
      expect(order.publicOrderNo).toBe('LB-HISTORICAL-1');
      expect(order.items[0].name).toBe('Idli Vada Combo');
      expect(order.items[0].unitPricePaise).toBe(5000);
      expect(order.totalPaise).toBe(13379);
      expect(order.formattedTotal).toBe('₹133.79');
    });
  });
});
