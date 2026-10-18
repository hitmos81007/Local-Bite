import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { VendorOrdersService } from './vendor-orders.service';
import { PrismaService } from '../database/prisma.service';
import { LedgerService } from '../database/ledger.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  AuthenticatedUser,
  OrderStatus,
  RejectReasonCode,
  RoleType,
  UserStatus,
  VendorMemberRole,
} from '@localbite/shared-types';

describe('VendorOrdersService', () => {
  let service: VendorOrdersService;
  let prisma: any;
  let ledgerService: any;
  let realtimeService: any;

  const mockVendorOwner: AuthenticatedUser = {
    id: 'user-vendor-1',
    authProviderUid: 'firebase-uid-vendor-1',
    phoneE164: '+919876543210',
    email: 'vendor@localbite.test',
    displayName: 'Stall Master Ramesh',
    status: UserStatus.ACTIVE,
    locale: 'en-IN',
    roles: [
      {
        id: 'grant-1',
        role: RoleType.VENDOR_OWNER,
        resourceType: 'vendor',
        resourceId: 'vendor-1',
        active: true,
      },
    ],
    vendorMemberships: [
      {
        id: 'mem-1',
        vendorId: 'vendor-1',
        vendorName: 'Ramesh Street Chaat',
        role: VendorMemberRole.OWNER,
        active: true,
      },
    ],
  };

  const mockOtherVendor: AuthenticatedUser = {
    id: 'user-vendor-2',
    authProviderUid: 'firebase-uid-vendor-2',
    phoneE164: '+919123456789',
    email: 'other@localbite.test',
    displayName: 'Suresh Dosa Stall',
    status: UserStatus.ACTIVE,
    locale: 'en-IN',
    roles: [
      {
        id: 'grant-2',
        role: RoleType.VENDOR_OWNER,
        resourceType: 'vendor',
        resourceId: 'vendor-2',
        active: true,
      },
    ],
    vendorMemberships: [
      {
        id: 'mem-2',
        vendorId: 'vendor-2',
        vendorName: 'Suresh Dosa Stall',
        role: VendorMemberRole.OWNER,
        active: true,
      },
    ],
  };

  const mockOutlet = {
    id: 'outlet-1',
    vendorId: 'vendor-1',
    name: 'Ramesh Chaat - Indiranagar',
    isPaused: false,
    capacity: 10,
    prepMinutes: 15,
    vendor: {
      id: 'vendor-1',
      status: 'APPROVED',
    },
  };

  const mockPlacedOrder = {
    id: 'order-1',
    publicOrderNo: 'LB-1001',
    customerId: 'cust-1',
    outletId: 'outlet-1',
    quoteId: 'quote-1',
    status: 'PLACED',
    paymentStatus: 'CAPTURED',
    fulfillmentStatus: 'PENDING',
    foodSubtotalPaise: 15000n,
    packagingPaise: 1000n,
    deliveryFeePaise: 3500n,
    platformFeePaise: 300n,
    discountPaise: 0n,
    taxTotalPaise: 800n,
    totalPaise: 20600n,
    commissionBps: 1000,
    version: 1,
    placedAt: new Date('2026-10-12T10:00:00Z'),
    acceptedAt: null,
    readyAt: null,
    cancelledAt: null,
    rejectionReason: null,
    addressSnapshot: {
      recipientName: 'Rahul Verma',
      phoneE164: '+919876543210',
      line1: '12, 100ft Road',
      locality: 'Indiranagar',
      city: 'Bengaluru',
      serviceNote: 'Extra spicy please',
    },
    outlet: mockOutlet,
    customer: {
      id: 'cust-1',
      displayName: 'Rahul Verma',
      phoneE164: '+919876543210',
    },
    items: [
      {
        id: 'item-1',
        menuItemId: 'dish-1',
        itemNameSnapshot: 'Pani Puri Platter',
        quantity: 2,
        unitPricePaise: 6000n,
        lineTotalPaise: 12000n,
        optionsSnapshot: [],
        note: 'Extra teekha pani',
      },
    ],
    statusEvents: [
      {
        id: 'event-1',
        orderId: 'order-1',
        fromStatus: 'PENDING_PAYMENT',
        toStatus: 'PLACED',
        actorId: 'cust-1',
        actorKind: 'CUSTOMER',
        reasonCode: 'PAYMENT_VERIFIED_CAPTURED',
        occurredAt: new Date('2026-10-12T10:00:00Z'),
      },
    ],
  };

  beforeEach(async () => {
    prisma = {
      outlet: {
        findUnique: jest.fn().mockResolvedValue(mockOutlet),
        findFirst: jest.fn().mockResolvedValue(mockOutlet),
        update: jest.fn().mockImplementation(({ data }) => ({
          ...mockOutlet,
          ...data,
        })),
      },
      order: {
        findUnique: jest.fn().mockResolvedValue(mockPlacedOrder),
        findMany: jest.fn().mockResolvedValue([mockPlacedOrder]),
        count: jest.fn().mockResolvedValue(1),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      orderStatusEvent: {
        create: jest.fn().mockResolvedValue({ id: 'evt-new' }),
      },
      outboxEvent: {
        create: jest.fn().mockResolvedValue({ id: 'outbox-1' }),
      },
      paymentAttempt: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'pay-att-1',
          orderId: 'order-1',
          status: 'CAPTURED',
          providerPaymentId: 'pay_rzp_123',
        }),
      },
      refund: {
        create: jest.fn().mockResolvedValue({ id: 'ref-1' }),
      },
      outletShiftException: {
        create: jest.fn().mockResolvedValue({ id: 'shift-exp-1' }),
      },
      runInTransaction: jest.fn().mockImplementation(async (callback) => {
        return callback(prisma);
      }),
    };

    ledgerService = {
      ensureAccount: jest.fn().mockResolvedValue('acc-id'),
      postJournalTransaction: jest.fn().mockResolvedValue({ id: 'journal-1' }),
    };

    realtimeService = {
      emitOrderEvent: jest.fn(),
      getOutletEventStream: jest.fn(),
      getOrderEventStream: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VendorOrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: LedgerService, useValue: ledgerService },
        { provide: RealtimeService, useValue: realtimeService },
      ],
    }).compile();

    service = module.get<VendorOrdersService>(VendorOrdersService);
  });

  describe('Order Intake & Security Scoping', () => {
    it('returns orders filtered by outlet and verified CAPTURED payment status', async () => {
      const result = await service.getOutletOrders(
        mockVendorOwner,
        'outlet-1',
        { page: 1, limit: 10, status: 'NEW' },
      );

      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            outletId: 'outlet-1',
            paymentStatus: 'CAPTURED',
            status: 'PLACED',
          }),
        }),
      );
      expect(result.orders).toHaveLength(1);
      expect(result.orders[0].publicOrderNo).toBe('LB-1001');
      expect(result.orders[0].customer.phoneMasked).toContain('***');
    });

    it('denies access if user belongs to a different vendor (Cross-Vendor Protection)', async () => {
      await expect(
        service.getOutletOrders(mockOtherVendor, 'outlet-1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException if outlet does not exist', async () => {
      prisma.outlet.findUnique.mockResolvedValue(null);
      await expect(
        service.getOutletOrders(mockVendorOwner, 'unknown-outlet'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Order Acceptance Workflow', () => {
    it('successfully accepts a PLACED order with preparation estimate and publishes events', async () => {
      const acceptedOrder = {
        ...mockPlacedOrder,
        status: 'ACCEPTED',
        acceptedAt: new Date('2026-10-12T10:02:00Z'),
        statusEvents: [
          ...mockPlacedOrder.statusEvents,
          {
            id: 'evt-2',
            orderId: 'order-1',
            fromStatus: 'PLACED',
            toStatus: 'ACCEPTED',
            actorId: mockVendorOwner.id,
            actorKind: 'VENDOR_STAFF',
            reasonCode: 'VENDOR_ACCEPTED',
            occurredAt: new Date('2026-10-12T10:02:00Z'),
            metadataJson: { prepTimeMinutes: 20 },
          },
        ],
      };

      prisma.order.findUnique
        .mockResolvedValueOnce(mockPlacedOrder) // First check
        .mockResolvedValueOnce(acceptedOrder); // Details reload

      const result = await service.acceptOrder(mockVendorOwner, 'order-1', {
        prepTimeMinutes: 20,
      });

      expect(prisma.order.updateMany).toHaveBeenCalledWith({
        where: { id: 'order-1', status: 'PLACED' },
        data: expect.objectContaining({
          status: 'ACCEPTED',
          version: { increment: 1 },
        }),
      });

      expect(prisma.orderStatusEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'order-1',
          fromStatus: 'PLACED',
          toStatus: 'ACCEPTED',
          reasonCode: 'VENDOR_ACCEPTED',
        }),
      });

      expect(prisma.outboxEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          aggregateType: 'ORDER',
          eventType: 'order.accepted.v1',
          payload: expect.objectContaining({
            orderId: 'order-1',
            prepTimeMinutes: 20,
          }),
        }),
      });

      expect(realtimeService.emitOrderEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'order.accepted.v1',
          orderId: 'order-1',
          status: OrderStatus.ACCEPTED,
        }),
      );

      expect(result.status).toBe(OrderStatus.ACCEPTED);
      expect(result.estimatedPrepMinutes).toBe(20);
    });

    it('handles duplicate acceptance idempotently without re-triggering transitions', async () => {
      const alreadyAccepted = { ...mockPlacedOrder, status: 'ACCEPTED' };
      prisma.order.findUnique.mockResolvedValue(alreadyAccepted);

      const result = await service.acceptOrder(mockVendorOwner, 'order-1', {
        prepTimeMinutes: 15,
      });

      expect(prisma.order.updateMany).not.toHaveBeenCalled();
      expect(result.status).toBe(OrderStatus.ACCEPTED);
    });

    it('rejects acceptance if order is not in PLACED state (e.g. CANCELLED)', async () => {
      const cancelledOrder = { ...mockPlacedOrder, status: 'CANCELLED' };
      prisma.order.findUnique.mockResolvedValue(cancelledOrder);

      await expect(
        service.acceptOrder(mockVendorOwner, 'order-1', { prepTimeMinutes: 15 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects acceptance if vendor organization is SUSPENDED', async () => {
      const suspendedVendorOrder = {
        ...mockPlacedOrder,
        outlet: {
          ...mockOutlet,
          vendor: { id: 'vendor-1', status: 'SUSPENDED' },
        },
      };
      prisma.order.findUnique.mockResolvedValue(suspendedVendorOrder);

      await expect(
        service.acceptOrder(mockVendorOwner, 'order-1', { prepTimeMinutes: 15 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws ConflictException if concurrent action altered the order (double-decision race)', async () => {
      prisma.order.findUnique.mockResolvedValue(mockPlacedOrder);
      prisma.order.updateMany.mockResolvedValue({ count: 0 }); // Compare-and-set failed

      await expect(
        service.acceptOrder(mockVendorOwner, 'order-1', { prepTimeMinutes: 15 }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('Order Rejection & Financial Exception Workflow', () => {
    it('rejects a PLACED order, records reason code, creates Refund record and books double-entry liability', async () => {
      const cancelledOrder = {
        ...mockPlacedOrder,
        status: 'CANCELLED',
        rejectionReason: 'item_unavailable: Fresh paneer out of stock',
        cancelledAt: new Date('2026-10-12T10:05:00Z'),
        statusEvents: [
          ...mockPlacedOrder.statusEvents,
          {
            id: 'evt-rej',
            orderId: 'order-1',
            fromStatus: 'PLACED',
            toStatus: 'CANCELLED',
            actorId: mockVendorOwner.id,
            actorKind: 'VENDOR_STAFF',
            reasonCode: 'item_unavailable',
            occurredAt: new Date('2026-10-12T10:05:00Z'),
          },
        ],
      };

      prisma.order.findUnique
        .mockResolvedValueOnce(mockPlacedOrder)
        .mockResolvedValueOnce(cancelledOrder);

      const result = await service.rejectOrder(mockVendorOwner, 'order-1', {
        reasonCode: RejectReasonCode.ITEM_UNAVAILABLE,
        reason: 'Fresh paneer out of stock',
      });

      // 1. Order status transition to CANCELLED
      expect(prisma.order.updateMany).toHaveBeenCalledWith({
        where: { id: 'order-1', status: 'PLACED' },
        data: expect.objectContaining({
          status: 'CANCELLED',
          rejectionReason: 'item_unavailable: Fresh paneer out of stock',
        }),
      });

      // 2. Financial Exception: Prisma Refund record created
      expect(prisma.refund.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'order-1',
          amountPaise: 20600n,
          reasonCode: RejectReasonCode.ITEM_UNAVAILABLE,
          status: 'REQUESTED',
          requestedBy: mockVendorOwner.id,
        }),
      });

      // 3. Double-entry financial journal reversal posted via LedgerService
      expect(ledgerService.postJournalTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          referenceType: 'order',
          referenceId: 'order-1',
          journalType: 'ORDER_REJECTION_REFUND_BOOKED',
          uniqueKey: 'ledger_refund_liability_order-1',
          entries: expect.arrayContaining([
            expect.objectContaining({
              direction: 'credit',
              amountPaise: 20600n, // Refund liability credited
            }),
          ]),
        }),
      );

      // 4. Real-time notification emitted
      expect(realtimeService.emitOrderEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'order.cancelled.v1',
          orderId: 'order-1',
          status: OrderStatus.CANCELLED,
          data: expect.objectContaining({
            reasonCode: RejectReasonCode.ITEM_UNAVAILABLE,
            refundRequired: true,
          }),
        }),
      );

      expect(result.status).toBe(OrderStatus.CANCELLED);
    });

    it('rejects an order idempotently without duplicate records', async () => {
      const alreadyCancelled = { ...mockPlacedOrder, status: 'CANCELLED' };
      prisma.order.findUnique.mockResolvedValue(alreadyCancelled);

      const result = await service.rejectOrder(mockVendorOwner, 'order-1', {
        reasonCode: RejectReasonCode.KITCHEN_OVERLOADED,
      });

      expect(prisma.order.updateMany).not.toHaveBeenCalled();
      expect(result.status).toBe(OrderStatus.CANCELLED);
    });

    it('disallows rejection once food has begun preparation (PREPARING state)', async () => {
      const preparingOrder = { ...mockPlacedOrder, status: 'PREPARING' };
      prisma.order.findUnique.mockResolvedValue(preparingOrder);

      await expect(
        service.rejectOrder(mockVendorOwner, 'order-1', {
          reasonCode: RejectReasonCode.OTHER,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Food Preparation Workflow (startPreparing)', () => {
    it('transitions ACCEPTED order to PREPARING and records timestamp', async () => {
      const acceptedOrder = { ...mockPlacedOrder, status: 'ACCEPTED' };
      const preparingOrder = {
        ...mockPlacedOrder,
        status: 'PREPARING',
        statusEvents: [
          ...mockPlacedOrder.statusEvents,
          {
            id: 'evt-prep',
            orderId: 'order-1',
            fromStatus: 'ACCEPTED',
            toStatus: 'PREPARING',
            actorId: mockVendorOwner.id,
            actorKind: 'VENDOR_STAFF',
            reasonCode: 'PREPARATION_STARTED',
            occurredAt: new Date(),
          },
        ],
      };

      prisma.order.findUnique
        .mockResolvedValueOnce(acceptedOrder)
        .mockResolvedValueOnce(preparingOrder);

      const result = await service.startPreparing(mockVendorOwner, 'order-1', {
        note: 'Cooking spicy tawa masala',
      });

      expect(prisma.order.updateMany).toHaveBeenCalledWith({
        where: { id: 'order-1', status: 'ACCEPTED' },
        data: expect.objectContaining({
          status: 'PREPARING',
          version: { increment: 1 },
        }),
      });

      expect(realtimeService.emitOrderEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'order.preparing.v1',
          orderId: 'order-1',
          status: OrderStatus.PREPARING,
        }),
      );

      expect(result.status).toBe(OrderStatus.PREPARING);
    });

    it('rejects startPreparing if order is not in ACCEPTED state', async () => {
      prisma.order.findUnique.mockResolvedValue(mockPlacedOrder); // PLACED not accepted

      await expect(
        service.startPreparing(mockVendorOwner, 'order-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Pickup-Ready Workflow (markReadyForPickup)', () => {
    it('transitions PREPARING order to READY_FOR_PICKUP and creates order.ready.v1 outbox event for Phase 08 dispatch', async () => {
      const preparingOrder = { ...mockPlacedOrder, status: 'PREPARING' };
      const readyOrder = {
        ...mockPlacedOrder,
        status: 'READY_FOR_PICKUP',
        readyAt: new Date('2026-10-12T10:20:00Z'),
        statusEvents: [
          ...mockPlacedOrder.statusEvents,
          {
            id: 'evt-rdy',
            orderId: 'order-1',
            fromStatus: 'PREPARING',
            toStatus: 'READY_FOR_PICKUP',
            actorId: mockVendorOwner.id,
            actorKind: 'VENDOR_STAFF',
            reasonCode: 'FOOD_READY',
            occurredAt: new Date('2026-10-12T10:20:00Z'),
          },
        ],
      };

      prisma.order.findUnique
        .mockResolvedValueOnce(preparingOrder)
        .mockResolvedValueOnce(readyOrder);

      const result = await service.markReadyForPickup(
        mockVendorOwner,
        'order-1',
        { note: 'Packed with biodegradable spoons' },
      );

      expect(prisma.order.updateMany).toHaveBeenCalledWith({
        where: { id: 'order-1', status: { in: ['PREPARING', 'ACCEPTED'] } },
        data: expect.objectContaining({
          status: 'READY_FOR_PICKUP',
          version: { increment: 1 },
        }),
      });

      // Durable outbox event for Phase 08 dispatch integration
      expect(prisma.outboxEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          aggregateType: 'ORDER',
          eventType: 'order.ready.v1',
          uniqueKey: 'outbox_order_ready_order-1',
          payload: expect.objectContaining({
            orderId: 'order-1',
            publicOrderNo: 'LB-1001',
          }),
        }),
      });

      expect(result.status).toBe(OrderStatus.READY_FOR_PICKUP);
    });

    it('rejects markReadyForPickup if order is in PLACED or CANCELLED state', async () => {
      const cancelledOrder = { ...mockPlacedOrder, status: 'CANCELLED' };
      prisma.order.findUnique.mockResolvedValue(cancelledOrder);

      await expect(
        service.markReadyForPickup(mockVendorOwner, 'order-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Operational Capacity & Pause Controls', () => {
    it('returns truthful outlet order summary metrics', async () => {
      prisma.order.count
        .mockResolvedValueOnce(3) // new
        .mockResolvedValueOnce(2) // accepted
        .mockResolvedValueOnce(4) // preparing
        .mockResolvedValueOnce(1) // ready
        .mockResolvedValueOnce(15) // completed today
        .mockResolvedValueOnce(1); // cancelled today

      const summary = await service.getOrderSummary(mockVendorOwner, 'outlet-1');

      expect(summary.outletId).toBe('outlet-1');
      expect(summary.newOrdersCount).toBe(3);
      expect(summary.acceptedCount).toBe(2);
      expect(summary.preparingCount).toBe(4);
      expect(summary.readyCount).toBe(1);
      expect(summary.completedTodayCount).toBe(15);
      expect(summary.isPaused).toBe(false);
    });

    it('toggles outlet order pause state and records shift exception', async () => {
      const res = await service.toggleAcceptingOrders(
        mockVendorOwner,
        'outlet-1',
        {
          isPaused: true,
          reason: 'Kitchen overloaded with dinner rush',
        },
      );

      expect(prisma.outlet.update).toHaveBeenCalledWith({
        where: { id: 'outlet-1' },
        data: { isPaused: true },
      });

      expect(prisma.outletShiftException.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          outletId: 'outlet-1',
          status: 'closed',
          reason: 'Kitchen overloaded with dinner rush',
        }),
      });

      expect(res.isPaused).toBe(true);
    });
  });

  describe('Operations Admin View & Exception Monitoring', () => {
    it('identifies orders with overdue acceptance and rejected orders requiring refund', async () => {
      prisma.order.findMany
        .mockResolvedValueOnce([mockPlacedOrder]) // Overdue acceptance
        .mockResolvedValueOnce([
          { ...mockPlacedOrder, status: 'CANCELLED', refunds: [{ id: 'ref-1' }] },
        ]) // Rejected prepaid awaiting refund
        .mockResolvedValueOnce([]); // Long preparing

      const exceptions = await service.adminGetExceptions();

      expect(exceptions.unacceptedOverdue).toHaveLength(1);
      expect(exceptions.rejectedPrepaid).toHaveLength(1);
      expect(exceptions.totalExceptions).toBe(2);
    });
  });
});
