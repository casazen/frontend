// OpenFreeMap serves the OpenStreetMap vector tiles with no key, no cookies and no request limit. VITE_MAP_STYLE_URL points the map
// at another MapLibre style (self-hosted tiles, for example) without a code change.
export const DEFAULT_MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export function resolveMapStyleUrl(value: unknown): string {
  const url = typeof value === 'string' ? value.trim() : '';
  return /^(https:\/\/|\/(?!\/))/.test(url) ? url : DEFAULT_MAP_STYLE_URL;
}

export function mapStyleUrl(): string {
  return resolveMapStyleUrl(import.meta.env.VITE_MAP_STYLE_URL);
}
