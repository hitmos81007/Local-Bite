import { Controller, Get, Res, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { HealthCheckResponse } from '@localbite/shared-validation';
import { DatabaseHealthService, DatabaseHealthStatus } from '../database/database-health.service';
import { FinancialSafetyService, FinancialSafetyStatus } from '../config/financial-safety.service';

export interface ReadinessProbeResponse {
  status: 'ready' | 'not_ready';
  service: string;
  database: DatabaseHealthStatus;
  timestamp: string;
}

export interface VersionInfoResponse {
  service: string;
  version: string;
  environment: string;
  financialSafety: FinancialSafetyStatus;
  uptimeSeconds: number;
}

@Controller('v1/health')
export class HealthController {
  private readonly startupTime = Date.now();

  constructor(
    private readonly dbHealth: DatabaseHealthService,
    private readonly financialSafety: FinancialSafetyService,
  ) {}

  @Get()
  getHealth(): HealthCheckResponse {
    return {
      status: 'ok',
      service: 'localbite-api',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('live')
  getLiveness(): { status: string; timestamp: string } {
    return {
      status: 'alive',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  async getReadiness(@Res() res: Response): Promise<void> {
    const dbStatus = await this.dbHealth.checkHealth();
    const isReady = dbStatus.databaseConnected;

    const payload: ReadinessProbeResponse = {
      status: isReady ? 'ready' : 'not_ready',
      service: 'localbite-api',
      database: dbStatus,
      timestamp: new Date().toISOString(),
    };

    if (isReady) {
      res.status(HttpStatus.OK).json(payload);
    } else {
      res.status(HttpStatus.SERVICE_UNAVAILABLE).json(payload);
    }
  }

  @Get('version')
  getVersion(): VersionInfoResponse {
    return {
      service: 'localbite-api',
      version: '0.1.0',
      environment: process.env.NODE_ENV || 'development',
      financialSafety: this.financialSafety.getSafetyStatus(),
      uptimeSeconds: Math.floor((Date.now() - this.startupTime) / 1000),
    };
  }

  @Get('db')
  async getDatabaseHealth(): Promise<DatabaseHealthStatus> {
    return this.dbHealth.checkHealth();
  }
}
