import {
  Controller,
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
  VerifyPickupSchema,
  VerifyDeliverySchema,
  ReportDeliveryIssueSchema,
} from '@localbite/shared-validation';

@Controller('v1/deliveries')
@UseGuards(FirebaseAuthGuard, RiderApprovedGuard)
export class DeliveriesController {
  constructor(private readonly deliveryService: DeliveryService) {}

  /**
   * Rider marks physical arrival at vendor pickup outlet stall.
   */
  @Post(':id/arrived-pickup')
  @HttpCode(HttpStatus.OK)
  async arriveAtPickup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') taskId: string,
  ) {
    const task = await this.deliveryService.arriveAtPickup(user.id, taskId);
    return { status: 'ok', task };
  }

  /**
   * Verifies 4-digit pickup code and transitions delivery to PICKED_UP and order to EN_ROUTE.
   */
  @Post(':id/verify-pickup')
  @HttpCode(HttpStatus.OK)
  async verifyPickup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') taskId: string,
    @Body() body: unknown,
  ) {
    const parsed = VerifyPickupSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid pickup code format',
        errors: parsed.error.format(),
      });
    }

    const task = await this.deliveryService.verifyPickup(
      user.id,
      taskId,
      parsed.data.pickupCode,
    );
    return { status: 'ok', task };
  }

  /**
   * Rider marks arrival at customer dropoff destination.
   */
  @Post(':id/arrived-destination')
  @HttpCode(HttpStatus.OK)
  async arriveAtDestination(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') taskId: string,
  ) {
    const task = await this.deliveryService.arriveAtDestination(user.id, taskId);
    return { status: 'ok', task };
  }

  /**
   * Verifies customer delivery OTP and completes delivery.
   */
  @Post(':id/verify-delivery')
  @HttpCode(HttpStatus.OK)
  async verifyDelivery(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') taskId: string,
    @Body() body: unknown,
  ) {
    const parsed = VerifyDeliverySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid delivery OTP format',
        errors: parsed.error.format(),
      });
    }

    const task = await this.deliveryService.verifyDelivery(
      user.id,
      taskId,
      parsed.data.dropoffOtp,
    );
    return { status: 'ok', task };
  }

  /**
   * Reports an operational delivery exception or problem.
   */
  @Post(':id/report-issue')
  @HttpCode(HttpStatus.OK)
  async reportIssue(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') taskId: string,
    @Body() body: unknown,
  ) {
    const parsed = ReportDeliveryIssueSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid issue report payload',
        errors: parsed.error.format(),
      });
    }

    const result = await this.deliveryService.reportDeliveryIssue(
      user.id,
      taskId,
      parsed.data,
    );
    return {
      status: 'ok',
      issueId: result.issueId,
      issueStatus: result.status,
      message: result.message,
    };
  }
}
