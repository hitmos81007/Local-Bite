export interface RouteResult {
  distanceMeters: number;
  durationSeconds: number;
  polyline?: string;
  provider: 'google_maps' | 'geospatial_fallback';
  isRouteAware: boolean;
}

export interface RoutingProvider {
  calculateRoute(
    origin: { latitude: number; longitude: number },
    destination: { latitude: number; longitude: number },
  ): Promise<RouteResult>;
}
