import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { FirebaseAuthGuard } from '../../auth/guards/firebase-auth.guard';
import { RiderApprovedGuard } from '../../auth/guards/rider-approved.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AuthenticatedUser } from '@localbite/shared-types';
import { DeliveryService } from '../delivery.service';
import {
  RiderAvailabilitySchema,
  RiderLocationUpdateSchema,
  DeliveryOfferDecisionSchema,
} from '@localbite/shared-validation';

@Controller('v1/rider')
@UseGuards(FirebaseAuthGuard, RiderApprovedGuard)
export class RiderDeliveryController {
  constructor(private readonly deliveryService: DeliveryService) {}

  /**
   * Toggles rider online/offline status.
   */
  @Post('availability')
  @HttpCode(HttpStatus.OK)
  async setAvailability(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ) {
    const parsed = RiderAvailabilitySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid availability parameters',
        errors: parsed.error.format(),
      });
    }

    return this.deliveryService.setRiderAvailability(user.id, parsed.data);
  }

  /**
   * Ingests rider real-time GPS location telemetry.
   */
  @Post('location')
  @HttpCode(HttpStatus.OK)
  async updateLocation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ) {
    const parsed = RiderLocationUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_LOCATION_COORDINATES',
        message: 'Invalid GPS coordinates or accuracy',
        errors: parsed.error.format(),
      });
    }

    return this.deliveryService.updateRiderLocation(user.id, parsed.data);
  }

  /**
   * Fetches unexpired delivery offers for this rider.
   */
  @Get('offers')
  async getOffers(@CurrentUser() user: AuthenticatedUser) {
    const offers = await this.deliveryService.getRiderOffers(user.id);
    return { status: 'ok', offers };
  }

  /**
   * Concurrency-safe atomic offer acceptance.
   */
  @Post('offers/:offerId/accept')
  @HttpCode(HttpStatus.OK)
  async acceptOffer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('offerId') offerId: string,
  ) {
    const task = await this.deliveryService.acceptOffer(user.id, offerId);
    return { status: 'ok', task };
  }

  /**
   * Declines a delivery offer.
   */
  @Post('offers/:offerId/decline')
  @HttpCode(HttpStatus.OK)
  async declineOffer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('offerId') offerId: string,
    @Body() body: unknown,
  ) {
    const parsed = DeliveryOfferDecisionSchema.safeParse(body || { response: 'declined' });
    const reason = parsed.success ? parsed.data.reason : undefined;
    return this.deliveryService.declineOffer(user.id, offerId, reason);
  }

  /**
   * Gets current active delivery task for this rider.
   */
  @Get('active-task')
  async getActiveTask(@CurrentUser() user: AuthenticatedUser) {
    const task = await this.deliveryService.getRiderActiveTask(user.id);
    return { status: 'ok', task };
  }

  /**
   * Gets completed delivery history for this rider.
   */
  @Get('history')
  async getHistory(@CurrentUser() user: AuthenticatedUser) {
    const deliveries = await this.deliveryService.getRiderHistory(user.id);
    return { status: 'ok', deliveries };
  }

  /**
   * Gets earnings breakdown in server-authoritative integer paise.
   */
  @Get('earnings')
  async getEarnings(@CurrentUser() user: AuthenticatedUser) {
    const earnings = await this.deliveryService.getRiderEarnings(user.id);
    return { status: 'ok', earnings };
  }
}
