import type { LatLon } from '@/features/site-maps';

const EARTH_RADIUS_M = 6_371_008.8;

// The public position is rounded to two decimals: the house is at most about 700 m from it (0.005° of latitude and of longitude
// at the latitudes of Italy), so a ring of 1 km always contains it without pointing at a street.
export const APPROXIMATE_RADIUS_M = 1000;

export type LngLat = [lng: number, lat: number];

export interface AreaFeature {
  type: 'Feature';
  properties: Record<string, never>;
  geometry: { type: 'Polygon'; coordinates: LngLat[][] };
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

export function destinationPoint(from: LatLon, bearingDeg: number, distanceM: number): LngLat {
  const angular = distanceM / EARTH_RADIUS_M;
  const bearing = toRadians(bearingDeg);
  const lat1 = toRadians(from.lat);
  const lon1 = toRadians(from.lon);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(bearing));
  const lon2 = lon1 + Math.atan2(Math.sin(bearing) * Math.sin(angular) * Math.cos(lat1), Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2));
  return [((toDegrees(lon2) + 540) % 360) - 180, toDegrees(lat2)];
}

export function approximateArea(center: LatLon, radiusM = APPROXIMATE_RADIUS_M, steps = 72): AreaFeature {
  const ring = Array.from({ length: steps }, (_, index) => destinationPoint(center, (index * 360) / steps, radiusM));
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] } };
}

export function approximateAreaBounds(center: LatLon, radiusM = APPROXIMATE_RADIUS_M): [LngLat, LngLat] {
  const [, north] = destinationPoint(center, 0, radiusM);
  const [east] = destinationPoint(center, 90, radiusM);
  const [, south] = destinationPoint(center, 180, radiusM);
  const [west] = destinationPoint(center, 270, radiusM);
  return [
    [west, south],
    [east, north],
  ];
}
