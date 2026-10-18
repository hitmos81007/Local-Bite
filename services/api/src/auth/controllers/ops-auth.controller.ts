import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { AuthService } from '../auth.service';
import { PrismaService } from '../../database/prisma.service';
import { FirebaseAuthGuard } from '../guards/firebase-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';
import { RoleType, AuthenticatedUser } from '@localbite/shared-types';
import { RiderReviewDto, UserStatusUpdateDto } from '../dto/auth-ops.dto';
import { RiderReviewRequestSchema, UserStatusUpdateSchema } from '@localbite/shared-validation';

@Controller('v1/ops')
@UseGuards(FirebaseAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN_OPS, RoleType.SUPER_ADMIN)
export class OpsAuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Retrieves platform audit logs with pagination for administrators.
   */
  @Get('audit-logs')
  async getAuditLogs(
    @Query('limit') limitStr?: string,
    @Query('resourceType') resourceType?: string,
  ) {
    const limit = Math.min(Math.max(parseInt(limitStr || '50', 10), 1), 100);

    const logs = await this.prisma.auditLog.findMany({
      where: resourceType ? { resourceType } : undefined,
      orderBy: { occurredAt: 'desc' },
      take: limit,
      include: {
        actorUser: {
          select: { id: true, displayName: true, email: true },
        },
      },
    });

    return {
      status: 'ok',
      count: logs.length,
      logs: logs.map((log) => ({
        id: log.id,
        actor_user_id: log.actorUserId,
        actor_name: log.actorUser?.displayName || 'System / Anonymous',
        actor_role: log.actorRole,
        action: log.action,
        resource_type: log.resourceType,
        resource_id: log.resourceId,
        diff: log.redactedDiff,
        request_id: log.requestId,
        occurred_at: log.occurredAt.toISOString(),
      })),
    };
  }

  /**
   * Returns list of riders pending operations review.
   */
  @Get('riders/pending')
  async getPendingRiders() {
    const riders = await this.prisma.rider.findMany({
      where: { onboardingStatus: 'PENDING' },
      include: {
        user: { select: { id: true, displayName: true, phoneE164: true, email: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    return {
      status: 'ok',
      count: riders.length,
      riders: riders.map((r) => ({
        id: r.id,
        user_id: r.userId,
        name: r.user.displayName,
        phone: r.user.phoneE164,
        vehicle_type: r.vehicleType,
        applied_at: r.createdAt.toISOString(),
        status: r.onboardingStatus.toLowerCase(),
      })),
    };
  }

  /**
   * Administrative decision on a rider onboarding application.
   */
  @Post('riders/:id/review')
  async reviewRider(
    @Param('id') riderId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: RiderReviewDto,
  ) {
    const parsed = RiderReviewRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: parsed.error.errors.map((e: { message: string }) => e.message).join('; '),
      });
    }

    const result = await this.authService.reviewRider(riderId, actor, parsed.data);
    return {
      status: 'ok',
      rider: result,
    };
  }

  /**
   * Administrative action: Suspend or activate a user account.
   */
  @Post('users/:id/status')
  async updateUserStatus(
    @Param('id') targetUserId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: UserStatusUpdateDto,
  ) {
    const parsed = UserStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: parsed.error.errors.map((e: { message: string }) => e.message).join('; '),
      });
    }

    const result = await this.authService.updateUserStatus(targetUserId, actor, parsed.data);
    return {
      status: 'ok',
      user: result,
    };
  }
}
