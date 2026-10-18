import { BadRequestException } from '@nestjs/common';
import { LocationsService, BANGALORE_PILOT_AREAS } from './locations.service';

describe('LocationsService', () => {
  let service: LocationsService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      serviceZone: {
        findMany: jest.fn(),
      },
      outlet: {
        findMany: jest.fn(),
      },
    };

    service = new LocationsService(mockPrisma);
  });

  describe('checkServiceability', () => {
    it('rejects invalid coordinates', async () => {
      await expect(service.checkServiceability(95, 77)).rejects.toThrow(BadRequestException);
      await expect(service.checkServiceability(12, 185)).rejects.toThrow(BadRequestException);
      await expect(service.checkServiceability(NaN, 77)).rejects.toThrow(BadRequestException);
    });

    it('returns isServiceable true when location falls inside active service zone', async () => {
      mockPrisma.serviceZone.findMany.mockResolvedValue([
        {
          id: 'zone-1',
          name: 'Koramangala Prime Zone, Bengaluru',
          centerLat: 12.9352,
          centerLng: 77.6245,
          radiusMeters: 5000,
          active: true,
          maxDeliveryMinutes: 25,
        },
      ]);

      mockPrisma.outlet.findMany.mockResolvedValue([
        {
          id: 'outlet-1',
          latitude: 12.935,
          longitude: 77.624,
          serviceRadiusKmCap: 5.0,
        },
      ]);

      const result = await service.checkServiceability(12.935, 77.624);

      expect(result.isServiceable).toBe(true);
      expect(result.serviceZoneName).toBe('Koramangala Prime Zone, Bengaluru');
      expect(result.maxDeliveryMinutes).toBe(25);
      expect(result.eligibleOutletsCount).toBe(1);
    });

    it('identifies unserviceable location outside any zone or pilot reach', async () => {
      mockPrisma.serviceZone.findMany.mockResolvedValue([]);
      mockPrisma.outlet.findMany.mockResolvedValue([]);

      // Coordinate in the Pacific Ocean (0, 0)
      const result = await service.checkServiceability(0.0, 0.0);

      expect(result.isServiceable).toBe(false);
      expect(result.serviceZoneName).toBeNull();
      expect(result.eligibleOutletsCount).toBe(0);
      expect(result.message).toContain('does not currently serve');
    });

    it('matches pilot areas when near configured Bengaluru pilot zones', async () => {
      mockPrisma.serviceZone.findMany.mockResolvedValue([]);
      mockPrisma.outlet.findMany.mockResolvedValue([]);

      // Very close to Koramangala pilot center
      const result = await service.checkServiceability(12.936, 77.625);

      expect(result.isServiceable).toBe(true);
      expect(result.serviceZoneName).toContain('Koramangala 5th Block');
    });
  });

  describe('getPilotAreas', () => {
    it('returns configured pilot areas', () => {
      const areas = service.getPilotAreas();
      expect(areas.length).toBe(BANGALORE_PILOT_AREAS.length);
      expect(areas[0].locality).toBe('Koramangala');
    });
  });

  describe('getPublicConfig', () => {
    it('returns safe client public config without secrets', () => {
      const config = service.getPublicConfig();
      expect(config.appName).toBe('LocalBite');
      expect(config.currency).toBe('INR');
      expect(config.currencyUnit).toBe('paise');
      expect(config.features.singleOutletCart).toBe(true);
    });
  });
});
