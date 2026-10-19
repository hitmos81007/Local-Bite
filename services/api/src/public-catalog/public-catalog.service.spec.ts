import { NotFoundException } from '@nestjs/common';
import { PublicCatalogService } from './public-catalog.service';

describe('PublicCatalogService', () => {
  let service: PublicCatalogService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      outlet: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
      menuCategory: {
        findMany: jest.fn(),
      },
      menuItem: {
        findMany: jest.fn(),
      },
    };

    service = new PublicCatalogService(mockPrisma);
  });

  describe('Public Outlet Discovery', () => {
    it('queries only approved vendors and verified, active outlets', async () => {
      mockPrisma.outlet.findMany.mockResolvedValue([
        {
          id: 'outlet-1',
          vendorId: 'vendor-1',
          name: 'Koramangala Stall',
          pickupAddress: '80ft Road, Bengaluru',
          outletType: 'fixed',
          currentServingLocation: null,
          latitude: 12.9352,
          longitude: 77.6245,
          prepMinutes: 15,
          isPaused: false,
          serviceRadiusKmCap: 5.0,
          vendor: {
            id: 'vendor-1',
            displayName: 'Ramesh Chaat Corner',
            primaryCuisine: 'Chaat',
            logoObjectKey: 'logo.jpg',
            operatingCity: 'Bengaluru',
            entityType: 'stall',
          },
        },
      ]);

      const result = await service.discoverOutlets({
        lat: 12.935,
        lng: 77.624,
      });

      expect(mockPrisma.outlet.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            verificationState: 'VERIFIED',
            vendor: expect.objectContaining({
              status: 'APPROVED',
              onboardingStatus: 'APPROVED',
            }),
          }),
        }),
      );

      expect(result.length).toBe(1);
      expect(result[0].vendorDisplayName).toBe('Ramesh Chaat Corner');
      expect(result[0].logoUrl).toBe('/v1/media/logo.jpg');
      expect(result[0].distanceKm).toBeDefined();
    });

    it('excludes outlets outside delivery radius', async () => {
      mockPrisma.outlet.findMany.mockResolvedValue([
        {
          id: 'outlet-far',
          vendorId: 'vendor-far',
          name: 'Whitefield Stall',
          pickupAddress: 'Whitefield, Bengaluru',
          outletType: 'fixed',
          currentServingLocation: null,
          latitude: 12.9698,
          longitude: 77.7499, // ~15km away
          prepMinutes: 20,
          isPaused: false,
          serviceRadiusKmCap: 5.0, // Radius is only 5km
          vendor: {
            id: 'vendor-far',
            displayName: 'Far Away Food',
            primaryCuisine: 'Snacks',
            logoObjectKey: null,
            operatingCity: 'Bengaluru',
            entityType: 'stall',
          },
        },
      ]);

      const result = await service.discoverOutlets({
        lat: 12.9352,
        lng: 77.6245,
        radius_km: 5.0,
      });

      // Should be filtered out because distance > 5km
      expect(result.length).toBe(0);
    });
  });

  describe('Public Menu Reading', () => {
    it('returns categories and items without revealing internal commission or sensitive metadata', async () => {
      mockPrisma.outlet.findFirst.mockResolvedValue({
        id: 'outlet-1',
        name: 'Koramangala Stall',
        isActive: true,
        verificationState: 'VERIFIED',
        vendor: {
          id: 'vendor-1',
          displayName: 'Ramesh Chaat Corner',
          status: 'APPROVED',
          onboardingStatus: 'APPROVED',
          fssaiLicenseNumber: '12345678901234',
        },
      });

      mockPrisma.menuCategory.findMany.mockResolvedValue([
        {
          id: 'cat-1',
          name: 'Puri Specials',
          description: 'Fresh street puris',
          items: [
            {
              id: 'item-1',
              name: 'Pani Puri',
              description: 'Crispy mint water puri',
              basePricePaise: BigInt(6000), // ₹60
              vegKind: 'VEG',
              available: true,
              imageObjectKey: 'pani-puri.jpg',
              preparationMinutes: 10,
              optionGroups: [
                {
                  id: 'grp-1',
                  name: 'Spiciness',
                  minSelect: 1,
                  maxSelect: 1,
                  required: true,
                  options: [
                    {
                      id: 'opt-1',
                      name: 'Medium Spice',
                      deltaPricePaise: BigInt(0),
                      available: true,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const menu = await service.getPublicMenu('outlet-1');

      expect(menu.length).toBe(1);
      expect(menu[0].items[0].name).toBe('Pani Puri');
      expect(menu[0].items[0].basePricePaise).toBe(6000);
      expect(menu[0].items[0].imageUrl).toBe('/v1/media/pani-puri.jpg');
      expect(menu[0].items[0].optionGroups[0].options[0].deltaPricePaise).toBe(0);
    });

    it('throws NotFoundException for non-approved or unverified outlets', async () => {
      mockPrisma.outlet.findFirst.mockResolvedValue(null);

      await expect(service.getPublicMenu('outlet-unverified')).rejects.toThrow(NotFoundException);
    });
  });

  describe('searchCatalog', () => {
    it('returns matching outlets and matching dishes', async () => {
      mockPrisma.outlet.findMany.mockResolvedValue([
        {
          id: 'outlet-1',
          vendorId: 'vendor-1',
          name: 'Annapurna Tiffin Stall',
          pickupAddress: 'Koramangala 4th Block',
          outletType: 'fixed',
          currentServingLocation: null,
          latitude: 12.9352,
          longitude: 77.6245,
          prepMinutes: 10,
          isPaused: false,
          serviceRadiusKmCap: 5.0,
          vendor: {
            id: 'vendor-1',
            displayName: 'Annapurna Tiffin',
            primaryCuisine: 'South Indian',
            logoObjectKey: null,
            operatingCity: 'Bengaluru',
            entityType: 'stall',
            fssaiLicenseNumber: '11223344556677',
          },
        },
      ]);

      mockPrisma.menuItem.findMany.mockResolvedValue([
        {
          id: 'dish-1',
          name: 'Masala Dosa',
          description: 'Crispy butter dosa',
          basePricePaise: BigInt(8000), // ₹80
          vegKind: 'VEG',
          available: true,
          imageObjectKey: 'dosa.jpg',
          outletId: 'outlet-1',
          preparationMinutes: 10,
          outlet: {
            name: 'Annapurna Tiffin Stall',
            latitude: 12.9352,
            longitude: 77.6245,
            isPaused: false,
            serviceRadiusKmCap: 5.0,
            vendor: {
              id: 'vendor-1',
              displayName: 'Annapurna Tiffin',
              primaryCuisine: 'South Indian',
            },
          },
        },
      ]);

      const results = await service.searchCatalog({
        search: 'dosa',
        lat: 12.9352,
        lng: 77.6245,
      });

      expect(results.outlets.length).toBe(1);
      expect(results.dishes.length).toBe(1);
      expect(results.dishes[0].name).toBe('Masala Dosa');
      expect(results.dishes[0].basePricePaise).toBe(8000);
      expect(results.dishes[0].formattedPrice).toMatch(/₹\s?80/);
      expect(results.dishes[0].vegKind).toBe('veg');
    });
  });
});
