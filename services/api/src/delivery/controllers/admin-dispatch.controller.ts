import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { FirebaseAuthGuard } from '../../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AuthenticatedUser, RoleType } from '@localbite/shared-types';
import { DeliveryService } from '../delivery.service';
import { AdminReassignDeliverySchema } from '@localbite/shared-validation';

@Controller('v1/admin')
@UseGuards(FirebaseAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN_OPS, RoleType.SUPER_ADMIN)
export class AdminDispatchController {
  constructor(private readonly deliveryService: DeliveryService) {}

  /**
   * Operations dispatch overview console (unassigned, active, fleet, exceptions).
   */
  @Get('dispatch/overview')
  async getDispatchOverview() {
    const overview = await this.deliveryService.getAdminDispatchOverview();
    return { status: 'ok', overview };
  }

  /**
   * Manual admin dispatch trigger for testing and operations intervention.
   */
  @Post('orders/:orderId/dispatch')
  @HttpCode(HttpStatus.OK)
  async manualDispatch(@Param('orderId') orderId: string) {
    const offer = await this.deliveryService.evaluateDispatchForOrder(orderId);
    return { status: 'ok', offer };
  }

  /**
   * Admin reassignment of an active delivery with audit logging.
   */
  @Post('deliveries/:id/reassign')
  @HttpCode(HttpStatus.OK)
  async reassignDelivery(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') taskId: string,
    @Body() body: unknown,
  ) {
    const parsed = AdminReassignDeliverySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid reassignment parameters',
        errors: parsed.error.format(),
      });
    }

    const result = await this.deliveryService.adminReassignDelivery(
      taskId,
      parsed.data,
      user.id,
    );
    return { status: 'ok', ...result };
  }
}
