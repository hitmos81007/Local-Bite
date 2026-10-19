import { HealthController } from './health.controller';
import { DatabaseHealthService } from '../database/database-health.service';
import { FinancialSafetyService } from '../config/financial-safety.service';
import { Response } from 'express';

describe('HealthController', () => {
  let controller: HealthController;
  let mockDbHealth: Partial<DatabaseHealthService>;
  let safetyService: FinancialSafetyService;

  beforeEach(() => {
    mockDbHealth = {
      checkHealth: jest.fn().mockResolvedValue({
        status: 'healthy',
        databaseConnected: true,
        postgisInstalled: true,
        postgisVersion: '3.4.2',
        latencyMs: 5,
      }),
    };
    safetyService = new FinancialSafetyService();
    controller = new HealthController(
      mockDbHealth as DatabaseHealthService,
      safetyService,
    );
  });

  it('returns valid healthcheck payload with status ok', () => {
    const res = controller.getHealth();
    expect(res.status).toBe('ok');
    expect(res.service).toBe('localbite-api');
    expect(res.version).toBe('0.1.0');
    expect(res.timestamp).toBeDefined();
    expect(new Date(res.timestamp).getTime()).not.toBeNaN();
  });

  it('returns liveness probe status alive', () => {
    const res = controller.getLiveness();
    expect(res.status).toBe('alive');
    expect(res.timestamp).toBeDefined();
  });

  it('returns readiness probe HTTP 200 when database is connected', async () => {
    const jsonMock = jest.fn();
    const statusMock = jest.fn().mockReturnValue({ json: jsonMock });
    const resMock = { status: statusMock } as unknown as Response;

    await controller.getReadiness(resMock);

    expect(statusMock).toHaveBeenCalledWith(200);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'ready',
        service: 'localbite-api',
      }),
    );
  });

  it('returns readiness probe HTTP 503 when database is disconnected', async () => {
    mockDbHealth.checkHealth = jest.fn().mockResolvedValue({
      status: 'unhealthy',
      databaseConnected: false,
      postgisInstalled: false,
    });

    const jsonMock = jest.fn();
    const statusMock = jest.fn().mockReturnValue({ json: jsonMock });
    const resMock = { status: statusMock } as unknown as Response;

    await controller.getReadiness(resMock);

    expect(statusMock).toHaveBeenCalledWith(503);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'not_ready',
      }),
    );
  });

  it('returns version and safety gates information', () => {
    const version = controller.getVersion();
    expect(version.service).toBe('localbite-api');
    expect(version.version).toBe('0.1.0');
    expect(version.financialSafety).toBeDefined();
    expect(version.financialSafety.paymentsLiveEnabled).toBe(false);
  });

  it('returns database readiness health status', async () => {
    const dbRes = await controller.getDatabaseHealth();
    expect(dbRes.status).toBe('healthy');
    expect(dbRes.databaseConnected).toBe(true);
    expect(dbRes.postgisInstalled).toBe(true);
    expect(dbRes.postgisVersion).toBe('3.4.2');
  });
});
