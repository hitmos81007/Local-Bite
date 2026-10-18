import {
  Controller,
  Get,
  Param,
  UseGuards,
  Sse,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { FirebaseAuthGuard } from '../../auth/guards/firebase-auth.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AuthenticatedUser } from '@localbite/shared-types';
import { DeliveryService } from '../delivery.service';
import { RealtimeService, SseMessageEvent } from '../../realtime/realtime.service';

@Controller('v1/orders')
@UseGuards(FirebaseAuthGuard)
export class CustomerTrackingController {
  constructor(
    private readonly deliveryService: DeliveryService,
    private readonly realtimeService: RealtimeService,
  ) {}

  /**
   * Fetches customer-facing live order delivery tracking and milestone progression.
   */
  @Get(':id/tracking')
  async getOrderTracking(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') orderId: string,
  ) {
    const tracking = await this.deliveryService.getCustomerTracking(orderId, user.id);
    return { status: 'ok', tracking };
  }

  /**
   * Server-Sent Events (SSE) live stream for customer order tracking.
   */
  @Sse(':id/tracking/stream')
  streamOrderTracking(@Param('id') orderId: string): Observable<SseMessageEvent> {
    return this.realtimeService.getOrderEventStream(orderId);
  }
}
