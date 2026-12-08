import { describe, expect, it } from 'vitest';
import { mapPlace } from '../map-place';

describe('mapPlace', () => {
  it('mapPlace_PositionOfTheHost_IsTheExactPointWithTheRoundedZoneBeside', () => {
    const place = mapPlace({ latitude: 45.81, longitude: 9.08, exactPosition: { latitude: 45.813712, longitude: 9.082245 } });

    expect(place).toEqual({ point: { lat: 45.813712, lon: 9.082245 }, exact: true, zone: { lat: 45.81, lon: 9.08 } });
  });

  it.each([
    ['absent', undefined],
    ['null', null],
    ['not set', { latitude: 0, longitude: 0 }],
    ['out of range', { latitude: 123, longitude: 9.08 }],
  ])('mapPlace_ExactPosition%s_FallsBackToTheZone', (_case, exactPosition) => {
    expect(mapPlace({ latitude: 45.81, longitude: 9.08, exactPosition })).toEqual({
      point: { lat: 45.81, lon: 9.08 },
      exact: false,
      zone: { lat: 45.81, lon: 9.08 },
    });
  });

  it('mapPlace_NoPublicPosition_IsNothingEvenWithAnExactOne', () => {
    expect(mapPlace({ latitude: 0, longitude: 0, exactPosition: { latitude: 45.813712, longitude: 9.082245 } })).toBeNull();
  });
});
