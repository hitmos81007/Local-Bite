import { Controller, Get } from '@nestjs/common';
import { HealthCheckResponse } from '@localbite/shared-validation';
import { DatabaseHealthService, DatabaseHealthStatus } from '../database/database-health.service';

@Controller('v1/health')
export class HealthController {
  constructor(private readonly dbHealth: DatabaseHealthService) {}

  @Get()
  getHealth(): HealthCheckResponse {
    return {
      status: 'ok',
      service: 'localbite-api',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('db')
  async getDatabaseHealth(): Promise<DatabaseHealthStatus> {
    return this.dbHealth.checkHealth();
  }
}
