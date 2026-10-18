import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from './prisma.service';

export interface DatabaseHealthStatus {
  status: 'healthy' | 'unhealthy' | 'degraded';
  databaseConnected: boolean;
  postgisInstalled: boolean;
  postgisVersion?: string;
  latencyMs?: number;
  error?: string;
}

@Injectable()
export class DatabaseHealthService {
  private readonly logger = new Logger(DatabaseHealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  async checkHealth(): Promise<DatabaseHealthStatus> {
    const start = Date.now();
    try {
      // 1. Basic ping
      await this.prisma.$queryRaw`SELECT 1`;

      // 2. PostGIS version check
      let postgisInstalled = false;
      let postgisVersion: string | undefined;

      try {
        const result = await this.prisma.$queryRaw<
          Array<{ postgis_version: string }>
        >`SELECT PostGIS_Version() as postgis_version`;
        if (result && result.length > 0) {
          postgisInstalled = true;
          postgisVersion = result[0].postgis_version;
        }
      } catch (postgisErr: unknown) {
        this.logger.warn(
          `PostGIS check failed: ${postgisErr instanceof Error ? postgisErr.message : String(postgisErr)}`,
        );
      }

      const latencyMs = Date.now() - start;

      return {
        status: postgisInstalled ? 'healthy' : 'degraded',
        databaseConnected: true,
        postgisInstalled,
        postgisVersion,
        latencyMs,
      };
    } catch (err: unknown) {
      const latencyMs = Date.now() - start;
      const error = err instanceof Error ? err.message : String(err);
      return {
        status: 'unhealthy',
        databaseConnected: false,
        postgisInstalled: false,
        latencyMs,
        error,
      };
    }
  }
}
