import { describe, expect, it } from 'vitest';
import { APPROXIMATE_RADIUS_M, approximateAreaPath, arrivalCamera, departureCamera, destinationPoint, orbitCamera, type GeoPoint } from '../location-geometry';

function haversineM(a: GeoPoint, b: GeoPoint): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6_371_008.8 * Math.asin(Math.sqrt(h));
}

const COMO = { lat: 45.82, lon: 9.06 };

describe('location geometry', () => {
  it('destinationPoint_NorthAndEast_MoveAlongTheAxes', () => {
    const north = destinationPoint(COMO, 0, 1000);
    const east = destinationPoint(COMO, 90, 1000);

    expect(north.lat).toBeGreaterThan(COMO.lat);
    expect(north.lng).toBeCloseTo(COMO.lon, 6);
    expect(east.lng).toBeGreaterThan(COMO.lon);
    expect(east.lat).toBeCloseTo(COMO.lat, 4);
    expect(haversineM({ lat: COMO.lat, lng: COMO.lon }, north)).toBeCloseTo(1000, 0);
  });

  it('approximateAreaPath_EveryVertex_IsOneKilometreFromTheRoundedPosition', () => {
    const path = approximateAreaPath(COMO);

    expect(path).toHaveLength(72);
    for (const vertex of path) expect(haversineM({ lat: COMO.lat, lng: COMO.lon }, vertex)).toBeCloseTo(APPROXIMATE_RADIUS_M, 0);
  });

  it('approximateArea_Radius_CoversTheWholeRoundingError', () => {
    const worstCase = { lat: COMO.lat + 0.005, lng: COMO.lon + 0.005 };

    expect(haversineM({ lat: COMO.lat, lng: COMO.lon }, worstCase)).toBeLessThan(APPROXIMATE_RADIUS_M);
  });

  it('cameras_FlightPlan_StartsHighAndLandsTiltedOverTheZone', () => {
    const departure = departureCamera(COMO);
    const arrival = arrivalCamera(COMO);

    expect(departure.center).toEqual({ lat: 45.82, lng: 9.06, altitude: 0 });
    expect(departure.range).toBeGreaterThan(100 * arrival.range);
    expect(departure.tilt).toBe(0);
    expect(arrival.center).toEqual(departure.center);
    expect(arrival.tilt).toBeGreaterThan(45);
  });

  it.each([
    [500, 1800],
    [5000, 5000],
    [200_000, 9000],
    [null, 3600],
  ])('orbitCamera_CurrentRange%s_StaysCloseEnoughToSeeTheRing', (current, expected) => {
    expect(orbitCamera(COMO, current).range).toBe(expected);
  });

  it('arrivalCamera_PositionOfTheHost_LandsFiveTimesCloserThanOverTheZone', () => {
    const house = arrivalCamera(COMO, true);

    expect(house.center).toEqual({ lat: 45.82, lng: 9.06, altitude: 0 });
    expect(house.range).toBeLessThanOrEqual(arrivalCamera(COMO).range / 5);
    expect(house.tilt).toBeGreaterThan(45);
  });

  it.each([
    [100, 300],
    [1200, 1200],
    [50_000, 3000],
    [null, 700],
  ])('orbitCamera_AroundTheHouseFrom%s_StaysCloseToThePin', (current, expected) => {
    expect(orbitCamera(COMO, current, true).range).toBe(expected);
  });
});
