import { GeospatialHelper } from './geospatial.helper';
import { PrismaService } from './prisma.service';

describe('GeospatialHelper', () => {
  let helper: GeospatialHelper;
  let mockPrisma: Partial<PrismaService>;

  beforeEach(() => {
    mockPrisma = {
      $queryRaw: jest.fn(),
    };
    helper = new GeospatialHelper(mockPrisma as PrismaService);
  });

  describe('calculateHaversineDistanceKm', () => {
    it('returns 0 km for identical coordinates', () => {
      const dist = GeospatialHelper.calculateHaversineDistanceKm(
        12.9352,
        77.6245,
        12.9352,
        77.6245,
      );
      expect(dist).toBe(0);
    });

    it('accurately calculates approximate spherical distance between Koramangala and Indiranagar', () => {
      // Koramangala 4th Block: (12.9352, 77.6245)
      // Indiranagar 100ft Rd: (12.9719, 77.6412)
      // Straight line distance is approximately 4.4 km
      const dist = GeospatialHelper.calculateHaversineDistanceKm(
        12.9352,
        77.6245,
        12.9719,
        77.6412,
      );
      expect(dist).toBeGreaterThan(4.0);
      expect(dist).toBeLessThan(4.8);
    });

    it('correctly calculates small distance within a neighborhood (~200m)', () => {
      // 2 points ~200 meters apart in Koramangala
      const dist = GeospatialHelper.calculateHaversineDistanceKm(12.9348, 77.62, 12.936, 77.6215);
      expect(dist).toBeGreaterThan(0.15);
      expect(dist).toBeLessThan(0.3);
    });
  });

  describe('findNearbyOutlets', () => {
    it('delegates to parameterized $queryRaw with radius and coordinates', async () => {
      const mockResults = [
        {
          id: 'out-1',
          name: 'Anand Chaat',
          pickup_address: 'Koramangala 5th Block',
          latitude: 12.9348,
          longitude: 77.62,
          distance_meters: 150,
        },
      ];
      (mockPrisma.$queryRaw as jest.Mock).mockResolvedValue(mockResults);

      const results = await helper.findNearbyOutlets(12.935, 77.624, 3000);
      expect(results).toEqual(mockResults);
      expect(mockPrisma.$queryRaw).toHaveBeenCalled();
    });
  });
});
