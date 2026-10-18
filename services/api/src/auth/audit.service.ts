import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

export interface AuditLogParams {
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  diff?: Record<string, unknown> | null;
  requestId?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Persists an auditable event with sanitized payload.
   */
  async logEvent(params: AuditLogParams): Promise<void> {
    try {
      const sanitizedDiff = this.redactSensitiveData(params.diff || {});

      await this.prisma.auditLog.create({
        data: {
          actorUserId: params.actorUserId || null,
          actorRole: params.actorRole || null,
          action: params.action,
          resourceType: params.resourceType,
          resourceId: params.resourceId || null,
          redactedDiff: sanitizedDiff as any,
          requestId: params.requestId || null,
        },
      });

      this.logger.log(
        `[AUDIT] Action: ${params.action} | Actor: ${params.actorUserId || 'anonymous'} | Resource: ${params.resourceType}:${params.resourceId || 'global'}`,
      );
    } catch (err: unknown) {
      // Never let an audit logging failure crash the main application, but log loudly
      this.logger.error(`Failed to persist audit log: ${(err as Error).message}`);
    }
  }

  private redactSensitiveData(data: Record<string, unknown>): Record<string, unknown> {
    const sensitiveKeys = ['password', 'token', 'secret', 'key', 'otp', 'card', 'cvv', 'auth'];
    const redacted: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(data)) {
      const lowerKey = key.toLowerCase();
      if (sensitiveKeys.some((s) => lowerKey.includes(s))) {
        redacted[key] = '[REDACTED]';
      } else if (value && typeof value === 'object' && !Array.isArray(value)) {
        redacted[key] = this.redactSensitiveData(value as Record<string, unknown>);
      } else {
        redacted[key] = value;
      }
    }

    return redacted;
  }
}
