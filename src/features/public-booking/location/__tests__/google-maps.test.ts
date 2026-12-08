import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type GoogleWindow = Window & {
  google?: unknown;
  gm_authFailure?: () => void;
  __casazenGoogleMapsReady?: () => void;
};

const host = window as GoogleWindow;

async function freshModule() {
  vi.resetModules();
  return import('../google-maps');
}

function injectedScript(): HTMLScriptElement | null {
  return document.head.querySelector('script[src^="https://maps.googleapis.com/maps/api/js"]');
}

describe('google maps', () => {
  beforeEach(() => {
    injectedScript()?.remove();
    delete host.google;
    delete host.gm_authFailure;
    delete host.__casazenGoogleMapsReady;
  });

  afterEach(() => {
    injectedScript()?.remove();
  });

  it('googleMapsUrl_Zone_FramesItWithoutAPin', async () => {
    const { googleMapsUrl } = await freshModule();
    const zone = { lat: 45.82, lon: 9.06 };

    const url = new URL(googleMapsUrl({ point: zone, exact: false, zone }));

    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/@');
    expect(url.searchParams.get('api')).toBe('1');
    expect(url.searchParams.get('map_action')).toBe('map');
    expect(url.searchParams.get('center')).toBe('45.82,9.06');
    expect(url.searchParams.has('query')).toBe(false);
  });

  it('googleMapsUrl_PositionOfTheHost_SearchesItSoGooglePutsItsPinThere', async () => {
    const { googleMapsUrl } = await freshModule();

    const url = new URL(googleMapsUrl({ point: { lat: 45.813712, lon: 9.082245 }, exact: true, zone: { lat: 45.81, lon: 9.08 } }));

    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/search/');
    expect(url.searchParams.get('api')).toBe('1');
    expect(url.searchParams.get('query')).toBe('45.813712,9.082245');
  });

  it('loadMaps3d_CalledTwice_InjectsOneScriptAndResolvesTheLibrary', async () => {
    const { loadMaps3d } = await freshModule();
    const library = { Map3DElement: class {}, Polygon3DElement: class {} };
    const importLibrary = vi.fn().mockResolvedValue(library);

    const first = loadMaps3d('browser-key', 'it');
    const second = loadMaps3d('browser-key', 'it');
    const script = injectedScript();
    expect(document.head.querySelectorAll('script[src^="https://maps.googleapis.com"]')).toHaveLength(1);
    const params = new URL(script!.src).searchParams;
    expect(params.get('key')).toBe('browser-key');
    expect(params.get('language')).toBe('it');
    expect(params.get('loading')).toBe('async');
    expect(params.has('libraries')).toBe(false);
    host.google = { maps: { importLibrary } };
    host.__casazenGoogleMapsReady?.();

    await expect(first).resolves.toBe(library);
    await expect(second).resolves.toBe(library);
    expect(importLibrary).toHaveBeenCalledWith('maps3d');
  });

  it('loadStreetMap_AfterThe3dView_ReusesTheScriptAndTakesTheMapCircleAndMarker', async () => {
    const { loadMaps3d, loadStreetMap } = await freshModule();
    const maps = { Map: class {}, Circle: class {} };
    const marker = { AdvancedMarkerElement: class {} };
    const importLibrary = vi.fn((name: string) => Promise.resolve(name === 'maps' ? maps : name === 'marker' ? marker : {}));

    const threeD = loadMaps3d('browser-key', 'it');
    host.google = { maps: { importLibrary } };
    host.__casazenGoogleMapsReady?.();
    await threeD;
    const library = await loadStreetMap('browser-key', 'it');

    expect(document.head.querySelectorAll('script[src^="https://maps.googleapis.com"]')).toHaveLength(1);
    expect(library).toEqual({ Map: maps.Map, Circle: maps.Circle, AdvancedMarkerElement: marker.AdvancedMarkerElement });
    expect(importLibrary.mock.calls.map(([name]) => name).sort()).toEqual(['maps', 'maps3d', 'marker']);
  });

  it('loadMaps3d_ScriptFails_RejectsAndLetsTheNextCallTryAgain', async () => {
    const { loadMaps3d } = await freshModule();

    const first = loadMaps3d('browser-key', 'en');
    injectedScript()!.dispatchEvent(new Event('error'));

    await expect(first).rejects.toThrow();
    expect(injectedScript()).toBeNull();
    void loadMaps3d('browser-key', 'en').catch(() => undefined);
    expect(injectedScript()).not.toBeNull();
  });

  it('onGoogleMapsAuthFailure_KeyRefused_TellsEveryListenerEvenLateOnes', async () => {
    const { loadMaps3d, onGoogleMapsAuthFailure } = await freshModule();
    const early = vi.fn();
    void loadMaps3d('wrong-key', 'it').catch(() => undefined);
    const stop = onGoogleMapsAuthFailure(early);

    host.gm_authFailure?.();
    const late = vi.fn();
    onGoogleMapsAuthFailure(late);

    expect(early).toHaveBeenCalledTimes(1);
    expect(late).toHaveBeenCalledTimes(1);
    stop();
  });
});
