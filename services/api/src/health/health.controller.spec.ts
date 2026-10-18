import { HealthController } from './health.controller';
import { DatabaseHealthService } from '../database/database-health.service';

describe('HealthController', () => {
  let controller: HealthController;
  let mockDbHealth: Partial<DatabaseHealthService>;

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
    controller = new HealthController(mockDbHealth as DatabaseHealthService);
  });

  it('returns valid healthcheck payload with status ok', () => {
    const res = controller.getHealth();
    expect(res.status).toBe('ok');
    expect(res.service).toBe('localbite-api');
    expect(res.version).toBe('0.1.0');
    expect(res.timestamp).toBeDefined();
    expect(new Date(res.timestamp).getTime()).not.toBeNaN();
  });

  it('returns database readiness health status', async () => {
    const dbRes = await controller.getDatabaseHealth();
    expect(dbRes.status).toBe('healthy');
    expect(dbRes.databaseConnected).toBe(true);
    expect(dbRes.postgisInstalled).toBe(true);
    expect(dbRes.postgisVersion).toBe('3.4.2');
  });
});
