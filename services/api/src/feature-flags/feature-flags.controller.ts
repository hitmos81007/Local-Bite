import {
  Controller,
  Get,
  Put,
  Body,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { FeatureFlagsService } from './feature-flags.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RoleType, AuthenticatedUser, FeatureFlagDto } from '@localbite/shared-types';
import { UpdateFeatureFlagSchema } from '@localbite/shared-validation';

@Controller('v1/admin/feature-flags')
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class FeatureFlagsController {
  constructor(private readonly featureFlagsService: FeatureFlagsService) {}

  @Get()
  @Roles(RoleType.SUPER_ADMIN, RoleType.ADMIN_OPS, RoleType.FINANCE_ADMIN)
  async getFeatureFlags(): Promise<{ flags: FeatureFlagDto[] }> {
    const flags = await this.featureFlagsService.getAllFlags();
    return { flags };
  }

  @Put()
  @Roles(RoleType.SUPER_ADMIN)
  async updateFeatureFlag(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ flag: FeatureFlagDto }> {
    const parsed = UpdateFeatureFlagSchema.safeParse(body);
    if (!parsed.success) {
      throw new ForbiddenException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid feature flag payload',
        details: parsed.error.issues,
      });
    }

    const { key, enabled, configuration } = parsed.data;
    const flag = await this.featureFlagsService.setFlag(
      key,
      enabled,
      configuration,
      user.id,
      user.roles[0]?.role || 'super_admin',
    );

    return { flag };
  }
}
