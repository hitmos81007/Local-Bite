import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../auth/audit.service';
import { FeatureFlagDto } from '@localbite/shared-types';

@Injectable()
export class FeatureFlagsService {
  private readonly logger = new Logger(FeatureFlagsService.name);

  // In-memory cache with fallback defaults
  private readonly defaultFlags: Record<
    string,
    { enabled: boolean; config: Record<string, unknown> }
  > = {
    checkouts_enabled: { enabled: true, config: {} },
    auto_dispatch_enabled: { enabled: true, config: { max_radius_km: 7.0 } },
    automatic_refund_initiation: { enabled: false, config: { max_auto_amount_paise: 50000 } },
    payout_execution_enabled: { enabled: false, config: { max_batch_amount_paise: 10000000 } },
    promotions_enabled: { enabled: true, config: {} },
    vendor_onboarding_enabled: { enabled: true, config: {} },
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Evaluates a feature flag server-side safely.
   */
  async isEnabled(key: string): Promise<boolean> {
    try {
      const flag = await this.prisma.featureFlag.findUnique({
        where: { key },
      });
      if (flag) {
        return flag.enabled;
      }
    } catch (err: unknown) {
      this.logger.warn(
        `Failed to read feature flag '${key}' from DB, falling back to default: ${(err as Error).message}`,
      );
    }

    return this.defaultFlags[key]?.enabled ?? false;
  }

  /**
   * Retrieves all feature flags for admin view.
   */
  async getAllFlags(): Promise<FeatureFlagDto[]> {
    const dbFlags = await this.prisma.featureFlag.findMany({
      orderBy: { key: 'asc' },
    });

    const flagMap = new Map<string, FeatureFlagDto>();

    // Seed defaults
    for (const [key, val] of Object.entries(this.defaultFlags)) {
      flagMap.set(key, {
        id: `default-${key}`,
        key,
        enabled: val.enabled,
        configurationJson: val.config,
        updatedBy: 'system',
        updatedAt: new Date().toISOString(),
      });
    }

    // Overlay persisted DB flags
    for (const flag of dbFlags) {
      flagMap.set(flag.key, {
        id: flag.id,
        key: flag.key,
        enabled: flag.enabled,
        configurationJson: (flag.configurationJson as Record<string, unknown>) || {},
        updatedBy: flag.updatedBy,
        updatedAt: flag.updatedAt.toISOString(),
      });
    }

    return Array.from(flagMap.values());
  }

  /**
   * Sets feature flag state with audit logging.
   */
  async setFlag(
    key: string,
    enabled: boolean,
    configurationJson: Record<string, unknown>,
    actorUserId: string,
    actorRole: string,
  ): Promise<FeatureFlagDto> {
    const updated = await this.prisma.featureFlag.upsert({
      where: { key },
      create: {
        key,
        enabled,
        configurationJson: configurationJson as any,
        updatedBy: actorUserId,
      },
      update: {
        enabled,
        configurationJson: configurationJson as any,
        updatedBy: actorUserId,
      },
    });

    await this.audit.logEvent({
      actorUserId,
      actorRole,
      action: 'FEATURE_FLAG_UPDATED',
      resourceType: 'feature_flag',
      resourceId: updated.id,
      diff: { key, enabled, configurationJson },
    });

    return {
      id: updated.id,
      key: updated.key,
      enabled: updated.enabled,
      configurationJson: (updated.configurationJson as Record<string, unknown>) || {},
      updatedBy: updated.updatedBy,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }
}
