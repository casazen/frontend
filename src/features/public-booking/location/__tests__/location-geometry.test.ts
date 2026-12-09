import { describe, expect, it } from 'vitest';
import { APPROXIMATE_RADIUS_M, approximateArea, approximateAreaBounds, destinationPoint, type LngLat } from '../location-geometry';

function haversineM([lngA, latA]: LngLat, [lngB, latB]: LngLat): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const h = Math.sin(rad(latB - latA) / 2) ** 2 + Math.cos(rad(latA)) * Math.cos(rad(latB)) * Math.sin(rad(lngB - lngA) / 2) ** 2;
  return 2 * 6_371_008.8 * Math.asin(Math.sqrt(h));
}

const COMO = { lat: 45.82, lon: 9.06 };
const COMO_LNG_LAT: LngLat = [COMO.lon, COMO.lat];

describe('location geometry', () => {
  it('destinationPoint_NorthAndEast_MoveAlongTheAxes', () => {
    const [northLng, northLat] = destinationPoint(COMO, 0, 1000);
    const [eastLng, eastLat] = destinationPoint(COMO, 90, 1000);

    expect(northLat).toBeGreaterThan(COMO.lat);
    expect(northLng).toBeCloseTo(COMO.lon, 6);
    expect(eastLng).toBeGreaterThan(COMO.lon);
    expect(eastLat).toBeCloseTo(COMO.lat, 4);
    expect(haversineM(COMO_LNG_LAT, [northLng, northLat])).toBeCloseTo(1000, 0);
  });

  it('approximateArea_EveryVertex_IsOneKilometreFromTheRoundedPositionAndTheRingIsClosed', () => {
    const area = approximateArea(COMO);
    const [ring] = area.geometry.coordinates;

    expect(area.geometry.type).toBe('Polygon');
    expect(ring).toHaveLength(73);
    expect(ring[72]).toEqual(ring[0]);
    for (const vertex of ring) expect(haversineM(COMO_LNG_LAT, vertex)).toBeCloseTo(APPROXIMATE_RADIUS_M, 0);
  });

  it('approximateArea_Radius_CoversTheWholeRoundingError', () => {
    const worstCase: LngLat = [COMO.lon + 0.005, COMO.lat + 0.005];

    expect(haversineM(COMO_LNG_LAT, worstCase)).toBeLessThan(APPROXIMATE_RADIUS_M);
  });

  it('approximateAreaBounds_Box_HoldsTheWholeRing', () => {
    const [[west, south], [east, north]] = approximateAreaBounds(COMO);

    for (const [lng, lat] of approximateArea(COMO).geometry.coordinates[0]) {
      expect(lng).toBeGreaterThanOrEqual(west - 1e-9);
      expect(lng).toBeLessThanOrEqual(east + 1e-9);
      expect(lat).toBeGreaterThanOrEqual(south - 1e-9);
      expect(lat).toBeLessThanOrEqual(north + 1e-9);
    }
  });
});
