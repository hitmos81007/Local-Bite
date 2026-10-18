import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Sse,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Observable, interval, map, merge } from 'rxjs';
import { VendorOrdersService } from './vendor-orders.service';
import { RealtimeService } from '../realtime/realtime.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthService } from '../auth/auth.service';
import { FirebaseAdminService } from '../auth/firebase-admin.service';
import { AuthenticatedUser, canAccessVendor } from '@localbite/shared-types';
import {
  AcceptOrderSchema,
  RejectOrderSchema,
  StartPreparingSchema,
  ReadyForPickupSchema,
  ToggleAcceptingOrdersSchema,
  VendorOrdersQuerySchema,
} from '@localbite/shared-validation';
import { PrismaService } from '../database/prisma.service';

@Controller('v1/vendor')
export class VendorOrdersController {
  constructor(
    private readonly vendorOrdersService: VendorOrdersService,
    private readonly realtimeService: RealtimeService,
    private readonly authService: AuthService,
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Retrieves active or historical orders for a specific outlet.
   */
  @Get('outlets/:outletId/orders')
  @UseGuards(FirebaseAuthGuard)
  async getOutletOrders(
    @CurrentUser() user: AuthenticatedUser,
    @Param('outletId') outletId: string,
    @Query() query: any,
  ) {
    const validatedQuery = VendorOrdersQuerySchema.parse(query);
    return this.vendorOrdersService.getOutletOrders(
      user,
      outletId,
      validatedQuery,
    );
  }

  /**
   * Global vendor orders listing scoped to outlet or user's active vendor membership.
   */
  @Get('orders')
  @UseGuards(FirebaseAuthGuard)
  async getVendorOrders(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: any,
  ) {
    const validatedQuery = VendorOrdersQuerySchema.parse(query);
    if (!validatedQuery.outletId) {
      // If outletId not explicitly passed, find primary outlet for active vendor
      const membership = user.vendorMemberships?.find((m) => m.active);
      if (!membership) {
        throw new BadRequestException({
          code: 'OUTLET_REQUIRED',
          message: 'outletId query parameter is required',
        });
      }
      const outlet = await this.prisma.outlet.findFirst({
        where: { vendorId: membership.vendorId },
      });
      if (!outlet) {
        throw new BadRequestException({
          code: 'NO_OUTLETS_FOUND',
          message: 'No outlets associated with your vendor account',
        });
      }
      validatedQuery.outletId = outlet.id;
    }

    return this.vendorOrdersService.getOutletOrders(
      user,
      validatedQuery.outletId,
      validatedQuery,
    );
  }

  /**
   * Order history endpoint with search and date filters.
   */
  @Get('orders/history')
  @UseGuards(FirebaseAuthGuard)
  async getOrderHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: any,
  ) {
    const validatedQuery = VendorOrdersQuerySchema.parse(query);
    if (!validatedQuery.outletId) {
      const membership = user.vendorMemberships?.find((m) => m.active);
      if (membership) {
        const outlet = await this.prisma.outlet.findFirst({
          where: { vendorId: membership.vendorId },
        });
        if (outlet) validatedQuery.outletId = outlet.id;
      }
    }

    if (!validatedQuery.outletId) {
      throw new BadRequestException({
        code: 'OUTLET_REQUIRED',
        message: 'outletId query parameter is required for order history',
      });
    }

    return this.vendorOrdersService.getOutletOrders(
      user,
      validatedQuery.outletId,
      validatedQuery,
    );
  }

  /**
   * Summary metrics for outlet dashboard.
   */
  @Get('outlets/:outletId/order-summary')
  @UseGuards(FirebaseAuthGuard)
  async getOrderSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Param('outletId') outletId: string,
  ) {
    return this.vendorOrdersService.getOrderSummary(user, outletId);
  }

  /**
   * Retrieves full details for an individual order.
   */
  @Get('orders/:orderId')
  @UseGuards(FirebaseAuthGuard)
  async getOrderDetails(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId') orderId: string,
  ) {
    return this.vendorOrdersService.getOrderDetails(user, orderId);
  }

  /**
   * Vendor accepts order and sets preparation estimate.
   */
  @Post('orders/:orderId/accept')
  @UseGuards(FirebaseAuthGuard)
  async acceptOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId') orderId: string,
    @Body() body: any,
  ) {
    const validated = AcceptOrderSchema.parse(body || {});
    return this.vendorOrdersService.acceptOrder(user, orderId, validated);
  }

  /**
   * Vendor rejects order with mandatory reason code.
   */
  @Post('orders/:orderId/reject')
  @UseGuards(FirebaseAuthGuard)
  async rejectOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId') orderId: string,
    @Body() body: any,
  ) {
    const validated = RejectOrderSchema.parse(body);
    return this.vendorOrdersService.rejectOrder(user, orderId, validated);
  }

  /**
   * Vendor starts cooking/preparation.
   */
  @Post(['orders/:orderId/start-preparing', 'orders/:orderId/preparing'])
  @UseGuards(FirebaseAuthGuard)
  async startPreparing(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId') orderId: string,
    @Body() body: any,
  ) {
    const validated = StartPreparingSchema.parse(body || {});
    return this.vendorOrdersService.startPreparing(user, orderId, validated);
  }

  /**
   * Vendor marks food cooked and packed ready for pickup.
   */
  @Post('orders/:orderId/ready')
  @UseGuards(FirebaseAuthGuard)
  async markReadyForPickup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId') orderId: string,
    @Body() body: any,
  ) {
    const validated = ReadyForPickupSchema.parse(body || {});
    return this.vendorOrdersService.markReadyForPickup(user, orderId, validated);
  }

  /**
   * Toggle outlet order acceptance status (pause/unpause).
   */
  @Patch('outlets/:outletId/accepting-orders')
  @UseGuards(FirebaseAuthGuard)
  async toggleAcceptingOrders(
    @CurrentUser() user: AuthenticatedUser,
    @Param('outletId') outletId: string,
    @Body() body: any,
  ) {
    const validated = ToggleAcceptingOrdersSchema.parse(body);
    return this.vendorOrdersService.toggleAcceptingOrders(
      user,
      outletId,
      validated,
    );
  }

  /**
   * Real-time Server-Sent Events (SSE) notification stream for authorized outlet sessions.
   * Supports both query parameter token (for native browser EventSource) and header token.
   * Periodically sends a ping event every 25 seconds to keep the connection alive.
   */
  @Sse('outlets/:outletId/events')
  async streamOutletEvents(
    @Param('outletId') outletId: string,
    @Query('token') token?: string,
  ): Promise<Observable<any>> {
    if (!token) {
      throw new UnauthorizedException({
        code: 'AUTH_REQUIRED',
        message: 'Bearer token query parameter required for EventSource stream',
      });
    }

    let user: AuthenticatedUser;
    try {
      const decoded = await this.firebaseAdmin.verifyIdToken(token);
      user = await this.authService.syncIdentity(decoded);
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_TOKEN',
        message: 'Invalid or expired authentication token',
      });
    }

    const outlet = await this.prisma.outlet.findUnique({
      where: { id: outletId },
      include: { vendor: true },
    });

    if (!outlet) {
      throw new BadRequestException({
        code: 'OUTLET_NOT_FOUND',
        message: 'Outlet not found',
      });
    }

    if (!canAccessVendor(user, outlet.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to subscribe to events for this outlet',
      });
    }

    const eventStream = this.realtimeService.getOutletEventStream(outletId);
    const heartbeatStream = interval(25000).pipe(
      map(() => ({
        type: 'ping',
        data: { timestamp: new Date().toISOString() },
      })),
    );

    return merge(eventStream, heartbeatStream);
  }
}
