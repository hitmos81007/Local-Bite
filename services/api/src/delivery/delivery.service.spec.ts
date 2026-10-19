import { Test, TestingModule } from '@nestjs/testing';
import { DeliveryService } from './delivery.service';
import { PrismaService } from '../database/prisma.service';
import { LedgerService } from '../database/ledger.service';
import { RealtimeService } from '../realtime/realtime.service';
import { RoutingService } from './routing/routing.service';
import { BadRequestException, ForbiddenException, ConflictException } from '@nestjs/common';

describe('DeliveryService', () => {
  let service: DeliveryService;
  let prisma: any;
  let ledgerService: any;
  let realtimeService: any;
  let routingService: any;

  const mockRider = {
    id: 'rider-uuid-1',
    userId: 'user-uuid-1',
    onboardingStatus: 'APPROVED',
    vehicleType: 'MOTORCYCLE',
    available: true,
    currentLatitude: 12.9352,
    currentLongitude: 77.6245,
    lastLocationAt: new Date(),
    serviceZoneId: 'zone-koramangala',
    deliveryTasks: [],
    user: {
      id: 'user-uuid-1',
      displayName: 'Raju Rider',
      phoneE164: '+919876543210',
    },
  };

  const mockOutlet = {
    id: 'outlet-uuid-1',
    name: 'Sharma Chaat Bhandar',
    pickupAddress: '80 Feet Road, 6th Block, Koramangala',
    latitude: 12.9345,
    longitude: 77.6231,
    contactPhone: '+919811122233',
  };

  const mockOrder = {
    id: 'order-uuid-1',
    publicOrderNo: 'LB-20261018-0001',
    customerId: 'cust-uuid-1',
    outletId: mockOutlet.id,
    status: 'READY_FOR_PICKUP',
    totalPaise: 35000n,
    addressSnapshot: {
      recipientName: 'Anita Kumar',
      contactPhone: '+919844455566',
      addressLine1: 'Flat 402, Green Acres, Koramangala 4th Block',
      locality: 'Koramangala',
      coordinates: { latitude: 12.936, longitude: 77.628 },
    },
    outlet: mockOutlet,
    items: [
      { itemNameSnapshot: 'Pani Puri (6 pcs)', quantity: 2 },
      { itemNameSnapshot: 'Dahi Bhalla', quantity: 1 },
    ],
    deliveryTask: null,
  };

  beforeEach(async () => {
    prisma = {
      rider: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      order: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      deliveryTask: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      deliveryOffer: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      deliveryLocationLog: {
        create: jest.fn(),
      },
      deliveryIssueReport: {
        create: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      orderStatusEvent: {
        create: jest.fn(),
      },
      outboxEvent: {
        create: jest.fn(),
      },
      auditLog: {
        create: jest.fn(),
      },
      ledgerAccount: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      runInTransaction: jest.fn((callback) => callback(prisma)),
    };

    ledgerService = {
      postJournalTransaction: jest
        .fn()
        .mockResolvedValue({ id: 'journal-1', postingStatus: 'POSTED' }),
    };

    realtimeService = {
      emitOrderEvent: jest.fn(),
      getOrderEventStream: jest.fn(),
    };

    routingService = {
      calculateRoute: jest.fn().mockResolvedValue({
        distanceMeters: 2500,
        durationSeconds: 500,
        provider: 'geospatial_fallback',
        isRouteAware: false,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeliveryService,
        { provide: PrismaService, useValue: prisma },
        { provide: LedgerService, useValue: ledgerService },
        { provide: RealtimeService, useValue: realtimeService },
        { provide: RoutingService, useValue: routingService },
      ],
    }).compile();

    service = module.get<DeliveryService>(DeliveryService);
  });

  describe('1. Rider Availability & Telemetry', () => {
    it('allows approved rider to toggle duty status online', async () => {
      prisma.rider.findUnique.mockResolvedValue(mockRider);
      prisma.rider.update.mockResolvedValue({ ...mockRider, available: true });

      const res = await service.setRiderAvailability(mockRider.userId, {
        isAvailable: true,
        serviceZoneId: 'zone-koramangala',
        latitude: 12.9352,
        longitude: 77.6245,
      });

      expect(res.available).toBe(true);
      expect(prisma.rider.update).toHaveBeenCalled();
    });

    it('rejects availability toggle for pending or unapproved riders', async () => {
      prisma.rider.findUnique.mockResolvedValue({
        ...mockRider,
        onboardingStatus: 'PENDING',
      });

      await expect(
        service.setRiderAvailability(mockRider.userId, { isAvailable: true }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('prevents rider from going offline while holding an active assignment', async () => {
      prisma.rider.findUnique.mockResolvedValue({
        ...mockRider,
        deliveryTasks: [{ id: 'task-1', status: 'PICKED_UP' }],
      });

      await expect(
        service.setRiderAvailability(mockRider.userId, { isAvailable: false }),
      ).rejects.toThrow(BadRequestException);
    });

    it('ingests real GPS observations and logs active delivery trace', async () => {
      prisma.rider.findUnique.mockResolvedValue({
        ...mockRider,
        deliveryTasks: [
          {
            id: 'task-1',
            orderId: 'order-1',
            status: 'PICKED_UP',
            order: { outletId: 'outlet-1', publicOrderNo: 'LB-001', status: 'EN_ROUTE' },
          },
        ],
      });
      prisma.rider.update.mockResolvedValue(mockRider);
      prisma.deliveryLocationLog.create.mockResolvedValue({});

      const res = await service.updateRiderLocation(mockRider.userId, {
        latitude: 12.9355,
        longitude: 77.6248,
        accuracy: 10.5,
        heading: 90,
        speed: 5.2,
      });

      expect(res.success).toBe(true);
      expect(prisma.deliveryLocationLog.create).toHaveBeenCalled();
      expect(realtimeService.emitOrderEvent).toHaveBeenCalled();
    });
  });

  describe('2. Dispatch Matching & Offers', () => {
    it('evaluates dispatch for ready order, calculates integer paise compensation, and offers to best nearby rider', async () => {
      prisma.order.findUnique.mockResolvedValue(mockOrder);
      prisma.deliveryTask.create.mockResolvedValue({
        id: 'task-uuid-1',
        orderId: mockOrder.id,
        status: 'SEARCHING',
        expectedRiderPayPaise: 5500n, // Base 3000 + 2.5km * 1000 = 5500 paise
        distanceMeters: 2500,
        pickupCode: '1234',
        dropoffCode: '5678',
      });
      prisma.rider.findMany.mockResolvedValue([mockRider]);
      prisma.deliveryOffer.create.mockResolvedValue({
        id: 'offer-uuid-1',
        taskId: 'task-uuid-1',
        riderId: mockRider.id,
        expectedPayPaise: 5500n,
        expiresAt: new Date(Date.now() + 45000),
        status: 'offered',
      });
      prisma.deliveryTask.update.mockResolvedValue({});
      prisma.outboxEvent.create.mockResolvedValue({});

      const offer = await service.evaluateDispatchForOrder(mockOrder.id);

      expect(offer).not.toBeNull();
      expect(offer?.expectedPayPaise).toBe(5500);
      expect(offer?.formattedExpectedPay).toBe('₹55');
      expect(prisma.outboxEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            eventType: 'delivery.offer_created.v1',
          }),
        }),
      );
    });

    it('returns null when no approved online riders with fresh location are found', async () => {
      prisma.order.findUnique.mockResolvedValue(mockOrder);
      prisma.deliveryTask.create.mockResolvedValue({
        id: 'task-uuid-1',
        orderId: mockOrder.id,
        status: 'SEARCHING',
        expectedRiderPayPaise: 5500n,
      });
      prisma.rider.findMany.mockResolvedValue([]); // No candidates

      const offer = await service.evaluateDispatchForOrder(mockOrder.id);
      expect(offer).toBeNull();
    });
  });

  describe('3. Concurrency-Safe Atomic Acceptance', () => {
    const mockOffer = {
      id: 'offer-1',
      taskId: 'task-1',
      riderId: mockRider.id,
      expectedPayPaise: 5500n,
      expiresAt: new Date(Date.now() + 30000),
      status: 'offered',
      task: {
        id: 'task-1',
        orderId: mockOrder.id,
        status: 'OFFERED',
        expectedRiderPayPaise: 5500n,
        pickupCode: '1234',
        order: mockOrder,
      },
    };

    it('atomically assigns delivery to rider and expires competing offers', async () => {
      prisma.rider.findUnique.mockResolvedValue(mockRider);
      prisma.deliveryOffer.findUnique.mockResolvedValue(mockOffer);
      prisma.deliveryTask.update.mockResolvedValue({
        ...mockOffer.task,
        riderId: mockRider.id,
        status: 'ACCEPTED',
        assignedAt: new Date(),
        acceptedAt: new Date(),
      });
      prisma.deliveryOffer.update.mockResolvedValue({});
      prisma.deliveryOffer.updateMany.mockResolvedValue({ count: 1 });
      prisma.outboxEvent.create.mockResolvedValue({});

      const task = await service.acceptOffer(mockRider.userId, mockOffer.id);

      expect(task.status).toBe('ACCEPTED');
      expect(prisma.deliveryOffer.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ taskId: mockOffer.taskId, status: 'offered' }),
          data: { status: 'expired' },
        }),
      );
      expect(prisma.outboxEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ eventType: 'delivery.assigned.v1' }),
        }),
      );
    });

    it('rejects acceptance if rider already holds an active delivery task', async () => {
      prisma.rider.findUnique.mockResolvedValue({
        ...mockRider,
        deliveryTasks: [{ id: 'task-existing', status: 'PICKED_UP' }],
      });

      await expect(service.acceptOffer(mockRider.userId, 'offer-1')).rejects.toThrow(
        ConflictException,
      );
    });

    it('rejects acceptance if offer has expired', async () => {
      prisma.rider.findUnique.mockResolvedValue(mockRider);
      prisma.deliveryOffer.findUnique.mockResolvedValue({
        ...mockOffer,
        expiresAt: new Date(Date.now() - 5000), // expired 5s ago
      });

      await expect(service.acceptOffer(mockRider.userId, 'offer-1')).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('4. Verified Pickup & Order Flow', () => {
    const assignedTask = {
      id: 'task-1',
      orderId: mockOrder.id,
      riderId: mockRider.id,
      status: 'ACCEPTED',
      pickupCode: '4821',
      verificationAttempts: 0,
      order: mockOrder,
    };

    it('rider arrives at pickup outlet stall', async () => {
      prisma.rider.findUnique.mockResolvedValue(mockRider);
      prisma.deliveryTask.findUnique.mockResolvedValue(assignedTask);
      prisma.deliveryTask.update.mockResolvedValue({
        ...assignedTask,
        status: 'ARRIVED_PICKUP',
        arrivedPickupAt: new Date(),
      });

      const res = await service.arriveAtPickup(mockRider.userId, assignedTask.id);
      expect(res.status).toBe('ARRIVED_PICKUP');
      expect(prisma.outboxEvent.create).toHaveBeenCalled();
    });

    it('rejects invalid pickup code and increments attempts', async () => {
      prisma.rider.findUnique.mockResolvedValue(mockRider);
      prisma.deliveryTask.findUnique.mockResolvedValue({
        ...assignedTask,
        status: 'ARRIVED_PICKUP',
      });
      prisma.deliveryTask.update.mockResolvedValue({});

      await expect(service.verifyPickup(mockRider.userId, assignedTask.id, '9999')).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.deliveryTask.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { verificationAttempts: { increment: 1 } },
        }),
      );
    });

    it('transitions task to PICKED_UP and order to EN_ROUTE upon valid 4-digit code', async () => {
      prisma.rider.findUnique.mockResolvedValue(mockRider);
      prisma.deliveryTask.findUnique.mockResolvedValue({
        ...assignedTask,
        status: 'ARRIVED_PICKUP',
      });
      prisma.deliveryTask.update.mockResolvedValue({
        ...assignedTask,
        status: 'PICKED_UP',
        pickedUpAt: new Date(),
      });
      prisma.order.update.mockResolvedValue({});
      prisma.orderStatusEvent.create.mockResolvedValue({});
      prisma.outboxEvent.create.mockResolvedValue({});

      const res = await service.verifyPickup(mockRider.userId, assignedTask.id, '4821');

      expect(res.status).toBe('PICKED_UP');
      expect(prisma.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'EN_ROUTE' }),
        }),
      );
    });
  });

  describe('5. Verified Dropoff Delivery & Financial Earning Accrual', () => {
    const pickedUpTask = {
      id: 'task-1',
      orderId: mockOrder.id,
      riderId: mockRider.id,
      status: 'ARRIVED_DROPOFF',
      dropoffCode: '7193',
      expectedRiderPayPaise: 5500n,
      verificationAttempts: 0,
      order: mockOrder,
    };

    it('verifies customer OTP, completes delivery, and posts double-entry financial journal', async () => {
      prisma.rider.findUnique.mockResolvedValue(mockRider);
      prisma.deliveryTask.findUnique.mockResolvedValue(pickedUpTask);
      prisma.deliveryTask.update.mockResolvedValue({
        ...pickedUpTask,
        status: 'COMPLETED',
        deliveredAt: new Date(),
        finalRiderPayPaise: 5500n,
      });
      prisma.order.update.mockResolvedValue({});
      prisma.orderStatusEvent.create.mockResolvedValue({});
      prisma.ledgerAccount.findFirst
        .mockResolvedValueOnce({ id: 'rider-acc-1' })
        .mockResolvedValueOnce({ id: 'platform-exp-1' });
      prisma.outboxEvent.create.mockResolvedValue({});

      const res = await service.verifyDelivery(mockRider.userId, pickedUpTask.id, '7193');

      expect(res.status).toBe('COMPLETED');
      expect(prisma.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'DELIVERED' }),
        }),
      );
      expect(ledgerService.postJournalTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          journalType: 'RIDER_EARNING_ACCRUAL',
          entries: expect.arrayContaining([
            expect.objectContaining({ direction: 'debit', amountPaise: 5500n }),
            expect.objectContaining({ direction: 'credit', amountPaise: 5500n }),
          ]),
        }),
      );
    });

    it('rejects incorrect customer delivery OTP', async () => {
      prisma.rider.findUnique.mockResolvedValue(mockRider);
      prisma.deliveryTask.findUnique.mockResolvedValue(pickedUpTask);
      prisma.deliveryTask.update.mockResolvedValue({});

      await expect(
        service.verifyDelivery(mockRider.userId, pickedUpTask.id, '0000'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('6. Customer Live Tracking & Privacy', () => {
    it('returns role-scoped tracking with masked phone and stale location detection', async () => {
      const activeTask = {
        id: 'task-1',
        status: 'PICKED_UP',
        dropoffCode: '7193',
        distanceMeters: 2500,
        estimatedDurationSecs: 500,
        rider: {
          id: mockRider.id,
          vehicleType: 'MOTORCYCLE',
          currentLatitude: 12.9352,
          currentLongitude: 77.6245,
          lastLocationAt: new Date(Date.now() - 3 * 60 * 1000), // 3 minutes old (stale)
          user: { displayName: 'Raju Rider', phoneE164: '+919876543210' },
        },
      };

      prisma.order.findUnique.mockResolvedValue({
        ...mockOrder,
        deliveryTask: activeTask,
      });

      const tracking = await service.getCustomerTracking(mockOrder.id, mockOrder.customerId);

      expect(tracking.customerDeliveryOtp).toBe('7193');
      expect(tracking.rider?.displayName).toBe('Raju Rider');
      expect(tracking.rider?.maskedPhone).toBe('+91987*** **210'); // Privacy masked
      expect(tracking.rider?.isLocationStale).toBe(true); // Flagged stale (> 2 mins)
      expect(tracking.milestone).toBe('Out for Delivery');
    });

    it('blocks unauthorized customers from viewing another user order tracking', async () => {
      prisma.order.findUnique.mockResolvedValue(mockOrder);

      await expect(
        service.getCustomerTracking(mockOrder.id, 'unauthorized-customer-id'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('7. Admin Operations & Reassignment', () => {
    it('provides operational overview of dispatch queues, fleet, and exceptions', async () => {
      prisma.deliveryTask.findMany
        .mockResolvedValueOnce([]) // unassigned
        .mockResolvedValueOnce([]); // active
      prisma.rider.findMany.mockResolvedValue([mockRider]);
      prisma.deliveryIssueReport.count.mockResolvedValue(1);

      const overview = await service.getAdminDispatchOverview();

      expect(overview.onlineRidersCount).toBe(1);
      expect(overview.recentExceptionsCount).toBe(1);
    });

    it('allows admin to safely reassign delivery to another approved idle rider', async () => {
      const activeTask = {
        id: 'task-1',
        riderId: mockRider.id,
        status: 'ACCEPTED',
      };
      const newRider = {
        id: 'rider-uuid-2',
        onboardingStatus: 'APPROVED',
        deliveryTasks: [],
      };

      prisma.deliveryTask.findUnique.mockResolvedValue(activeTask);
      prisma.rider.findUnique.mockResolvedValue(newRider);
      prisma.deliveryTask.update.mockResolvedValue({ ...activeTask, riderId: newRider.id });
      prisma.auditLog.create.mockResolvedValue({});

      const res = await service.adminReassignDelivery(
        activeTask.id,
        { newRiderId: newRider.id, reason: 'Partner vehicle breakdown' },
        'admin-user-1',
      );

      expect(res.success).toBe(true);
      expect(res.newRiderId).toBe(newRider.id);
      expect(prisma.auditLog.create).toHaveBeenCalled();
    });
  });
});
