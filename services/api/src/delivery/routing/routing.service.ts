import { Injectable, Logger } from '@nestjs/common';
import { RoutingProvider, RouteResult } from './routing-provider.interface';
import { calculateHaversineDistanceKm } from '../../database/geospatial.helper';

@Injectable()
export class RoutingService implements RoutingProvider {
  private readonly logger = new Logger(RoutingService.name);
  private readonly apiKey = process.env.GOOGLE_MAPS_API_KEY;

  async calculateRoute(
    origin: { latitude: number; longitude: number },
    destination: { latitude: number; longitude: number },
  ): Promise<RouteResult> {
    // 1. If Google Maps API Key is configured and not a placeholder, route through Google Maps Directions API
    if (this.apiKey && this.apiKey !== 'test-key' && !this.apiKey.startsWith('mock-')) {
      try {
        const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.latitude},${origin.longitude}&destination=${destination.latitude},${destination.longitude}&mode=driving&key=${this.apiKey}`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.status === 'OK' && data.routes && data.routes.length > 0) {
          const leg = data.routes[0].legs[0];
          return {
            distanceMeters: leg.distance.value,
            durationSeconds: leg.duration.value,
            polyline: data.routes[0].overview_polyline?.points,
            provider: 'google_maps',
            isRouteAware: true,
          };
        }
      } catch (err) {
        this.logger.warn(
          `Google Maps routing failed, falling back to geospatial estimation: ${err}`,
        );
      }
    }

    // 2. Geospatial Haversine Fallback (truthfully documented, not mislabeled as road ETA)
    const distanceKm = calculateHaversineDistanceKm(
      origin.latitude,
      origin.longitude,
      destination.latitude,
      destination.longitude,
    );
    const distanceMeters = Math.round(distanceKm * 1000);
    // Urban estimation: 18 km/h in dense Indian city traffic (~5 m/s)
    const estimatedSeconds = Math.round(distanceMeters / 5);

    return {
      distanceMeters,
      durationSeconds: estimatedSeconds,
      provider: 'geospatial_fallback',
      isRouteAware: false,
    };
  }
}
