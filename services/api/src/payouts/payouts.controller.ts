import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { PayoutsService } from './payouts.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RoleType, AuthenticatedUser, PayoutBatchDto } from '@localbite/shared-types';
import {
  PreparePayoutBatchSchema,
  ApprovePayoutBatchSchema,
  RejectPayoutBatchSchema,
} from '@localbite/shared-validation';

@Controller()
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class PayoutsController {
  constructor(private readonly payoutsService: PayoutsService) {}

  // =========================================================================
  // FINANCE ADMINISTRATION & MAKER-CHECKER ENDPOINTS
  // =========================================================================

  @Get('v1/finance/payout-batches')
  @Roles(
    RoleType.SUPER_ADMIN,
    RoleType.FINANCE_ADMIN,
    RoleType.FINANCE_ANALYST,
    RoleType.FINANCE_APPROVER,
  )
  async listPayoutBatches(
    @Query('type') type?: 'vendor' | 'rider',
    @Query('status') status?: string,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string,
  ): Promise<{ status: string; batches: PayoutBatchDto[]; total: number }> {
    const result = await this.payoutsService.listPayoutBatches({
      beneficiaryType: type,
      status,
      limit: limitStr ? parseInt(limitStr, 10) : 20,
      offset: offsetStr ? parseInt(offsetStr, 10) : 0,
    });

    return {
      status: 'ok',
      batches: result.batches,
      total: result.total,
    };
  }

  @Get('v1/finance/payout-batches/:id')
  @Roles(
    RoleType.SUPER_ADMIN,
    RoleType.FINANCE_ADMIN,
    RoleType.FINANCE_ANALYST,
    RoleType.FINANCE_APPROVER,
  )
  async getPayoutBatch(
    @Param('id') batchId: string,
  ): Promise<{ status: string; batch: PayoutBatchDto }> {
    const batch = await this.payoutsService.getPayoutBatch(batchId);
    return { status: 'ok', batch };
  }

  @Post('v1/finance/payout-batches')
  @Roles(RoleType.SUPER_ADMIN, RoleType.FINANCE_ADMIN, RoleType.FINANCE_ANALYST)
  async preparePayoutBatch(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; batch: PayoutBatchDto }> {
    const parsed = PreparePayoutBatchSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid payout batch preparation request',
        details: parsed.error.issues,
      });
    }

    const { beneficiaryType, periodStart, periodEnd, vendorId, riderId } = parsed.data;

    const batch = await this.payoutsService.preparePayoutBatch({
      beneficiaryType,
      periodStart: new Date(periodStart),
      periodEnd: new Date(periodEnd),
      vendorId,
      riderId,
      makerUser: user,
    });

    return { status: 'ok', batch };
  }

  @Post('v1/finance/payout-batches/:id/approve')
  @Roles(RoleType.SUPER_ADMIN, RoleType.FINANCE_ADMIN, RoleType.FINANCE_APPROVER)
  async approvePayoutBatch(
    @Param('id') batchId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; batch: PayoutBatchDto }> {
    const parsed = ApprovePayoutBatchSchema.safeParse(body || {});
    const batch = await this.payoutsService.approvePayoutBatch(
      batchId,
      user,
      parsed.success ? parsed.data.notes : undefined,
    );

    return { status: 'ok', batch };
  }

  @Post('v1/finance/payout-batches/:id/reject')
  @Roles(RoleType.SUPER_ADMIN, RoleType.FINANCE_ADMIN, RoleType.FINANCE_APPROVER)
  async rejectPayoutBatch(
    @Param('id') batchId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; batch: PayoutBatchDto }> {
    const parsed = RejectPayoutBatchSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Rejection reason is required',
        details: parsed.error.issues,
      });
    }

    const batch = await this.payoutsService.rejectPayoutBatch(batchId, user, parsed.data.reason);

    return { status: 'ok', batch };
  }

  // =========================================================================
  // RIDER APPLICATION PAYOUT ENDPOINTS
  // =========================================================================

  @Get('v1/rider/payouts')
  async getRiderPayouts(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; payouts: PayoutBatchDto[] }> {
    if (!user.riderProfile?.id) {
      throw new BadRequestException('Caller has no active rider profile');
    }

    const payouts = await this.payoutsService.getRiderPayouts(user.riderProfile.id);
    return { status: 'ok', payouts };
  }
}
