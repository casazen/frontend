import type * as MapLibreModule from 'maplibre-gl';

export type MapLibre = typeof MapLibreModule;

let pending: Promise<MapLibre> | null = null;

// The bundle moves the library away from its worker file, which it would otherwise look for next to itself.
export function loadMapLibre(): Promise<MapLibre> {
  pending ??= Promise.all([
    import('maplibre-gl'),
    import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
    import('maplibre-gl/dist/maplibre-gl.css'),
  ])
    .then(([maplibre, worker]) => {
      maplibre.setWorkerUrl(worker.default);
      return maplibre;
    })
    .catch((error: unknown) => {
      pending = null;
      throw error;
    });
  return pending;
}
