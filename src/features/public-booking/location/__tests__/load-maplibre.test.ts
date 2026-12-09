import { describe, expect, it, vi } from 'vitest';
import { setWorkerUrl } from 'maplibre-gl';
import { loadMapLibre } from '../load-maplibre';

vi.mock('maplibre-gl', () => ({ setWorkerUrl: vi.fn(), Map: class {} }));

describe('loadMapLibre', () => {
  it('loadMapLibre_FirstMap_PointsTheLibraryAtItsWorkerOnceForThePage', async () => {
    const first = await loadMapLibre();
    const second = await loadMapLibre();

    expect(second).toBe(first);
    expect(setWorkerUrl).toHaveBeenCalledTimes(1);
    expect(vi.mocked(setWorkerUrl).mock.calls[0][0]).toMatch(/maplibre-gl-worker.*\.mjs/);
  });
});
