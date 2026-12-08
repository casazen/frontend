import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '@/i18n/config';
import { ImmersiveMapDialog } from '../immersive-map-dialog';
import { loadMaps3d, onGoogleMapsAuthFailure, supportsWebGl2 } from '../google-maps';
import type { Maps3DLibrary } from '../google-maps-types';
import type { MapPlace } from '../map-place';

vi.mock('../google-maps', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../google-maps')>()),
  loadMaps3d: vi.fn(),
  onGoogleMapsAuthFailure: vi.fn(() => () => undefined),
  supportsWebGl2: vi.fn(() => true),
}));

interface FlyOptions {
  endCamera: { range?: number };
  durationMillis?: number;
}

class FakeMap3D extends HTMLElement {
  center: unknown = null;
  range: number | null = null;
  tilt: number | null = null;
  heading: number | null = null;
  mode: string | null = null;
  options: Record<string, unknown>;
  flyCameraTo = vi.fn((options: FlyOptions) => {
    if (typeof options.endCamera.range === 'number') this.range = options.endCamera.range;
  });
  flyCameraAround = vi.fn();
  stopCameraAnimation = vi.fn();

  constructor(options: Record<string, unknown>) {
    super();
    this.options = options;
    Object.assign(this, options);
  }
}

class FakePolygon3D extends HTMLElement {
  options: Record<string, unknown>;

  constructor(options: Record<string, unknown>) {
    super();
    this.options = options;
  }
}

class FakeMarker3D extends FakePolygon3D {}

if (!customElements.get('fake-map-3d')) {
  customElements.define('fake-map-3d', FakeMap3D);
  customElements.define('fake-polygon-3d', FakePolygon3D);
  customElements.define('fake-marker-3d', FakeMarker3D);
}

const library = { Map3DElement: FakeMap3D, Polygon3DElement: FakePolygon3D, Marker3DElement: FakeMarker3D } as unknown as Maps3DLibrary;
const ZONE = { lat: 45.82, lon: 9.06 };
const ZONE_PLACE: MapPlace = { point: ZONE, exact: false, zone: ZONE };
const HOUSE_PLACE: MapPlace = { point: { lat: 45.813712, lon: 9.082245 }, exact: true, zone: { lat: 45.81, lon: 9.08 } };
const MAPS_URL = 'https://www.google.com/maps/@?api=1&map_action=map&center=45.82%2C9.06';

function renderDialog(onClose = vi.fn(), place: MapPlace = ZONE_PLACE) {
  render(<ImmersiveMapDialog apiKey="browser-key" place={place} name="Lario Suite" placeName="Como" mapsUrl={MAPS_URL} onClose={onClose} />);
  return onClose;
}

async function mountedMap(): Promise<FakeMap3D> {
  return waitFor(() => {
    const map = screen.getByTestId('immersive-map-host').querySelector('fake-map-3d');
    expect(map).not.toBeNull();
    return map as FakeMap3D;
  });
}

function reduceMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    onchange: null,
    dispatchEvent: vi.fn(),
  }));
}

describe('ImmersiveMapDialog', () => {
  const sharedMatchMedia = window.matchMedia;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.mocked(supportsWebGl2).mockReturnValue(true);
    vi.mocked(loadMaps3d).mockResolvedValue(library);
    vi.mocked(onGoogleMapsAuthFailure).mockReturnValue(() => undefined);
    reduceMotion(false);
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
    window.matchMedia = sharedMatchMedia;
  });

  it('ImmersiveMapDialog_Opened_FliesFromHighAboveToTheTiltedZoneWithTheRing', async () => {
    renderDialog();

    const map = await mountedMap();

    expect(loadMaps3d).toHaveBeenCalledWith('browser-key', 'it');
    expect(map.options).toMatchObject({ mode: 'HYBRID', language: 'it', range: 1_400_000 });
    expect(map.flyCameraTo).toHaveBeenCalledWith({
      endCamera: expect.objectContaining({ center: { lat: 45.82, lng: 9.06, altitude: 0 }, tilt: 62, altitudeMode: 'RELATIVE_TO_GROUND' }),
      durationMillis: 7000,
    });
    const ring = map.querySelector('fake-polygon-3d') as FakePolygon3D;
    expect(ring.options).toMatchObject({ altitudeMode: 'CLAMP_TO_GROUND' });
    expect(ring.options.path).toHaveLength(72);
    expect(screen.getByRole('dialog', { name: 'Lario Suite' })).toBeInTheDocument();
    expect(map.querySelector('fake-marker-3d')).toBeNull();
    expect(screen.getByText(/non l'indirizzo esatto/)).toBeInTheDocument();
  });

  it('ImmersiveMapDialog_PositionOfTheHost_LandsCloseOverThePinOfTheHouse', async () => {
    renderDialog(vi.fn(), HOUSE_PLACE);

    const map = await mountedMap();

    expect(map.flyCameraTo).toHaveBeenCalledWith({
      endCamera: expect.objectContaining({ center: { lat: 45.813712, lng: 9.082245, altitude: 0 }, range: 700 }),
      durationMillis: 7000,
    });
    const pin = map.querySelector('fake-marker-3d') as FakeMarker3D;
    expect(pin.options).toMatchObject({ position: { lat: 45.813712, lng: 9.082245 }, altitudeMode: 'RELATIVE_TO_GROUND', extruded: true });
    expect(map.querySelector('fake-polygon-3d')).toBeNull();
    expect(screen.getByText(i18n.t('publicProperty.location.viewer.exactLegend', { place: 'Como' }))).toBeInTheDocument();
  });

  it('ImmersiveMapDialog_FlightReachesTheZone_StartsOneSlowOrbitThatAGestureStops', async () => {
    renderDialog();
    const map = await mountedMap();

    map.dispatchEvent(new Event('gmp-animationend'));

    expect(map.flyCameraAround).toHaveBeenCalledWith(expect.objectContaining({ durationMillis: 90_000, repeatCount: 1 }));
    expect(await screen.findByRole('button', { name: i18n.t('publicProperty.location.viewer.stopOrbit') })).toHaveAttribute('aria-pressed', 'true');

    map.dispatchEvent(new Event('pointerdown'));

    expect(map.stopCameraAnimation).toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: i18n.t('publicProperty.location.viewer.orbit') })).toHaveAttribute('aria-pressed', 'false');
  });

  it('ImmersiveMapDialog_StoppedAnimationEndsAfterTheReplayStarted_DoesNotOrbitEarly', async () => {
    renderDialog();
    const map = await mountedMap();
    map.flyCameraTo.mockImplementation(() => undefined);
    await waitFor(() => expect(screen.getByRole('button', { name: i18n.t('publicProperty.location.viewer.replay') })).toBeEnabled());

    fireEvent.click(screen.getByRole('button', { name: i18n.t('publicProperty.location.viewer.replay') }));
    map.dispatchEvent(new Event('gmp-animationend'));

    expect(map.range).toBe(1_400_000);
    expect(map.flyCameraAround).not.toHaveBeenCalled();
  });

  it('ImmersiveMapDialog_ReducedMotion_LandsOnTheZoneWithoutFlightOrOrbit', async () => {
    reduceMotion(true);
    renderDialog();

    const map = await mountedMap();

    expect(map.options).toMatchObject({ range: 3600, tilt: 62 });
    expect(map.flyCameraTo).toHaveBeenCalledWith(expect.objectContaining({ durationMillis: 0 }));
    map.dispatchEvent(new Event('gmp-animationend'));
    expect(map.flyCameraAround).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: i18n.t('publicProperty.location.viewer.recenter') })).toBeInTheDocument();
  });

  it('ImmersiveMapDialog_ModeButton_SwitchesBetweenSatelliteAndMap', async () => {
    renderDialog();
    const map = await mountedMap();

    fireEvent.click(await screen.findByRole('button', { name: i18n.t('publicProperty.location.viewer.showMap') }));

    expect(map.mode).toBe('ROADMAP');
    fireEvent.click(screen.getByRole('button', { name: i18n.t('publicProperty.location.viewer.showSatellite') }));
    expect(map.mode).toBe('HYBRID');
  });

  it('ImmersiveMapDialog_NoWebGl_SaysSoWithoutContactingGoogle', async () => {
    vi.mocked(supportsWebGl2).mockReturnValue(false);
    renderDialog();

    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('publicProperty.location.viewer.unsupported'));
    expect(loadMaps3d).not.toHaveBeenCalled();
    expect(screen.getAllByTestId('immersive-map-google-link')[0]).toHaveAttribute('href', MAPS_URL);
  });

  it('ImmersiveMapDialog_LoadFails_OffersRetryThatLoadsAgain', async () => {
    vi.mocked(loadMaps3d).mockRejectedValueOnce(new Error('offline'));
    renderDialog();

    fireEvent.click(await screen.findByRole('button', { name: i18n.t('publicProperty.location.viewer.retry') }));

    await mountedMap();
    expect(loadMaps3d).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('ImmersiveMapDialog_KeyRefusedByGoogle_ShowsTheFailure', async () => {
    vi.mocked(onGoogleMapsAuthFailure).mockImplementation((listener) => {
      queueMicrotask(listener);
      return () => undefined;
    });
    renderDialog();

    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('publicProperty.location.viewer.failed'));
  });

  it('ImmersiveMapDialog_Closed_StopsTheCameraAndRemovesTheMap', async () => {
    const onClose = renderDialog();
    const map = await mountedMap();

    fireEvent.click(screen.getAllByRole('button', { name: i18n.t('shared.close') })[0]);

    expect(onClose).toHaveBeenCalled();
    cleanup();
    expect(map.stopCameraAnimation).toHaveBeenCalled();
    expect(map.isConnected).toBe(false);
  });
});
