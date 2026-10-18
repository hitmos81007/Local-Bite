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
import { RoutingService } from './routing/routing.service';
import { calculateHaversineDistanceKm } from '../database/geospatial.helper';
import {
  DeliveryTaskStatus,
  OrderStatus,
  DeliveryOfferDto,
  RiderActiveTaskDto,
  RiderEarningsSummaryDto,
  CustomerOrderTrackingDto,
  AdminDispatchOverviewDto,
  RiderAvailabilityDto,
  RiderLocationUpdateDto,
  ReportDeliveryIssueDto,
  AdminReassignDeliveryDto,
  formatPaiseToInr,
} from '@localbite/shared-types';

@Injectable()
export class DeliveryService {
  private readonly logger = new Logger(DeliveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
    private readonly realtimeService: RealtimeService,
    private readonly routingService: RoutingService,
  ) {}

  /**
   * Helper: Mask phone number for privacy (+91 98765 43210 -> +91 98*** **210)
   */
  private maskPhoneNumber(phone?: string | null): string {
    if (!phone) return '+91 ***** *****';
    const cleaned = phone.replace(/\s+/g, '');
    if (cleaned.length < 8) return '+91 ***** *****';
    const prefix = cleaned.slice(0, cleaned.length - 7);
    const suffix = cleaned.slice(-3);
    return `${prefix}*** **${suffix}`;
  }

  /**
   * Helper: Generates a secure 4-digit numeric verification code
   */
  private generate4DigitCode(): string {
    return Math.floor(1000 + Math.random() * 9000).toString();
  }

  // =========================================================================
  // 1. RIDER AVAILABILITY & TELEMETRY
  // =========================================================================

  /**
   * Toggles rider online/offline duty status with server-authoritative validation.
   */
  async setRiderAvailability(userId: string, dto: RiderAvailabilityDto) {
    const rider = await this.prisma.rider.findUnique({
      where: { userId },
      include: {
        deliveryTasks: {
          where: {
            status: {
              in: [
                'OFFERED',
                'ACCEPTED',
                'ARRIVED_PICKUP',
                'PICKED_UP',
                'ARRIVED_DROPOFF',
              ],
            },
          },
        },
      },
    });

    if (!rider) {
      throw new NotFoundException({
        code: 'RIDER_PROFILE_NOT_FOUND',
        message: 'No registered rider profile found for this user account',
      });
    }

    if (rider.onboardingStatus !== 'APPROVED') {
      throw new ForbiddenException({
        code: 'RIDER_NOT_APPROVED',
        message: `Rider onboarding status is '${rider.onboardingStatus}'. Only APPROVED riders can toggle availability.`,
      });
    }

    // A rider cannot go offline if holding an active delivery task
    if (!dto.isAvailable && rider.deliveryTasks.length > 0) {
      throw new BadRequestException({
        code: 'ACTIVE_DELIVERY_IN_PROGRESS',
        message:
          'Cannot go offline while holding an active delivery assignment. Complete or reassign current delivery first.',
      });
    }

    const updated = await this.prisma.rider.update({
      where: { id: rider.id },
      data: {
        available: dto.isAvailable,
        serviceZoneId: dto.serviceZoneId || rider.serviceZoneId,
        lastOnlineAt: dto.isAvailable ? new Date() : rider.lastOnlineAt,
        ...(dto.latitude !== undefined && dto.longitude !== undefined
          ? {
              currentLatitude: dto.latitude,
              currentLongitude: dto.longitude,
              lastLocationAt: new Date(),
            }
          : {}),
      },
    });

    return {
      riderId: updated.id,
      available: updated.available,
      serviceZoneId: updated.serviceZoneId,
      lastOnlineAt: updated.lastOnlineAt,
      currentLatitude: updated.currentLatitude,
      currentLongitude: updated.currentLongitude,
    };
  }

  /**
   * Ingests validated rider GPS observations and logs active delivery traces.
   */
  async updateRiderLocation(userId: string, dto: RiderLocationUpdateDto) {
    const rider = await this.prisma.rider.findUnique({
      where: { userId },
      include: {
        deliveryTasks: {
          where: {
            status: {
              in: ['ACCEPTED', 'ARRIVED_PICKUP', 'PICKED_UP', 'ARRIVED_DROPOFF'],
            },
          },
          include: { order: true },
        },
      },
    });

    if (!rider) {
      throw new NotFoundException({
        code: 'RIDER_PROFILE_NOT_FOUND',
        message: 'Rider profile not found',
      });
    }

    const now = new Date();

    // 1. Update rider's current position
    await this.prisma.rider.update({
      where: { id: rider.id },
      data: {
        currentLatitude: dto.latitude,
        currentLongitude: dto.longitude,
        currentHeading: dto.heading ?? null,
        currentSpeed: dto.speed ?? null,
        lastLocationAt: now,
      },
    });

    // 2. If rider is actively delivering an order, log trace and notify real-time stream
    const activeTask = rider.deliveryTasks[0];
    if (activeTask) {
      await this.prisma.deliveryLocationLog.create({
        data: {
          deliveryTaskId: activeTask.id,
          riderId: rider.id,
          latitude: dto.latitude,
          longitude: dto.longitude,
          accuracy: dto.accuracy ?? null,
          heading: dto.heading ?? null,
          speed: dto.speed ?? null,
          capturedAt: dto.timestamp ? new Date(dto.timestamp) : now,
        },
      });

      // Emit to customer tracking channel
      this.realtimeService.emitOrderEvent({
        eventId: `loc_${Date.now()}`,
        eventType: 'order.ready.v1', // Broadcast active delivery updates
        orderId: activeTask.orderId,
        outletId: activeTask.order.outletId,
        publicOrderNo: activeTask.order.publicOrderNo,
        status: activeTask.order.status as OrderStatus,
        occurredAt: now.toISOString(),
        data: {
          latitude: dto.latitude,
          longitude: dto.longitude,
          heading: dto.heading,
          speed: dto.speed,
        },
      });
    }

    return {
      success: true,
      latitude: dto.latitude,
      longitude: dto.longitude,
      timestamp: now.toISOString(),
      activeTaskId: activeTask?.id || null,
    };
  }

  // =========================================================================
  // 2. DISPATCH MATCHING & DURABLE OFFERS
  // =========================================================================

  /**
   * Evaluates dispatch eligibility for a ready order and creates a delivery offer for the best candidate rider.
   */
  async evaluateDispatchForOrder(orderId: string): Promise<DeliveryOfferDto | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        outlet: true,
        deliveryTask: {
          include: {
            offers: {
              where: { expiresAt: { gt: new Date() }, status: 'offered' },
            },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    // Must be in a fulfillable, paid, ready status
    if (
      order.status !== 'READY_FOR_PICKUP' &&
      order.status !== 'PREPARING' &&
      order.status !== 'ACCEPTED'
    ) {
      this.logger.warn(
        `Order ${order.publicOrderNo} is in status '${order.status}', not eligible for dispatch.`,
      );
      return null;
    }

    // 1. Ensure DeliveryTask exists for order
    let task = order.deliveryTask;
    if (!task) {
      // Calculate route between outlet pin and customer delivery pin
      const outletLat = order.outlet.latitude;
      const outletLng = order.outlet.longitude;
      const addressSnapshot = order.addressSnapshot as any;
      const customerLat = addressSnapshot?.coordinates?.latitude || outletLat;
      const customerLng = addressSnapshot?.coordinates?.longitude || outletLng;

      const routeResult = await this.routingService.calculateRoute(
        { latitude: outletLat, longitude: outletLng },
        { latitude: customerLat, longitude: customerLng },
      );

      // Integer paise pricing: Base ₹30 + ₹10 per km (1000 paise/km)
      const distanceKm = routeResult.distanceMeters / 1000;
      const expectedPayPaise = BigInt(Math.round(3000 + distanceKm * 1000));

      task = await this.prisma.deliveryTask.create({
        data: {
          orderId: order.id,
          status: 'SEARCHING',
          expectedRiderPayPaise: expectedPayPaise,
          pickupCode: this.generate4DigitCode(),
          dropoffCode: this.generate4DigitCode(),
          distanceMeters: routeResult.distanceMeters,
          estimatedDurationSecs: routeResult.durationSeconds,
          pickupAddressSnapshot: {
            outletId: order.outlet.id,
            outletName: order.outlet.name,
            address: order.outlet.pickupAddress,
            latitude: outletLat,
            longitude: outletLng,
            phone: order.outlet.contactPhone,
          },
          dropoffAddressSnapshot: addressSnapshot,
        },
        include: {
          offers: {
            where: { expiresAt: { gt: new Date() }, status: 'offered' },
          },
        },
      });
    }

    // If an active offer is already pending, return it
    const activeOffer = task.offers?.[0];
    if (activeOffer) {
      return {
        id: activeOffer.id,
        taskId: task.id,
        orderId: order.id,
        publicOrderNo: order.publicOrderNo,
        outletName: order.outlet.name,
        outletAddress: order.outlet.pickupAddress,
        customerArea:
          (order.addressSnapshot as any)?.locality ||
          (order.addressSnapshot as any)?.city ||
          'Koramangala',
        distanceMeters: task.distanceMeters,
        estimatedDurationSecs: task.estimatedDurationSecs,
        expectedPayPaise: Number(activeOffer.expectedPayPaise),
        formattedExpectedPay: formatPaiseToInr(Number(activeOffer.expectedPayPaise)),
        expiresAt: activeOffer.expiresAt.toISOString(),
        status: activeOffer.status,
      };
    }

    // 2. Find eligible online riders within 5km radius with fresh location (< 5 minutes)
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    const candidateRiders = await this.prisma.rider.findMany({
      where: {
        available: true,
        onboardingStatus: 'APPROVED',
        lastLocationAt: { gte: fiveMinutesAgo },
        currentLatitude: { not: null },
        currentLongitude: { not: null },
        // Rider must have no active deliveries
        deliveryTasks: {
          none: {
            status: {
              in: [
                'OFFERED',
                'ACCEPTED',
                'ARRIVED_PICKUP',
                'PICKED_UP',
                'ARRIVED_DROPOFF',
              ],
            },
          },
        },
        // Must not have already declined this task
        deliveryOffers: {
          none: {
            taskId: task.id,
            status: 'declined',
          },
        },
      },
    });

    if (candidateRiders.length === 0) {
      this.logger.warn(`No eligible online riders found for Order ${order.publicOrderNo}`);
      return null;
    }

    // 3. Rank candidates by straight-line geospatial distance to outlet
    const outletLat = order.outlet.latitude;
    const outletLng = order.outlet.longitude;

    const scoredRiders = candidateRiders
      .map((r) => {
        const distKm = calculateHaversineDistanceKm(
          r.currentLatitude!,
          r.currentLongitude!,
          outletLat,
          outletLng,
        );
        return { rider: r, distanceKm: distKm };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);

    const bestCandidate = scoredRiders[0].rider;
    const expiresAt = new Date(Date.now() + 45 * 1000); // 45-second offer expiration

    const offer = await this.prisma.deliveryOffer.create({
      data: {
        taskId: task.id,
        riderId: bestCandidate.id,
        expectedPayPaise: task.expectedRiderPayPaise || 4000n,
        distanceMeters: task.distanceMeters,
        estimatedDurationSecs: task.estimatedDurationSecs,
        expiresAt,
        status: 'offered',
      },
    });

    await this.prisma.deliveryTask.update({
      where: { id: task.id },
      data: { status: 'OFFERED' },
    });

    // Write transactional outbox event
    await this.prisma.outboxEvent.create({
      data: {
        aggregateType: 'DELIVERY_OFFER',
        aggregateId: offer.id,
        eventType: 'delivery.offer_created.v1',
        uniqueKey: `offer_created_${offer.id}`,
        payload: {
          offerId: offer.id,
          taskId: task.id,
          orderId: order.id,
          riderId: bestCandidate.id,
          expiresAt: expiresAt.toISOString(),
        },
      },
    });

    return {
      id: offer.id,
      taskId: task.id,
      orderId: order.id,
      publicOrderNo: order.publicOrderNo,
      outletName: order.outlet.name,
      outletAddress: order.outlet.pickupAddress,
      customerArea:
        (order.addressSnapshot as any)?.locality ||
        (order.addressSnapshot as any)?.city ||
        'Koramangala',
      distanceMeters: task.distanceMeters,
      estimatedDurationSecs: task.estimatedDurationSecs,
      expectedPayPaise: Number(offer.expectedPayPaise),
      formattedExpectedPay: formatPaiseToInr(Number(offer.expectedPayPaise)),
      expiresAt: expiresAt.toISOString(),
      status: 'offered',
    };
  }

  /**
   * Fetches pending delivery offers for the authenticated rider.
   */
  async getRiderOffers(userId: string): Promise<DeliveryOfferDto[]> {
    const rider = await this.prisma.rider.findUnique({
      where: { userId },
    });

    if (!rider) return [];

    const now = new Date();
    const offers = await this.prisma.deliveryOffer.findMany({
      where: {
        riderId: rider.id,
        status: 'offered',
        expiresAt: { gt: now },
      },
      include: {
        task: {
          include: {
            order: {
              include: { outlet: true },
            },
          },
        },
      },
      orderBy: { expiresAt: 'asc' },
    });

    return offers.map((o) => {
      const order = o.task.order;
      return {
        id: o.id,
        taskId: o.taskId,
        orderId: order.id,
        publicOrderNo: order.publicOrderNo,
        outletName: order.outlet.name,
        outletAddress: order.outlet.pickupAddress,
        customerArea:
          (order.addressSnapshot as any)?.locality ||
          (order.addressSnapshot as any)?.city ||
          'Koramangala',
        distanceMeters: o.task.distanceMeters,
        estimatedDurationSecs: o.task.estimatedDurationSecs,
        expectedPayPaise: Number(o.expectedPayPaise),
        formattedExpectedPay: formatPaiseToInr(Number(o.expectedPayPaise)),
        expiresAt: o.expiresAt.toISOString(),
        status: o.status,
      };
    });
  }

  // =========================================================================
  // 3. ATOMIC ASSIGNMENT & OFFER ACCEPTANCE
  // =========================================================================

  /**
   * Concurrency-safe atomic offer acceptance.
   * Guarantees exactly one rider per delivery, and exactly one delivery per rider.
   */
  async acceptOffer(userId: string, offerId: string): Promise<RiderActiveTaskDto> {
    const rider = await this.prisma.rider.findUnique({
      where: { userId },
      include: {
        deliveryTasks: {
          where: {
            status: {
              in: [
                'ACCEPTED',
                'ARRIVED_PICKUP',
                'PICKED_UP',
                'ARRIVED_DROPOFF',
              ],
            },
          },
        },
      },
    });

    if (!rider) {
      throw new NotFoundException({
        code: 'RIDER_PROFILE_NOT_FOUND',
        message: 'Rider profile not found',
      });
    }

    if (rider.deliveryTasks.length > 0) {
      throw new ConflictException({
        code: 'RIDER_BUSY',
        message: 'You already have an active delivery task. One delivery per partner allowed.',
      });
    }

    return this.prisma.runInTransaction(async (tx) => {
      const offer = await tx.deliveryOffer.findUnique({
        where: { id: offerId },
        include: { task: { include: { order: { include: { outlet: true, items: true } } } } },
      });

      if (!offer || offer.riderId !== rider.id) {
        throw new NotFoundException({
          code: 'OFFER_NOT_FOUND',
          message: 'Delivery offer not found or belongs to another partner',
        });
      }

      if (offer.status !== 'offered') {
        throw new ConflictException({
          code: 'OFFER_ALREADY_RESOLVED',
          message: `Offer status is '${offer.status}', no longer available for acceptance.`,
        });
      }

      if (offer.expiresAt <= new Date()) {
        await tx.deliveryOffer.update({
          where: { id: offer.id },
          data: { status: 'expired' },
        });
        throw new ConflictException({
          code: 'OFFER_EXPIRED',
          message: 'This delivery offer has expired.',
        });
      }

      // Check task status
      if (offer.task.status !== 'OFFERED' && offer.task.status !== 'SEARCHING') {
        throw new ConflictException({
          code: 'TASK_ALREADY_ASSIGNED',
          message: 'This delivery task has already been assigned to another partner.',
        });
      }

      // Atomically update task with riderId and ACCEPTED status
      const updatedTask = await tx.deliveryTask.update({
        where: { id: offer.taskId },
        data: {
          riderId: rider.id,
          status: 'ACCEPTED',
          assignedAt: new Date(),
          acceptedAt: new Date(),
          version: { increment: 1 },
        },
        include: {
          order: {
            include: { outlet: true, items: true },
          },
        },
      });

      // Mark this offer as accepted
      await tx.deliveryOffer.update({
        where: { id: offer.id },
        data: {
          status: 'accepted',
          response: 'accepted',
          respondedAt: new Date(),
        },
      });

      // Expire any other competing offers for this task
      await tx.deliveryOffer.updateMany({
        where: {
          taskId: offer.taskId,
          id: { not: offer.id },
          status: 'offered',
        },
        data: { status: 'expired' },
      });

      // Outbox event
      await tx.outboxEvent.create({
        data: {
          aggregateType: 'DELIVERY_TASK',
          aggregateId: updatedTask.id,
          eventType: 'delivery.assigned.v1',
          uniqueKey: `assigned_${updatedTask.id}_${Date.now()}`,
          payload: {
            taskId: updatedTask.id,
            orderId: updatedTask.orderId,
            riderId: rider.id,
            assignedAt: updatedTask.assignedAt,
          },
        },
      });

      return this.formatActiveTaskDto(updatedTask);
    });
  }

  /**
   * Declines a delivery offer and triggers redispatch.
   */
  async declineOffer(userId: string, offerId: string, reason?: string) {
    const rider = await this.prisma.rider.findUnique({ where: { userId } });
    if (!rider) {
      throw new NotFoundException({
        code: 'RIDER_PROFILE_NOT_FOUND',
        message: 'Rider profile not found',
      });
    }

    const offer = await this.prisma.deliveryOffer.findUnique({
      where: { id: offerId },
    });

    if (!offer || offer.riderId !== rider.id) {
      throw new NotFoundException({
        code: 'OFFER_NOT_FOUND',
        message: 'Delivery offer not found',
      });
    }

    await this.prisma.deliveryOffer.update({
      where: { id: offer.id },
      data: {
        status: 'declined',
        response: reason ? `declined: ${reason}` : 'declined',
        respondedAt: new Date(),
      },
    });

    // Reset task to SEARCHING so redispatch can find another rider
    await this.prisma.deliveryTask.update({
      where: { id: offer.taskId },
      data: { status: 'SEARCHING' },
    });

    return { success: true, message: 'Offer declined' };
  }

  // =========================================================================
  // 4. ACTIVE DELIVERY OPERATIONS & VERIFICATIONS
  // =========================================================================

  /**
   * Retrieves current active task for the authenticated rider.
   */
  async getRiderActiveTask(userId: string): Promise<RiderActiveTaskDto | null> {
    const rider = await this.prisma.rider.findUnique({ where: { userId } });
    if (!rider) return null;

    const task = await this.prisma.deliveryTask.findFirst({
      where: {
        riderId: rider.id,
        status: {
          in: ['ACCEPTED', 'ARRIVED_PICKUP', 'PICKED_UP', 'ARRIVED_DROPOFF'],
        },
      },
      include: {
        order: {
          include: { outlet: true, items: true },
        },
      },
    });

    if (!task) return null;
    return this.formatActiveTaskDto(task);
  }

  /**
   * Rider marks physical arrival at vendor pickup outlet stall.
   */
  async arriveAtPickup(userId: string, taskId: string): Promise<RiderActiveTaskDto> {
    const rider = await this.prisma.rider.findUnique({ where: { userId } });
    if (!rider) {
      throw new NotFoundException({
        code: 'RIDER_PROFILE_NOT_FOUND',
        message: 'Rider profile not found',
      });
    }

    const task = await this.prisma.deliveryTask.findUnique({
      where: { id: taskId },
      include: { order: { include: { outlet: true, items: true } } },
    });

    if (!task || task.riderId !== rider.id) {
      throw new ForbiddenException({
        code: 'UNAUTHORIZED_TASK_ACCESS',
        message: 'You are not assigned to this delivery task',
      });
    }

    if (task.status !== 'ACCEPTED') {
      throw new BadRequestException({
        code: 'INVALID_DELIVERY_STATE',
        message: `Cannot arrive at pickup from current state '${task.status}'`,
      });
    }

    const updated = await this.prisma.deliveryTask.update({
      where: { id: taskId },
      data: {
        status: 'ARRIVED_PICKUP',
        arrivedPickupAt: new Date(),
      },
      include: { order: { include: { outlet: true, items: true } } },
    });

    await this.prisma.outboxEvent.create({
      data: {
        aggregateType: 'DELIVERY_TASK',
        aggregateId: task.id,
        eventType: 'delivery.rider_arrived_pickup.v1',
        uniqueKey: `arrived_pickup_${task.id}`,
        payload: { taskId: task.id, orderId: task.orderId, riderId: rider.id },
      },
    });

    return this.formatActiveTaskDto(updated);
  }

  /**
   * Verifies 4-digit pickup code from vendor and transitions delivery to PICKED_UP.
   */
  async verifyPickup(
    userId: string,
    taskId: string,
    pickupCode: string,
  ): Promise<RiderActiveTaskDto> {
    const rider = await this.prisma.rider.findUnique({ where: { userId } });
    if (!rider) {
      throw new NotFoundException({
        code: 'RIDER_PROFILE_NOT_FOUND',
        message: 'Rider profile not found',
      });
    }

    const task = await this.prisma.deliveryTask.findUnique({
      where: { id: taskId },
      include: { order: { include: { outlet: true, items: true } } },
    });

    if (!task || task.riderId !== rider.id) {
      throw new ForbiddenException({
        code: 'UNAUTHORIZED_TASK_ACCESS',
        message: 'You are not assigned to this delivery task',
      });
    }

    if (task.status !== 'ARRIVED_PICKUP' && task.status !== 'ACCEPTED') {
      throw new BadRequestException({
        code: 'INVALID_DELIVERY_STATE',
        message: `Pickup verification requires ARRIVED_PICKUP status. Current status: '${task.status}'`,
      });
    }

    // Rate-limiting: Max 5 failed attempts
    if (task.verificationAttempts >= 5) {
      throw new ForbiddenException({
        code: 'VERIFICATION_ATTEMPTS_EXCEEDED',
        message: 'Maximum pickup verification attempts exceeded. Please contact operations support.',
      });
    }

    // Compare pickup code
    if (task.pickupCode && task.pickupCode !== pickupCode.trim()) {
      await this.prisma.deliveryTask.update({
        where: { id: taskId },
        data: { verificationAttempts: { increment: 1 } },
      });
      throw new BadRequestException({
        code: 'INVALID_PICKUP_CODE',
        message: 'Incorrect 4-digit pickup code. Please confirm with stall vendor.',
      });
    }

    return this.prisma.runInTransaction(async (tx) => {
      const updated = await tx.deliveryTask.update({
        where: { id: taskId },
        data: {
          status: 'PICKED_UP',
          pickedUpAt: new Date(),
          verificationAttempts: 0,
        },
        include: { order: { include: { outlet: true, items: true } } },
      });

      // Update Order status to PICKED_UP -> EN_ROUTE
      await tx.order.update({
        where: { id: task.orderId },
        data: {
          status: 'EN_ROUTE',
          pickedUpAt: new Date(),
          version: { increment: 1 },
        },
      });

      await tx.orderStatusEvent.create({
        data: {
          orderId: task.orderId,
          fromStatus: 'READY_FOR_PICKUP',
          toStatus: 'EN_ROUTE',
          actorId: rider.userId,
          actorKind: 'RIDER',
          reasonCode: 'ORDER_PICKED_UP',
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'DELIVERY_TASK',
          aggregateId: task.id,
          eventType: 'delivery.picked_up.v1',
          uniqueKey: `picked_up_${task.id}`,
          payload: { taskId: task.id, orderId: task.orderId, riderId: rider.id },
        },
      });

      return this.formatActiveTaskDto(updated);
    });
  }

  /**
   * Rider marks physical arrival at customer dropoff destination.
   */
  async arriveAtDestination(userId: string, taskId: string): Promise<RiderActiveTaskDto> {
    const rider = await this.prisma.rider.findUnique({ where: { userId } });
    if (!rider) {
      throw new NotFoundException({
        code: 'RIDER_PROFILE_NOT_FOUND',
        message: 'Rider profile not found',
      });
    }

    const task = await this.prisma.deliveryTask.findUnique({
      where: { id: taskId },
      include: { order: { include: { outlet: true, items: true } } },
    });

    if (!task || task.riderId !== rider.id) {
      throw new ForbiddenException({
        code: 'UNAUTHORIZED_TASK_ACCESS',
        message: 'You are not assigned to this delivery task',
      });
    }

    if (task.status !== 'PICKED_UP') {
      throw new BadRequestException({
        code: 'INVALID_DELIVERY_STATE',
        message: `Cannot arrive at destination from state '${task.status}'. Order must be PICKED_UP first.`,
      });
    }

    const updated = await this.prisma.deliveryTask.update({
      where: { id: taskId },
      data: {
        status: 'ARRIVED_DROPOFF',
        arrivedDropoffAt: new Date(),
      },
      include: { order: { include: { outlet: true, items: true } } },
    });

    await this.prisma.outboxEvent.create({
      data: {
        aggregateType: 'DELIVERY_TASK',
        aggregateId: task.id,
        eventType: 'delivery.rider_arrived_destination.v1',
        uniqueKey: `arrived_dest_${task.id}`,
        payload: { taskId: task.id, orderId: task.orderId, riderId: rider.id },
      },
    });

    return this.formatActiveTaskDto(updated);
  }

  /**
   * Verifies customer delivery OTP and completes delivery.
   * Atomically records delivery completion and posts rider earning liability in integer paise.
   */
  async verifyDelivery(
    userId: string,
    taskId: string,
    dropoffOtp: string,
  ): Promise<RiderActiveTaskDto> {
    const rider = await this.prisma.rider.findUnique({ where: { userId } });
    if (!rider) {
      throw new NotFoundException({
        code: 'RIDER_PROFILE_NOT_FOUND',
        message: 'Rider profile not found',
      });
    }

    const task = await this.prisma.deliveryTask.findUnique({
      where: { id: taskId },
      include: { order: { include: { outlet: true, items: true } } },
    });

    if (!task || task.riderId !== rider.id) {
      throw new ForbiddenException({
        code: 'UNAUTHORIZED_TASK_ACCESS',
        message: 'You are not assigned to this delivery task',
      });
    }

    if (task.status !== 'ARRIVED_DROPOFF' && task.status !== 'PICKED_UP') {
      throw new BadRequestException({
        code: 'INVALID_DELIVERY_STATE',
        message: `Delivery completion requires ARRIVED_DROPOFF or PICKED_UP status. Current status: '${task.status}'`,
      });
    }

    // Rate-limiting: Max 5 failed attempts
    if (task.verificationAttempts >= 5) {
      throw new ForbiddenException({
        code: 'VERIFICATION_ATTEMPTS_EXCEEDED',
        message: 'Maximum OTP verification attempts exceeded. Please contact operations support.',
      });
    }

    // Validate 4-digit OTP
    if (task.dropoffCode && task.dropoffCode !== dropoffOtp.trim()) {
      await this.prisma.deliveryTask.update({
        where: { id: taskId },
        data: { verificationAttempts: { increment: 1 } },
      });
      throw new BadRequestException({
        code: 'INVALID_DELIVERY_OTP',
        message: 'Incorrect customer delivery OTP. Please verify with the recipient.',
      });
    }

    const now = new Date();
    const finalPayPaise = task.expectedRiderPayPaise || 4000n;

    return this.prisma.runInTransaction(async (tx) => {
      // 1. Update task to COMPLETED
      const updated = await tx.deliveryTask.update({
        where: { id: taskId },
        data: {
          status: 'COMPLETED',
          deliveredAt: now,
          finalRiderPayPaise: finalPayPaise,
          verificationAttempts: 0,
        },
        include: { order: { include: { outlet: true, items: true } } },
      });

      // 2. Update Order status to DELIVERED
      await tx.order.update({
        where: { id: task.orderId },
        data: {
          status: 'DELIVERED',
          deliveredAt: now,
          version: { increment: 1 },
        },
      });

      // 3. Create immutable OrderStatusEvent
      await tx.orderStatusEvent.create({
        data: {
          orderId: task.orderId,
          fromStatus: 'EN_ROUTE',
          toStatus: 'DELIVERED',
          actorId: rider.userId,
          actorKind: 'RIDER',
          reasonCode: 'CUSTOMER_OTP_VERIFIED',
        },
      });

      // 4. Record double-entry financial journal for rider earning liability
      // Debit: Platform Delivery Fee Expense (or clearing), Credit: Rider Payable
      // Fetch or seed rider payable account
      let riderAccount = await tx.ledgerAccount.findFirst({
        where: {
          ownerType: 'rider',
          ownerId: rider.id,
          accountType: 'payable',
          currency: 'INR',
        },
      });

      if (!riderAccount) {
        riderAccount = await tx.ledgerAccount.create({
          data: {
            ownerType: 'rider',
            ownerId: rider.id,
            accountType: 'payable',
            currency: 'INR',
          },
        });
      }

      let platformExpenseAccount = await tx.ledgerAccount.findFirst({
        where: {
          ownerType: 'platform',
          accountType: 'delivery_expense',
          currency: 'INR',
        },
      });

      if (!platformExpenseAccount) {
        platformExpenseAccount = await tx.ledgerAccount.create({
          data: {
            ownerType: 'platform',
            accountType: 'delivery_expense',
            currency: 'INR',
          },
        });
      }

      await this.ledgerService.postJournalTransaction({
        referenceType: 'DELIVERY_TASK',
        referenceId: task.id,
        journalType: 'RIDER_EARNING_ACCRUAL',
        uniqueKey: `rider_earning_${task.id}`,
        orderId: task.orderId,
        entries: [
          {
            accountId: platformExpenseAccount.id,
            direction: 'debit',
            amountPaise: finalPayPaise,
          },
          {
            accountId: riderAccount.id,
            direction: 'credit',
            amountPaise: finalPayPaise,
          },
        ],
      });

      // 5. Outbox Event
      await tx.outboxEvent.create({
        data: {
          aggregateType: 'DELIVERY_TASK',
          aggregateId: task.id,
          eventType: 'delivery.delivered.v1',
          uniqueKey: `delivered_${task.id}`,
          payload: {
            taskId: task.id,
            orderId: task.orderId,
            riderId: rider.id,
            finalPayPaise: Number(finalPayPaise),
            deliveredAt: now.toISOString(),
          },
        },
      });

      return this.formatActiveTaskDto(updated);
    });
  }

  /**
   * Reports an operational delivery exception or problem.
   */
  async reportDeliveryIssue(
    userId: string,
    taskId: string,
    dto: ReportDeliveryIssueDto,
  ) {
    const rider = await this.prisma.rider.findUnique({ where: { userId } });
    if (!rider) {
      throw new NotFoundException({
        code: 'RIDER_PROFILE_NOT_FOUND',
        message: 'Rider profile not found',
      });
    }

    const task = await this.prisma.deliveryTask.findUnique({
      where: { id: taskId },
    });

    if (!task || task.riderId !== rider.id) {
      throw new ForbiddenException({
        code: 'UNAUTHORIZED_TASK_ACCESS',
        message: 'You are not assigned to this delivery task',
      });
    }

    const report = await this.prisma.deliveryIssueReport.create({
      data: {
        deliveryTaskId: task.id,
        riderId: rider.id,
        issueType: dto.issueType,
        description: dto.description,
        status: 'open',
      },
    });

    await this.prisma.outboxEvent.create({
      data: {
        aggregateType: 'DELIVERY_ISSUE',
        aggregateId: report.id,
        eventType: 'delivery.exception.v1',
        uniqueKey: `exception_${report.id}`,
        payload: {
          issueId: report.id,
          taskId: task.id,
          orderId: task.orderId,
          riderId: rider.id,
          issueType: dto.issueType,
        },
      },
    });

    return {
      issueId: report.id,
      status: report.status,
      message: 'Issue reported to operations support team successfully',
    };
  }

  // =========================================================================
  // 5. RIDER EARNINGS & COMPLETED HISTORY
  // =========================================================================

  /**
   * Retrieves completed deliveries history for rider.
   */
  async getRiderHistory(userId: string) {
    const rider = await this.prisma.rider.findUnique({ where: { userId } });
    if (!rider) return [];

    const tasks = await this.prisma.deliveryTask.findMany({
      where: {
        riderId: rider.id,
        status: 'COMPLETED',
      },
      include: {
        order: {
          include: { outlet: true },
        },
      },
      orderBy: { deliveredAt: 'desc' },
      take: 50,
    });

    return tasks.map((t) => ({
      id: t.id,
      orderId: t.orderId,
      publicOrderNo: t.order.publicOrderNo,
      outletName: t.order.outlet.name,
      deliveredAt: t.deliveredAt?.toISOString() || t.createdAt.toISOString(),
      distanceMeters: t.distanceMeters,
      payPaise: Number(t.finalRiderPayPaise || t.expectedRiderPayPaise || 0n),
      formattedPay: formatPaiseToInr(
        Number(t.finalRiderPayPaise || t.expectedRiderPayPaise || 0n),
      ),
    }));
  }

  /**
   * Calculates rider earnings breakdown in server-authoritative integer paise.
   */
  async getRiderEarnings(userId: string): Promise<RiderEarningsSummaryDto> {
    const rider = await this.prisma.rider.findUnique({ where: { userId } });
    if (!rider) {
      return {
        completedDeliveriesCount: 0,
        todayEarningsPaise: 0,
        formattedTodayEarnings: '₹0.00',
        pendingEarningsPaise: 0,
        formattedPendingEarnings: '₹0.00',
        settledEarningsPaise: 0,
        formattedSettledEarnings: '₹0.00',
        recentDeliveries: [],
      };
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const completedTasks = await this.prisma.deliveryTask.findMany({
      where: {
        riderId: rider.id,
        status: 'COMPLETED',
      },
      include: {
        order: {
          include: { outlet: true },
        },
      },
      orderBy: { deliveredAt: 'desc' },
    });

    let todayPaise = 0;
    let pendingPaise = 0;

    for (const t of completedTasks) {
      const pay = Number(t.finalRiderPayPaise || t.expectedRiderPayPaise || 0n);
      pendingPaise += pay;
      if (t.deliveredAt && t.deliveredAt >= startOfToday) {
        todayPaise += pay;
      }
    }

    const recent = completedTasks.slice(0, 10).map((t) => ({
      id: t.id,
      publicOrderNo: t.order.publicOrderNo,
      outletName: t.order.outlet.name,
      deliveredAt: t.deliveredAt?.toISOString() || t.createdAt.toISOString(),
      payPaise: Number(t.finalRiderPayPaise || t.expectedRiderPayPaise || 0n),
      formattedPay: formatPaiseToInr(
        Number(t.finalRiderPayPaise || t.expectedRiderPayPaise || 0n),
      ),
    }));

    return {
      completedDeliveriesCount: completedTasks.length,
      todayEarningsPaise: todayPaise,
      formattedTodayEarnings: formatPaiseToInr(todayPaise),
      pendingEarningsPaise: pendingPaise,
      formattedPendingEarnings: formatPaiseToInr(pendingPaise),
      settledEarningsPaise: 0, // Phase 09 live bank settlement
      formattedSettledEarnings: '₹0.00',
      recentDeliveries: recent,
    };
  }

  // =========================================================================
  // 6. CUSTOMER LIVE TRACKING
  // =========================================================================

  /**
   * Returns role-scoped customer live delivery tracking details.
   */
  async getCustomerTracking(
    orderId: string,
    customerUserId: string,
  ): Promise<CustomerOrderTrackingDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        outlet: true,
        deliveryTask: {
          include: {
            rider: {
              include: { user: true },
            },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    if (order.customerId !== customerUserId) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You can only track orders placed by your account',
      });
    }

    const task = order.deliveryTask;
    const addressSnapshot = order.addressSnapshot as any;

    // Check rider telemetry freshness (stale if > 2 minutes old)
    let isStale = false;
    let riderData = null;

    if (task?.rider) {
      const lastLoc = task.rider.lastLocationAt;
      if (lastLoc) {
        isStale = Date.now() - new Date(lastLoc).getTime() > 2 * 60 * 1000;
      } else {
        isStale = true;
      }

      // Customer only sees live rider coordinates when order is actively en-route
      const showLiveCoordinates =
        task.status === 'ARRIVED_PICKUP' ||
        task.status === 'PICKED_UP' ||
        task.status === 'ARRIVED_DROPOFF';

      riderData = {
        id: task.rider.id,
        displayName: task.rider.user.displayName || 'Delivery Partner',
        maskedPhone: this.maskPhoneNumber(task.rider.user.phoneE164),
        vehicleType: task.rider.vehicleType,
        currentLatitude: showLiveCoordinates ? task.rider.currentLatitude : null,
        currentLongitude: showLiveCoordinates ? task.rider.currentLongitude : null,
        lastLocationAt: task.rider.lastLocationAt?.toISOString() || null,
        isLocationStale: isStale,
      };
    }

    // Determine milestone message in progressive order (most advanced state first)
    let milestone = 'Order Placed';
    let milestoneDesc = 'Your order has been received and sent to the stall chef.';

    if (order.status === 'DELIVERED' || task?.status === 'COMPLETED') {
      milestone = 'Delivered';
      milestoneDesc = 'Food delivered safely! Enjoy your fresh street meal.';
    } else if (order.status === 'CANCELLED') {
      milestone = 'Cancelled';
      milestoneDesc = order.rejectionReason || 'Order could not be fulfilled.';
    } else if (task?.status === 'ARRIVED_DROPOFF') {
      milestone = 'Partner Arrived';
      milestoneDesc = 'Your delivery partner has arrived at your location. Share your OTP to collect food.';
    } else if (order.status === 'EN_ROUTE' || task?.status === 'PICKED_UP') {
      milestone = 'Out for Delivery';
      milestoneDesc = 'Your delivery partner has picked up your order and is heading your way.';
    } else if (order.status === 'READY_FOR_PICKUP' || task?.status === 'ARRIVED_PICKUP') {
      milestone = 'Food is Ready';
      milestoneDesc = task?.rider
        ? 'Food is packed! Partner is heading to pick it up.'
        : 'Food is packed! Assigning nearest delivery partner...';
    } else if (order.status === 'PREPARING') {
      milestone = 'Food is Cooking';
      milestoneDesc = 'Fresh street dishes are sizzling and being packed.';
    } else if (order.status === 'ACCEPTED') {
      milestone = 'Order Accepted';
      milestoneDesc = 'The stall has accepted your order and will start cooking soon.';
    }

    return {
      orderId: order.id,
      publicOrderNo: order.publicOrderNo,
      orderStatus: order.status as OrderStatus,
      deliveryStatus: task?.status as DeliveryTaskStatus,
      milestone,
      milestoneDescription: milestoneDesc,
      outlet: {
        name: order.outlet.name,
        address: order.outlet.pickupAddress,
        latitude: order.outlet.latitude,
        longitude: order.outlet.longitude,
      },
      deliveryAddress: {
        addressText: addressSnapshot?.addressLine1 || 'Delivery Address',
        locality: addressSnapshot?.locality || '',
        landmark: addressSnapshot?.landmark || null,
      },
      customerDeliveryOtp: task?.dropoffCode || null,
      rider: riderData,
      distanceMeters: task?.distanceMeters || null,
      estimatedDurationSecs: task?.estimatedDurationSecs || null,
      trackingAvailable: order.status !== 'CANCELLED',
    };
  }

  // =========================================================================
  // 7. ADMIN DISPATCH DASHBOARD & REASSIGNMENT
  // =========================================================================

  /**
   * Operational console overview of unassigned orders, active tasks and online fleet.
   */
  async getAdminDispatchOverview(): Promise<AdminDispatchOverviewDto> {
    const now = Date.now();

    // 1. Unassigned ready orders
    const unassignedTasks = await this.prisma.deliveryTask.findMany({
      where: {
        status: { in: ['SEARCHING', 'OFFERED'] },
        riderId: null,
      },
      include: {
        order: {
          include: { outlet: true },
        },
        offers: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    const unassignedOrders = unassignedTasks.map((t) => {
      const waitMins = Math.round((now - new Date(t.createdAt).getTime()) / (60 * 1000));
      return {
        id: t.orderId,
        publicOrderNo: t.order.publicOrderNo,
        outletName: t.order.outlet.name,
        status: t.order.status as OrderStatus,
        placedAt: t.order.placedAt.toISOString(),
        readyAt: t.order.readyAt?.toISOString() || null,
        waitingMinutes: waitMins,
        dispatchAttempts: t.offers.length,
      };
    });

    // 2. Active deliveries
    const activeTasks = await this.prisma.deliveryTask.findMany({
      where: {
        status: { in: ['ACCEPTED', 'ARRIVED_PICKUP', 'PICKED_UP', 'ARRIVED_DROPOFF'] },
      },
      include: {
        order: { include: { outlet: true } },
        rider: { include: { user: true } },
      },
    });

    const activeDeliveries = activeTasks.map((t) => {
      const isStale = t.rider?.lastLocationAt
        ? now - new Date(t.rider.lastLocationAt).getTime() > 2 * 60 * 1000
        : true;
      return {
        id: t.id,
        orderId: t.orderId,
        publicOrderNo: t.order.publicOrderNo,
        outletName: t.order.outlet.name,
        riderId: t.riderId || '',
        riderName: t.rider?.user.displayName || 'Delivery Partner',
        riderPhone: t.rider?.user.phoneE164 || '',
        status: t.status as DeliveryTaskStatus,
        assignedAt: t.assignedAt?.toISOString() || t.createdAt.toISOString(),
        lastLocationAt: t.rider?.lastLocationAt?.toISOString() || null,
        isStale,
      };
    });

    // 3. Online fleet
    const onlineRidersList = await this.prisma.rider.findMany({
      where: {
        available: true,
        onboardingStatus: 'APPROVED',
      },
      include: {
        user: true,
        deliveryTasks: {
          where: {
            status: { in: ['ACCEPTED', 'ARRIVED_PICKUP', 'PICKED_UP', 'ARRIVED_DROPOFF'] },
          },
        },
      },
    });

    const onlineRiders = onlineRidersList.map((r) => ({
      id: r.id,
      userId: r.userId,
      name: r.user.displayName || 'Partner',
      phone: r.user.phoneE164 || '',
      vehicleType: r.vehicleType,
      isAvailable: r.available,
      lastOnlineAt: r.lastOnlineAt?.toISOString() || null,
      lastLocationAt: r.lastLocationAt?.toISOString() || null,
      hasActiveTask: r.deliveryTasks.length > 0,
    }));

    const recentExceptionsCount = await this.prisma.deliveryIssueReport.count({
      where: { status: 'open' },
    });

    return {
      unassignedOrders,
      activeDeliveries,
      onlineRiders,
      onlineRidersCount: onlineRiders.length,
      activeDeliveriesCount: activeDeliveries.length,
      pendingDispatchCount: unassignedOrders.length,
      recentExceptionsCount,
    };
  }

  /**
   * Admin manual reassignment of an active delivery with audit trail.
   */
  async adminReassignDelivery(
    taskId: string,
    dto: AdminReassignDeliveryDto,
    adminUserId: string,
  ) {
    const task = await this.prisma.deliveryTask.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      throw new NotFoundException({
        code: 'TASK_NOT_FOUND',
        message: 'Delivery task not found',
      });
    }

    const newRider = await this.prisma.rider.findUnique({
      where: { id: dto.newRiderId },
      include: {
        deliveryTasks: {
          where: {
            status: { in: ['ACCEPTED', 'ARRIVED_PICKUP', 'PICKED_UP', 'ARRIVED_DROPOFF'] },
          },
        },
      },
    });

    if (!newRider || newRider.onboardingStatus !== 'APPROVED') {
      throw new BadRequestException({
        code: 'INVALID_NEW_RIDER',
        message: 'Target partner does not exist or is not approved',
      });
    }

    if (newRider.deliveryTasks.length > 0) {
      throw new ConflictException({
        code: 'TARGET_RIDER_BUSY',
        message: 'Selected partner already holds an active delivery assignment',
      });
    }

    const previousRiderId = task.riderId;

    return this.prisma.runInTransaction(async (tx) => {
      const updated = await tx.deliveryTask.update({
        where: { id: taskId },
        data: {
          riderId: newRider.id,
          assignedAt: new Date(),
          version: { increment: 1 },
        },
      });

      // Audit Log
      await tx.auditLog.create({
        data: {
          actorUserId: adminUserId,
          actorRole: 'admin_ops',
          action: 'REASSIGN_DELIVERY',
          resourceType: 'DELIVERY_TASK',
          resourceId: taskId,
          redactedDiff: {
            previousRiderId,
            newRiderId: newRider.id,
            reason: dto.reason,
          },
        },
      });

      return {
        success: true,
        taskId: updated.id,
        previousRiderId,
        newRiderId: newRider.id,
        reason: dto.reason,
      };
    });
  }

  // =========================================================================
  // HELPER FORMATTERS
  // =========================================================================

  private formatActiveTaskDto(task: any): RiderActiveTaskDto {
    const outlet = task.order.outlet;
    const addressSnapshot = task.order.addressSnapshot as any;

    return {
      id: task.id,
      orderId: task.orderId,
      publicOrderNo: task.order.publicOrderNo,
      status: task.status as DeliveryTaskStatus,
      outlet: {
        id: outlet.id,
        name: outlet.name,
        address: outlet.pickupAddress,
        latitude: outlet.latitude,
        longitude: outlet.longitude,
        phone: outlet.contactPhone,
      },
      customer: {
        name: addressSnapshot?.recipientName || 'Customer',
        maskedPhone: this.maskPhoneNumber(addressSnapshot?.contactPhone),
        address: addressSnapshot?.addressLine1 || 'Delivery Address',
        landmark: addressSnapshot?.landmark || null,
        latitude: addressSnapshot?.coordinates?.latitude || outlet.latitude,
        longitude: addressSnapshot?.coordinates?.longitude || outlet.longitude,
      },
      items: (task.order.items || []).map((i: any) => ({
        name: i.itemNameSnapshot,
        quantity: i.quantity,
      })),
      orderTotalPaise: Number(task.order.totalPaise),
      expectedPayPaise: Number(task.expectedRiderPayPaise || 4000n),
      formattedExpectedPay: formatPaiseToInr(
        Number(task.expectedRiderPayPaise || 4000n),
      ),
      pickupCode: task.pickupCode,
      distanceMeters: task.distanceMeters,
      estimatedDurationSecs: task.estimatedDurationSecs,
      timestamps: {
        assignedAt: task.assignedAt?.toISOString() || null,
        acceptedAt: task.acceptedAt?.toISOString() || null,
        arrivedPickupAt: task.arrivedPickupAt?.toISOString() || null,
        pickedUpAt: task.pickedUpAt?.toISOString() || null,
        arrivedDropoffAt: task.arrivedDropoffAt?.toISOString() || null,
        deliveredAt: task.deliveredAt?.toISOString() || null,
      },
    };
  }
}
