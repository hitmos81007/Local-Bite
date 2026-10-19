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
import { RefundsService } from './refunds.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RoleType,
  AuthenticatedUser,
  RefundDto,
  CancellationAssessmentDto,
} from '@localbite/shared-types';
import {
  OrderCancellationRequestSchema,
  CreateRefundRequestSchema,
  ApproveRefundSchema,
  RejectRefundSchema,
} from '@localbite/shared-validation';

@Controller()
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class RefundsController {
  constructor(private readonly refundsService: RefundsService) {}

  // =========================================================================
  // CONSUMER CANCELLATION & REFUND ENDPOINTS
  // =========================================================================

  @Get('v1/orders/:id/cancellation-assessment')
  async assessCancellation(
    @Param('id') orderId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; assessment: CancellationAssessmentDto }> {
    const assessment = await this.refundsService.assessCancellationEligibility(orderId, user);
    return { status: 'ok', assessment };
  }

  @Post([
    'v1/orders/:id/cancel-requests',
    'v1/orders/:id/cancel',
    'v1/ops/orders/:id/cancel',
    'v1/admin/orders/:id/cancel',
  ])
  async requestCancellation(
    @Param('id') orderId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const parsed = OrderCancellationRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid cancellation request',
        details: parsed.error.issues,
      });
    }

    const result = await this.refundsService.requestCancellation(
      orderId,
      parsed.data.reason,
      user,
    );

    return result;
  }

  @Get('v1/orders/:id/refunds')
  async getOrderRefunds(
    @Param('id') orderId: string,
  ): Promise<{ status: string; refunds: RefundDto[] }> {
    const refunds = await this.refundsService.getOrderRefunds(orderId);
    return { status: 'ok', refunds };
  }

  @Post('v1/orders/:id/refunds')
  @Roles(
    RoleType.ADMIN_OPS,
    RoleType.SUPER_ADMIN,
    RoleType.SUPPORT_AGENT,
    RoleType.SUPPORT_SUPERVISOR,
    RoleType.FINANCE_ADMIN,
  )
  async createRefundRequest(
    @Param('id') orderId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; refund: RefundDto }> {
    const parsed = CreateRefundRequestSchema.safeParse({ ...(body as object), orderId });
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid refund payload',
        details: parsed.error.issues,
      });
    }

    const refund = await this.refundsService.createRefundRequest({
      orderId,
      amountPaise: parsed.data.amountPaise,
      reasonCode: parsed.data.reasonCode,
      approvalNotes: parsed.data.approvalNotes,
      requestedByUser: user,
    });

    return { status: 'ok', refund };
  }

  // =========================================================================
  // OPERATIONS / FINANCE REFUND MANAGEMENT
  // =========================================================================

  @Get('v1/ops/refunds')
  @Roles(
    RoleType.ADMIN_OPS,
    RoleType.SUPER_ADMIN,
    RoleType.FINANCE_ADMIN,
    RoleType.SUPPORT_AGENT,
    RoleType.SUPPORT_SUPERVISOR,
  )
  async listRefunds(
    @Query('status') status?: string,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string,
  ): Promise<{ status: string; refunds: RefundDto[]; total: number }> {
    const result = await this.refundsService.listRefunds({
      status,
      limit: limitStr ? parseInt(limitStr, 10) : 20,
      offset: offsetStr ? parseInt(offsetStr, 10) : 0,
    });

    return {
      status: 'ok',
      refunds: result.refunds,
      total: result.total,
    };
  }

  @Get('v1/ops/refunds/:id')
  @Roles(
    RoleType.ADMIN_OPS,
    RoleType.SUPER_ADMIN,
    RoleType.FINANCE_ADMIN,
    RoleType.SUPPORT_AGENT,
    RoleType.SUPPORT_SUPERVISOR,
  )
  async getRefund(
    @Param('id') refundId: string,
  ): Promise<{ status: string; refund: RefundDto }> {
    const refund = await this.refundsService.getRefund(refundId);
    return { status: 'ok', refund };
  }

  @Post('v1/ops/refunds/:id/approve')
  @Roles(
    RoleType.SUPER_ADMIN,
    RoleType.FINANCE_ADMIN,
    RoleType.SUPPORT_SUPERVISOR,
    RoleType.FINANCE_APPROVER,
  )
  async approveRefund(
    @Param('id') refundId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; refund: RefundDto }> {
    const parsed = ApproveRefundSchema.safeParse(body || {});
    const refund = await this.refundsService.approveRefund(
      refundId,
      user,
      parsed.success ? parsed.data.approvalNotes : undefined,
    );

    return { status: 'ok', refund };
  }

  @Post('v1/ops/refunds/:id/reject')
  @Roles(
    RoleType.SUPER_ADMIN,
    RoleType.FINANCE_ADMIN,
    RoleType.SUPPORT_SUPERVISOR,
    RoleType.FINANCE_APPROVER,
  )
  async rejectRefund(
    @Param('id') refundId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; refund: RefundDto }> {
    const parsed = RejectRefundSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Rejection reason is required',
        details: parsed.error.issues,
      });
    }

    const refund = await this.refundsService.rejectRefund(
      refundId,
      user,
      parsed.data.rejectionReason,
    );

    return { status: 'ok', refund };
  }
}
