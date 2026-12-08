import type { Maps3DLibrary, StreetMapLibrary } from './google-maps-types';
import type { MapPlace } from './map-place';

const SCRIPT_URL = 'https://maps.googleapis.com/maps/api/js';
const READY_CALLBACK = '__casazenGoogleMapsReady';

type ImportLibrary = (name: string) => Promise<unknown>;

interface GoogleMapsWindow {
  google?: { maps?: { importLibrary?: ImportLibrary } };
  gm_authFailure?: () => void;
  [READY_CALLBACK]?: () => void;
}

const coordinates = ({ point }: MapPlace) => `${point.lat},${point.lon}`;

// Maps URLs (developers.google.com/maps/documentation/urls) are free and need no key. A search for the coordinates puts Google's pin
// on them, so it is used only for the position the host entered; the rounded zone is framed without a pin.
export function googleMapsUrl(place: MapPlace): string {
  const params = place.exact
    ? new URLSearchParams({ api: '1', query: coordinates(place) })
    : new URLSearchParams({ api: '1', map_action: 'map', center: coordinates(place), zoom: '14' });
  return place.exact ? `https://www.google.com/maps/search/?${params.toString()}` : `https://www.google.com/maps/@?${params.toString()}`;
}

export function supportsWebGl2(): boolean {
  try {
    return typeof WebGL2RenderingContext !== 'undefined' && document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

let pending: Promise<ImportLibrary> | null = null;
let authFailed = false;
const authListeners = new Set<() => void>();

// Google calls `gm_authFailure` when the key is refused (wrong key, site not allowed, API not enabled): the map then shows
// Google's own error, so the page says it in its words and offers the link instead.
export function onGoogleMapsAuthFailure(listener: () => void): () => void {
  if (authFailed) listener();
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

function loadGoogleMaps(key: string, language: string): Promise<ImportLibrary> {
  if (pending) return pending;
  const host = window as unknown as GoogleMapsWindow;
  pending = new Promise<ImportLibrary>((resolve, reject) => {
    host.gm_authFailure = () => {
      authFailed = true;
      authListeners.forEach((listener) => listener());
    };
    host[READY_CALLBACK] = () => {
      const importLibrary = host.google?.maps?.importLibrary;
      if (importLibrary) resolve(importLibrary);
      else reject(new Error('google-maps: importLibrary is missing'));
    };
    const script = document.createElement('script');
    const params = new URLSearchParams({ key, v: 'weekly', loading: 'async', language, callback: READY_CALLBACK });
    script.src = `${SCRIPT_URL}?${params.toString()}`;
    script.async = true;
    script.onerror = () => {
      script.remove();
      reject(new Error('google-maps: the script did not load'));
    };
    document.head.append(script);
  }).catch((error: unknown) => {
    pending = null;
    throw error;
  });
  return pending;
}

export async function loadMaps3d(key: string, language: string): Promise<Maps3DLibrary> {
  const importLibrary = await loadGoogleMaps(key, language);
  return (await importLibrary('maps3d')) as Maps3DLibrary;
}

export async function loadStreetMap(key: string, language: string): Promise<StreetMapLibrary> {
  const importLibrary = await loadGoogleMaps(key, language);
  const [maps, marker] = (await Promise.all([importLibrary('maps'), importLibrary('marker')])) as [
    Pick<StreetMapLibrary, 'Map' | 'Circle'>,
    Pick<StreetMapLibrary, 'AdvancedMarkerElement'>,
  ];
  return { Map: maps.Map, Circle: maps.Circle, AdvancedMarkerElement: marker.AdvancedMarkerElement };
}
