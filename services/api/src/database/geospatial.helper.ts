import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

export interface NearbyOutletResult {
  id: string;
  name: string;
  pickup_address: string;
  latitude: number;
  longitude: number;
  distance_meters: number;
}

@Injectable()
export class GeospatialHelper {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Finds active and unpaused outlets within a specified radius (in meters) of a geographic point.
   * Uses PostGIS ST_DWithin and ST_Distance over indexed geography columns.
   */
  async findNearbyOutlets(
    latitude: number,
    longitude: number,
    radiusMeters: number,
  ): Promise<NearbyOutletResult[]> {
    return this.prisma.$queryRaw<NearbyOutletResult[]>`
      SELECT 
        id,
        name,
        pickup_address,
        latitude,
        longitude,
        ROUND(ST_Distance(
          pickup_geog,
          ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography
        )) AS distance_meters
      FROM outlets
      WHERE 
        is_active = true 
        AND is_paused = false
        AND ST_DWithin(
          pickup_geog,
          ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
          ${radiusMeters}
        )
      ORDER BY distance_meters ASC
      LIMIT 50;
    `;
  }

  /**
   * Finds outlets located inside a polygonal service zone using PostGIS ST_Contains / ST_Within.
   */
  async findOutletsInZone(zoneId: string): Promise<Array<{ id: string; name: string }>> {
    return this.prisma.$queryRaw<Array<{ id: string; name: string }>>`
      SELECT o.id, o.name
      FROM outlets o
      JOIN service_zones z ON z.id = ${zoneId}::uuid
      WHERE 
        o.is_active = true
        AND ST_DWithin(
          o.pickup_geog,
          ST_SetSRID(ST_MakePoint(z.center_lng, z.center_lat), 4326)::geography,
          z.radius_meters
        );
    `;
  }

  /**
   * Calculates straight-line geographic spherical distance (in kilometers) between two coordinates
   * using the Haversine formula.
   *
   * IMPORTANT: This represents geographic line-of-sight distance, NOT actual road route distance
   * or traffic-aware travel time. Road routing and ETAs are handled by navigation routing services.
   */
  static calculateHaversineDistanceKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const toRadians = (deg: number) => (deg * Math.PI) / 180;
    const earthRadiusKm = 6371;

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((earthRadiusKm * c).toFixed(3));
  }
}

export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  return GeospatialHelper.calculateHaversineDistanceKm(lat1, lon1, lat2, lon2);
}

