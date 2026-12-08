import type { LatLon } from '@/features/site-maps';

const EARTH_RADIUS_M = 6_371_008.8;

// The public position is rounded to two decimals: the house is at most about 700 m from it (0.005° of latitude and of longitude
// at the latitudes of Italy), so a ring of 1 km always contains it without pointing at a street.
export const APPROXIMATE_RADIUS_M = 1000;

export const FLIGHT_MS = 7000;
export const RETURN_MS = 2500;
export const ORBIT_MS = 90_000;

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface CameraPlan {
  center: GeoPoint & { altitude: number };
  range: number;
  tilt: number;
  heading: number;
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

export function destinationPoint(from: LatLon, bearingDeg: number, distanceM: number): GeoPoint {
  const angular = distanceM / EARTH_RADIUS_M;
  const bearing = toRadians(bearingDeg);
  const lat1 = toRadians(from.lat);
  const lon1 = toRadians(from.lon);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(bearing));
  const lon2 = lon1 + Math.atan2(Math.sin(bearing) * Math.sin(angular) * Math.cos(lat1), Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2));
  return { lat: toDegrees(lat2), lng: ((toDegrees(lon2) + 540) % 360) - 180 };
}

export function approximateAreaPath(center: LatLon, radiusM = APPROXIMATE_RADIUS_M, steps = 72): GeoPoint[] {
  return Array.from({ length: steps }, (_, index) => destinationPoint(center, (index * 360) / steps, radiusM));
}

function cameraAt(point: LatLon, view: Omit<CameraPlan, 'center'>): CameraPlan {
  return { center: { lat: point.lat, lng: point.lon, altitude: 0 }, ...view };
}

export function departureCamera(point: LatLon): CameraPlan {
  return cameraAt(point, { range: 1_400_000, tilt: 0, heading: 0 });
}

const ARRIVAL = {
  exact: { view: { range: 700, tilt: 60, heading: 20 }, minRange: 300, maxRange: 3000 },
  zone: { view: { range: 3600, tilt: 62, heading: 20 }, minRange: 1800, maxRange: 9000 },
} as const;

export function arrivalCamera(point: LatLon, exact = false): CameraPlan {
  return cameraAt(point, ARRIVAL[exact ? 'exact' : 'zone'].view);
}

export function orbitCamera(point: LatLon, currentRange: number | null | undefined, exact = false): CameraPlan {
  const { minRange, maxRange } = ARRIVAL[exact ? 'exact' : 'zone'];
  const arrival = arrivalCamera(point, exact);
  const range = Number.isFinite(currentRange) ? Math.min(maxRange, Math.max(minRange, currentRange as number)) : arrival.range;
  return { ...arrival, range };
}
