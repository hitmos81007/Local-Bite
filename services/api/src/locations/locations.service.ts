import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { GeospatialHelper } from '../database/geospatial.helper';
import {
  ServiceabilityResponseDto,
  PilotAreaDto,
} from '@localbite/shared-types';

export const BANGALORE_PILOT_AREAS: PilotAreaDto[] = [
  {
    id: 'pilot-koramangala',
    name: 'Koramangala 5th Block',
    locality: 'Koramangala',
    city: 'Bengaluru',
    centerLat: 12.9352,
    centerLng: 77.6245,
    description: 'Bustling food street cluster with iconic chaats, rolls and filter coffee.',
    isServiceable: true,
  },
  {
    id: 'pilot-indiranagar',
    name: 'Indiranagar 100ft Road',
    locality: 'Indiranagar',
    city: 'Bengaluru',
    centerLat: 12.9719,
    centerLng: 77.6412,
    description: 'Premier food hub with artisanal street snacks, momos and quick bites.',
    isServiceable: true,
  },
  {
    id: 'pilot-hsr',
    name: 'HSR Layout Sector 1',
    locality: 'HSR Layout',
    city: 'Bengaluru',
    centerLat: 12.9121,
    centerLng: 77.6446,
    description: 'High-density residential and tech cluster with authentic tiffins.',
    isServiceable: true,
  },
  {
    id: 'pilot-jayanagar',
    name: 'Jayanagar 4th Block',
    locality: 'Jayanagar',
    city: 'Bengaluru',
    centerLat: 12.9299,
    centerLng: 77.5826,
    description: 'Heritage street eats, famous South Indian dosas, idlis and filter coffee.',
    isServiceable: true,
  },
  {
    id: 'pilot-malleshwaram',
    name: 'Malleshwaram 8th Cross',
    locality: 'Malleshwaram',
    city: 'Bengaluru',
    centerLat: 13.0031,
    centerLng: 77.5703,
    description: 'Classic Bangalore old-world tiffin and street-side sweet stalls.',
    isServiceable: true,
  },
];

@Injectable()
export class LocationsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Determine serviceability for coordinates.
   * Checks active service zones and active approved outlet delivery radii.
   */
  async checkServiceability(lat: number, lng: number): Promise<ServiceabilityResponseDto> {
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new BadRequestException({
        code: 'INVALID_COORDINATES',
        message: 'Latitude must be between -90 and 90, and longitude between -180 and 180',
      });
    }

    // 1. Fetch active service zones
    const activeZones = await this.prisma.serviceZone.findMany({
      where: { active: true },
    });

    let matchedZone: (typeof activeZones)[0] | null = null;
    let shortestZoneDistanceKm = Infinity;

    for (const zone of activeZones) {
      const distanceKm = GeospatialHelper.calculateHaversineDistanceKm(
        lat,
        lng,
        zone.centerLat,
        zone.centerLng,
      );
      const zoneRadiusKm = zone.radiusMeters / 1000;

      if (distanceKm <= zoneRadiusKm && distanceKm < shortestZoneDistanceKm) {
        matchedZone = zone;
        shortestZoneDistanceKm = distanceKm;
      }
    }

    // 2. Query eligible active verified outlets whose serviceRadius covers this coordinate
    const approvedOutlets = await this.prisma.outlet.findMany({
      where: {
        isActive: true,
        verificationState: 'VERIFIED',
        vendor: {
          status: 'APPROVED',
          onboardingStatus: 'APPROVED',
        },
      },
      select: {
        id: true,
        latitude: true,
        longitude: true,
        serviceRadiusKmCap: true,
      },
    });

    let eligibleOutletsCount = 0;
    for (const outlet of approvedOutlets) {
      const distKm = GeospatialHelper.calculateHaversineDistanceKm(
        lat,
        lng,
        outlet.latitude,
        outlet.longitude,
      );
      const radiusCap = outlet.serviceRadiusKmCap || 5.0;
      if (distKm <= radiusCap) {
        eligibleOutletsCount++;
      }
    }

    // 3. Fallback check for pilot areas within reasonable proximity (<= 6 km)
    let matchedPilotArea: PilotAreaDto | null = null;
    for (const pilot of BANGALORE_PILOT_AREAS) {
      const pilotDist = GeospatialHelper.calculateHaversineDistanceKm(
        lat,
        lng,
        pilot.centerLat,
        pilot.centerLng,
      );
      if (pilotDist <= 6.0) {
        matchedPilotArea = pilot;
        break;
      }
    }

    const isServiceable =
      matchedZone !== null || eligibleOutletsCount > 0 || matchedPilotArea !== null;

    let message = 'LocalBite does not currently serve this location.';
    if (isServiceable) {
      if (matchedZone) {
        message = `Delivering in ${matchedZone.name}`;
      } else if (matchedPilotArea) {
        message = `Delivering in ${matchedPilotArea.name}, ${matchedPilotArea.city}`;
      } else {
        message = `Delivering from ${eligibleOutletsCount} nearby street food stall(s)`;
      }
    }

    return {
      isServiceable,
      latitude: lat,
      longitude: lng,
      serviceZoneId: matchedZone ? matchedZone.id : matchedPilotArea ? matchedPilotArea.id : null,
      serviceZoneName: matchedZone
        ? matchedZone.name
        : matchedPilotArea
          ? `${matchedPilotArea.name}, ${matchedPilotArea.city}`
          : null,
      maxDeliveryMinutes: matchedZone ? matchedZone.maxDeliveryMinutes : 25,
      message,
      eligibleOutletsCount,
    };
  }

  /**
   * Return configured pilot areas for manual location selection
   */
  getPilotAreas(): PilotAreaDto[] {
    return BANGALORE_PILOT_AREAS;
  }

  /**
   * Return safe public client configuration
   */
  getPublicConfig() {
    return {
      appName: 'LocalBite',
      tagline: "Your city's famous bites, delivered.",
      version: '0.1.0',
      currency: 'INR',
      currencyUnit: 'paise',
      defaultPilotArea: BANGALORE_PILOT_AREAS[0],
      supportedCities: ['Bengaluru'],
      features: {
        guestBrowsing: true,
        singleOutletCart: true,
        dishCustomization: true,
        liveDiscounts: false,
      },
    };
  }
}
