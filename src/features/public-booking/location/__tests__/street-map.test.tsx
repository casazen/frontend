import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '@/i18n/config';
import { DEFAULT_MAP_STYLE_URL } from '@/config/map-style.config';
import { StreetMap } from '../street-map';
import { loadMapLibre } from '../load-maplibre';
import type { MapPlace } from '../map-place';
import { FakeFullscreenControl, FakeMap, FakeMarker, fakeMapLibre } from './fake-maplibre';

vi.mock('../load-maplibre', () => ({ loadMapLibre: vi.fn() }));

const HOUSE: MapPlace = { point: { lat: 45.813712, lon: 9.082245 }, exact: true, zone: { lat: 45.81, lon: 9.08 } };
const ZONE: MapPlace = { point: { lat: 45.82, lon: 9.06 }, exact: false, zone: { lat: 45.82, lon: 9.06 } };

let observed: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];

class FakeIntersectionObserver {
  private readonly callback: (entries: Array<{ isIntersecting: boolean }>) => void;

  constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
    this.callback = callback;
  }

  observe = () => {
    observed.push(this.callback);
  };

  disconnect = vi.fn();
}

function renderMap(place: MapPlace = HOUSE, { fullscreen = true, onUnavailable = vi.fn() } = {}) {
  const view = render(<StreetMap place={place} name="Lario Suite" fullscreen={fullscreen} onUnavailable={onUnavailable} />);
  return { onUnavailable, unmount: view.unmount };
}

async function drawnMap(): Promise<FakeMap> {
  await waitFor(() => expect(FakeMap.instances).toHaveLength(1));
  return FakeMap.instances[0];
}

describe('StreetMap', () => {
  const sharedObserver = globalThis.IntersectionObserver;

  beforeEach(async () => {
    vi.clearAllMocks();
    observed = [];
    vi.mocked(loadMapLibre).mockResolvedValue(fakeMapLibre());
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    globalThis.IntersectionObserver = sharedObserver;
  });

  it('StreetMap_PositionOfTheHost_ShowsTheStreetsCloseUpWithThePinOfTheHouse', async () => {
    renderMap();

    const map = await drawnMap();

    expect(map.options).toMatchObject({ style: DEFAULT_MAP_STYLE_URL, center: [9.082245, 45.813712], zoom: 17, scrollZoom: false });
    expect(screen.getByTestId('street-map')).toContainElement(map.options.container as HTMLElement);
    expect(FakeMarker.instances).toHaveLength(1);
    expect(FakeMarker.instances[0].lngLat).toEqual([9.082245, 45.813712]);
    expect(FakeMarker.instances[0].map).toBe(map);
    expect(map.options.locale).toMatchObject({
      'Map.Title': i18n.t('publicProperty.location.map.exactTitle', { name: 'Lario Suite' }),
      'Marker.Title': 'Posizione di Lario Suite',
      'NavigationControl.ZoomIn': 'Ingrandisci',
    });

    act(() => map.emit('load'));

    expect(screen.getByTestId('street-map')).toHaveAttribute('data-status', 'ready');
    expect(screen.queryByTestId('street-map-loading')).not.toBeInTheDocument();
    expect(map.layers).toHaveLength(0);
  });

  it('StreetMap_OnlyTheZone_DrawsACircleOfAboutAKilometreAndNoPin', async () => {
    renderMap(ZONE);

    const map = await drawnMap();
    const [[west, south], [east, north]] = map.options.bounds as number[][];
    expect((west + east) / 2).toBeCloseTo(9.06, 6);
    expect((south + north) / 2).toBeCloseTo(45.82, 4);
    expect(map.options).toMatchObject({ fitBoundsOptions: { padding: 24 } });
    expect(map.options.zoom).toBeUndefined();
    expect(map.options.locale).toMatchObject({ 'Map.Title': i18n.t('publicProperty.location.map.zoneTitle', { name: 'Lario Suite' }) });

    act(() => map.emit('load'));

    expect(FakeMarker.instances).toHaveLength(0);
    expect(map.layers.map((layer) => layer.type)).toEqual(['fill', 'line']);
    const zone = Object.values(map.sources)[0] as { data: { geometry: { coordinates: number[][][] } } };
    const ring = zone.data.geometry.coordinates[0];
    expect(ring).toHaveLength(73);
    expect(ring[0]).toEqual(ring[72]);
  });

  it('StreetMap_OnTheBookingSite_OffersFullScreenOnTheWholeFrame', async () => {
    renderMap();

    const map = await drawnMap();

    const fullscreen = map.controls.find(({ control }) => control instanceof FakeFullscreenControl)?.control as FakeFullscreenControl;
    expect((fullscreen.options as { container: HTMLElement }).container).toBe(screen.getByTestId('street-map'));
  });

  it('StreetMap_InAFrame_HasNoFullScreen', async () => {
    renderMap(HOUSE, { fullscreen: false });

    const map = await drawnMap();

    expect(map.controls.some(({ control }) => control instanceof FakeFullscreenControl)).toBe(false);
  });

  it('StreetMap_3dView_TiltsTheMapAndBackToTheViewFromAbove', async () => {
    renderMap();
    const map = await drawnMap();
    act(() => map.emit('load'));

    const button = screen.getByRole('button', { name: 'Vista 3D' });
    expect(button).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(button);

    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(map.easeTo).toHaveBeenLastCalledWith(expect.objectContaining({ pitch: 60 }));

    fireEvent.click(button);

    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(map.easeTo).toHaveBeenLastCalledWith(expect.objectContaining({ pitch: 0, bearing: 0 }));
  });

  it('StreetMap_GuestTiltsTheMapWithTheGestures_TheButtonFollows', async () => {
    renderMap();
    const map = await drawnMap();
    act(() => map.emit('load'));

    map.pitch = 45;
    act(() => map.emit('pitchend'));

    expect(screen.getByRole('button', { name: 'Vista 3D' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('StreetMap_BelowTheFold_LoadsTheMapOnlyWhenTheSectionComesIntoView', async () => {
    globalThis.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver;
    renderMap();

    expect(screen.getByTestId('street-map-loading')).toHaveTextContent(i18n.t('publicProperty.location.mapLoading'));
    expect(loadMapLibre).not.toHaveBeenCalled();

    act(() => observed.forEach((callback) => callback([{ isIntersecting: true }])));

    await drawnMap();
    expect(loadMapLibre).toHaveBeenCalledTimes(1);
  });

  it('StreetMap_LibraryDoesNotLoad_HandsBackWithoutAMessage', async () => {
    vi.mocked(loadMapLibre).mockRejectedValueOnce(new Error('offline'));

    const { onUnavailable } = renderMap();

    await waitFor(() => expect(onUnavailable).toHaveBeenCalledTimes(1));
    expect(FakeMap.instances).toHaveLength(0);
  });

  it('StreetMap_NoWebGl_HandsBack', async () => {
    const maplibre = fakeMapLibre();
    vi.mocked(loadMapLibre).mockResolvedValueOnce({
      ...maplibre,
      Map: class {
        constructor() {
          throw new Error('Failed to initialize WebGL');
        }
      },
    } as unknown as typeof maplibre);

    const { onUnavailable } = renderMap();

    await waitFor(() => expect(onUnavailable).toHaveBeenCalledTimes(1));
  });

  it('StreetMap_StyleDoesNotLoad_HandsBack', async () => {
    const { onUnavailable } = renderMap();
    const map = await drawnMap();

    act(() => map.emit('error', { type: 'error', error: new Error('AJAXError: Not Found (404)') }));

    expect(onUnavailable).toHaveBeenCalledTimes(1);
  });

  it('StreetMap_OneTileFails_KeepsTheMap', async () => {
    const { onUnavailable } = renderMap();
    const map = await drawnMap();

    act(() => map.emit('error', { type: 'error', error: new Error('tile'), sourceId: 'openmaptiles' }));
    act(() => map.emit('load'));
    act(() => map.emit('error', { type: 'error', error: new Error('glyphs') }));

    expect(onUnavailable).not.toHaveBeenCalled();
    expect(screen.getByTestId('street-map')).toHaveAttribute('data-status', 'ready');
  });

  it('StreetMap_TilesNeverAnswer_HandsBackAfterAWhile', async () => {
    vi.useFakeTimers();
    const { onUnavailable } = renderMap();
    await act(async () => {
      await Promise.resolve();
    });

    act(() => vi.advanceTimersByTime(20_000));

    expect(onUnavailable).toHaveBeenCalledTimes(1);
  });

  it('StreetMap_LeavesThePage_RemovesTheMap', async () => {
    const { unmount } = renderMap();
    const map = await drawnMap();

    unmount();

    expect(map.removed).toBe(true);
  });
});
