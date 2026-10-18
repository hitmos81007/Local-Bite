import { DatabaseHealthService } from './database-health.service';
import { PrismaService } from './prisma.service';

describe('DatabaseHealthService', () => {
  let service: DatabaseHealthService;
  let mockPrisma: Partial<PrismaService>;

  beforeEach(() => {
    mockPrisma = {
      $queryRaw: jest.fn(),
    };
    service = new DatabaseHealthService(mockPrisma as PrismaService);
  });

  it('returns healthy status when PostgreSQL and PostGIS respond', async () => {
    (mockPrisma.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([{ '?column?': 1 }]) // SELECT 1
      .mockResolvedValueOnce([{ postgis_version: '3.4.2' }]); // PostGIS_Version()

    const res = await service.checkHealth();
    expect(res.status).toBe('healthy');
    expect(res.databaseConnected).toBe(true);
    expect(res.postgisInstalled).toBe(true);
    expect(res.postgisVersion).toBe('3.4.2');
    expect(res.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('returns degraded status when database is up but PostGIS extension is missing', async () => {
    (mockPrisma.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([{ '?column?': 1 }])
      .mockRejectedValueOnce(new Error('function postgis_version() does not exist'));

    const res = await service.checkHealth();
    expect(res.status).toBe('degraded');
    expect(res.databaseConnected).toBe(true);
    expect(res.postgisInstalled).toBe(false);
  });

  it('returns unhealthy status when database connection fails', async () => {
    (mockPrisma.$queryRaw as jest.Mock).mockRejectedValueOnce(new Error('Connection refused'));

    const res = await service.checkHealth();
    expect(res.status).toBe('unhealthy');
    expect(res.databaseConnected).toBe(false);
    expect(res.error).toContain('Connection refused');
  });
});
