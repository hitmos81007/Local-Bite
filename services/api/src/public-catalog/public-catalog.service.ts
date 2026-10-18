import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { formatPaiseToInr, VegKind } from '@localbite/shared-types';

export interface DiscoverOutletsQuery {
  lat?: number;
  lng?: number;
  radius_km?: number;
  search?: string;
  query?: string;
  cuisine?: string;
  veg_only?: boolean;
  open_now?: boolean;
  sort?: 'distance' | 'prep_time' | 'name';
}

export interface SearchCatalogQuery {
  search?: string;
  query?: string;
  lat?: number;
  lng?: number;
  radius_km?: number;
  cuisine?: string;
  veg_only?: boolean;
  open_now?: boolean;
}

@Injectable()
export class PublicCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Search and list approved, active outlets within geographical radius
   */
  async discoverOutlets(query: DiscoverOutletsQuery) {
    const radiusKm = query.radius_km || 10;
    const searchTerm = (query.search || query.query || '').trim();

    // Filter strictly for verified, active outlets belonging to approved vendors
    const outlets = await this.prisma.outlet.findMany({
      where: {
        isActive: true,
        verificationState: 'VERIFIED',
        vendor: {
          status: 'APPROVED',
          onboardingStatus: 'APPROVED',
          ...(query.cuisine && query.cuisine.trim()
            ? { primaryCuisine: { contains: query.cuisine.trim(), mode: 'insensitive' } }
            : {}),
        },
        ...(query.open_now ? { isPaused: false } : {}),
        ...(searchTerm
          ? {
              OR: [
                { name: { contains: searchTerm, mode: 'insensitive' } },
                { description: { contains: searchTerm, mode: 'insensitive' } },
                { vendor: { displayName: { contains: searchTerm, mode: 'insensitive' } } },
                { vendor: { primaryCuisine: { contains: searchTerm, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        vendor: {
          select: {
            id: true,
            displayName: true,
            primaryCuisine: true,
            logoObjectKey: true,
            operatingCity: true,
            entityType: true,
            fssaiLicenseNumber: true,
          },
        },
      },
      take: 50,
    });

    // Calculate approximate distance if customer coordinates provided
    const userLat = query.lat;
    const userLng = query.lng;

    let filtered = outlets
      .map((outlet) => {
        let distanceKm: number | null = null;
        if (userLat !== undefined && userLng !== undefined) {
          distanceKm = this.calculateHaversineDistanceKm(
            userLat,
            userLng,
            outlet.latitude,
            outlet.longitude,
          );
        }

        return {
          id: outlet.id,
          vendorId: outlet.vendorId,
          name: outlet.name,
          vendorDisplayName: outlet.vendor.displayName,
          entityType: outlet.vendor.entityType,
          cuisine: outlet.vendor.primaryCuisine,
          logoUrl: outlet.vendor.logoObjectKey
            ? `/v1/media/${outlet.vendor.logoObjectKey}`
            : null,
          pickupAddress: outlet.pickupAddress,
          outletType: outlet.outletType,
          currentServingLocation: outlet.currentServingLocation,
          latitude: outlet.latitude,
          longitude: outlet.longitude,
          prepMinutes: outlet.prepMinutes,
          isPaused: outlet.isPaused,
          distanceKm: distanceKm !== null ? Math.round(distanceKm * 10) / 10 : null,
          serviceRadiusKm: outlet.serviceRadiusKmCap,
          fssaiLicenseNumber: outlet.vendor.fssaiLicenseNumber,
        };
      })
      .filter((outlet) => {
        if (outlet.distanceKm !== null && outlet.distanceKm > (outlet.serviceRadiusKm || radiusKm)) {
          return false;
        }
        return true;
      });

    // Sort outlets if requested
    if (query.sort === 'distance') {
      filtered = filtered.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    } else if (query.sort === 'prep_time') {
      filtered = filtered.sort((a, b) => a.prepMinutes - b.prepMinutes);
    } else if (query.sort === 'name') {
      filtered = filtered.sort((a, b) => a.name.localeCompare(b.name));
    }

    return filtered;
  }

  /**
   * Search dishes and outlets across published catalogs
   */
  async searchCatalog(query: SearchCatalogQuery) {
    const searchTerm = (query.search || query.query || '').trim();
    const userLat = query.lat;
    const userLng = query.lng;
    const radiusKm = query.radius_km || 10;

    // 1. Search matching outlets
    const matchingOutlets = await this.discoverOutlets({
      search: searchTerm,
      lat: userLat,
      lng: userLng,
      radius_km: radiusKm,
      cuisine: query.cuisine,
      open_now: query.open_now,
    });

    // 2. Search matching dishes
    const items = await this.prisma.menuItem.findMany({
      where: {
        isArchived: false,
        ...(searchTerm
          ? {
              OR: [
                { name: { contains: searchTerm, mode: 'insensitive' } },
                { description: { contains: searchTerm, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(query.veg_only ? { vegKind: 'VEG' } : {}),
        outlet: {
          isActive: true,
          verificationState: 'VERIFIED',
          vendor: {
            status: 'APPROVED',
            onboardingStatus: 'APPROVED',
            ...(query.cuisine && query.cuisine.trim()
              ? { primaryCuisine: { contains: query.cuisine.trim(), mode: 'insensitive' } }
              : {}),
          },
          ...(query.open_now ? { isPaused: false } : {}),
        },
      },
      include: {
        outlet: {
          include: {
            vendor: {
              select: {
                id: true,
                displayName: true,
                primaryCuisine: true,
              },
            },
          },
        },
      },
      take: 60,
    });

    const matchingDishes = items
      .map((item) => {
        let distanceKm: number | null = null;
        if (userLat !== undefined && userLng !== undefined) {
          distanceKm = this.calculateHaversineDistanceKm(
            userLat,
            userLng,
            item.outlet.latitude,
            item.outlet.longitude,
          );
        }

        const pricePaise = Number(item.basePricePaise);
        const vegKind = item.vegKind.toLowerCase() as VegKind;

        return {
          id: item.id,
          name: item.name,
          description: item.description,
          basePricePaise: pricePaise,
          formattedPrice: formatPaiseToInr(pricePaise),
          vegKind,
          available: item.available,
          imageUrl: item.imageObjectKey ? `/v1/media/${item.imageObjectKey}` : null,
          outletId: item.outletId,
          outletName: item.outlet.name,
          vendorDisplayName: item.outlet.vendor.displayName,
          cuisine: item.outlet.vendor.primaryCuisine,
          isPaused: item.outlet.isPaused,
          distanceKm: distanceKm !== null ? Math.round(distanceKm * 10) / 10 : null,
          preparationMinutes: item.preparationMinutes,
          serviceRadiusKm: item.outlet.serviceRadiusKmCap,
        };
      })
      .filter((dish) => {
        if (dish.distanceKm !== null && dish.distanceKm > (dish.serviceRadiusKm || radiusKm)) {
          return false;
        }
        return true;
      });

    return {
      outlets: matchingOutlets,
      dishes: matchingDishes,
    };
  }

  /**
   * Get single public outlet presentation
   */
  async getPublicOutlet(outletId: string) {
    const outlet = await this.prisma.outlet.findFirst({
      where: {
        id: outletId,
        isActive: true,
        verificationState: 'VERIFIED',
        vendor: {
          status: 'APPROVED',
          onboardingStatus: 'APPROVED',
        },
      },
      include: {
        vendor: {
          select: {
            id: true,
            displayName: true,
            description: true,
            primaryCuisine: true,
            logoObjectKey: true,
            operatingCity: true,
            entityType: true,
            fssaiLicenseNumber: true,
          },
        },
      },
    });

    if (!outlet) {
      throw new NotFoundException({
        code: 'OUTLET_NOT_FOUND',
        message: 'Outlet not found or currently not available for ordering',
      });
    }

    return {
      id: outlet.id,
      vendorId: outlet.vendorId,
      name: outlet.name,
      description: outlet.description,
      vendorDisplayName: outlet.vendor.displayName,
      vendorDescription: outlet.vendor.description,
      cuisine: outlet.vendor.primaryCuisine,
      fssaiLicenseNumber: outlet.vendor.fssaiLicenseNumber,
      logoUrl: outlet.vendor.logoObjectKey
        ? `/v1/media/${outlet.vendor.logoObjectKey}`
        : null,
      pickupAddress: outlet.pickupAddress,
      outletType: outlet.outletType,
      currentServingLocation: outlet.currentServingLocation,
      latitude: outlet.latitude,
      longitude: outlet.longitude,
      prepMinutes: outlet.prepMinutes,
      isPaused: outlet.isPaused,
    };
  }

  /**
   * Get public menu for eligible outlet
   */
  async getPublicMenu(outletId: string) {
    // First ensure outlet is approved and active
    await this.getPublicOutlet(outletId);

    const categories = await this.prisma.menuCategory.findMany({
      where: {
        outletId,
        isActive: true,
      },
      include: {
        items: {
          where: {
            isArchived: false,
          },
          include: {
            optionGroups: {
              include: {
                options: true,
              },
              orderBy: { sortOrder: 'asc' },
            },
          },
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    return categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      description: cat.description,
      items: cat.items.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        basePricePaise: Number(item.basePricePaise),
        vegKind: item.vegKind.toLowerCase(),
        available: item.available,
        imageUrl: item.imageObjectKey ? `/v1/media/${item.imageObjectKey}` : null,
        preparationMinutes: item.preparationMinutes,
        itemVersion: item.itemVersion,
        maxQtyPerOrder: item.maxQtyPerOrder,
        optionGroups: item.optionGroups.map((group) => ({
          id: group.id,
          name: group.name,
          minSelect: group.minSelect,
          maxSelect: group.maxSelect,
          required: group.required,
          options: group.options.map((opt) => ({
            id: opt.id,
            name: opt.name,
            deltaPricePaise: Number(opt.deltaPricePaise),
            available: opt.available,
          })),
        })),
      })),
    }));
  }

  private calculateHaversineDistanceKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371; // Radius of Earth in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
}
