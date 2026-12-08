import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import i18n from '@/i18n/config';
import { StreetMap } from '../street-map';
import { loadStreetMap, onGoogleMapsAuthFailure } from '../google-maps';
import type { StreetMapLibrary } from '../google-maps-types';
import type { MapPlace } from '../map-place';

vi.mock('../google-maps', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../google-maps')>()),
  loadStreetMap: vi.fn(),
  onGoogleMapsAuthFailure: vi.fn(() => () => undefined),
}));

const created: { maps: Array<{ element: HTMLElement; options: Record<string, unknown> }>; circles: unknown[]; markers: unknown[] } = {
  maps: [],
  circles: [],
  markers: [],
};

const library = {
  Map: class {
    constructor(element: HTMLElement, options: Record<string, unknown>) {
      created.maps.push({ element, options });
    }
  },
  Circle: class {
    constructor(options: unknown) {
      created.circles.push(options);
    }
  },
  AdvancedMarkerElement: class {
    constructor(options: unknown) {
      created.markers.push(options);
    }
  },
} as unknown as StreetMapLibrary;

const HOUSE: MapPlace = { point: { lat: 45.813712, lon: 9.082245 }, exact: true, zone: { lat: 45.81, lon: 9.08 } };
const ZONE: MapPlace = { point: { lat: 45.82, lon: 9.06 }, exact: false, zone: { lat: 45.82, lon: 9.06 } };

let observed: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];

class FakeIntersectionObserver {
  constructor(private readonly callback: (entries: Array<{ isIntersecting: boolean }>) => void) {}
  observe = () => {
    observed.push(this.callback);
  };
  disconnect = vi.fn();
}

function renderMap(place: MapPlace = HOUSE, onUnavailable = vi.fn()) {
  render(<StreetMap apiKey="browser-key" place={place} name="Lario Suite" onUnavailable={onUnavailable} />);
  return onUnavailable;
}

describe('StreetMap', () => {
  const sharedObserver = globalThis.IntersectionObserver;

  beforeEach(async () => {
    vi.clearAllMocks();
    created.maps = [];
    created.circles = [];
    created.markers = [];
    observed = [];
    vi.mocked(loadStreetMap).mockResolvedValue(library);
    vi.mocked(onGoogleMapsAuthFailure).mockReturnValue(() => undefined);
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
    globalThis.IntersectionObserver = sharedObserver;
  });

  it('StreetMap_PositionOfTheHost_ShowsTheStreetsCloseUpWithThePinOfTheHouse', async () => {
    renderMap();

    await waitFor(() => expect(created.maps).toHaveLength(1));

    expect(loadStreetMap).toHaveBeenCalledWith('browser-key', 'it');
    expect(created.maps[0].options).toMatchObject({
      center: { lat: 45.813712, lng: 9.082245 },
      zoom: 17,
      mapId: 'DEMO_MAP_ID',
      gestureHandling: 'cooperative',
      streetViewControl: true,
    });
    expect(created.markers).toEqual([expect.objectContaining({ position: { lat: 45.813712, lng: 9.082245 }, title: 'Lario Suite' })]);
    expect(created.circles).toHaveLength(0);
    expect(screen.getByTestId('street-map')).toContainElement(created.maps[0].element);
    await waitFor(() => expect(screen.getByTestId('street-map')).toHaveAttribute('data-status', 'ready'));
    expect(screen.queryByTestId('street-map-loading')).not.toBeInTheDocument();
  });

  it('StreetMap_OnlyTheZone_DrawsACircleOfAboutAKilometreAndNoPin', async () => {
    renderMap(ZONE);

    await waitFor(() => expect(created.maps).toHaveLength(1));

    expect(created.maps[0].options).toMatchObject({ zoom: 14 });
    expect(created.markers).toHaveLength(0);
    expect(created.circles).toEqual([expect.objectContaining({ center: { lat: 45.82, lng: 9.06 }, radius: 1000, clickable: false })]);
  });

  it('StreetMap_BelowTheFold_LoadsGoogleOnlyWhenTheSectionComesIntoView', async () => {
    globalThis.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver;
    renderMap();

    expect(screen.getByTestId('street-map-loading')).toHaveTextContent(i18n.t('publicProperty.location.mapLoading'));
    expect(loadStreetMap).not.toHaveBeenCalled();

    act(() => observed.forEach((callback) => callback([{ isIntersecting: true }])));

    await waitFor(() => expect(created.maps).toHaveLength(1));
    expect(loadStreetMap).toHaveBeenCalledTimes(1);
  });

  it('StreetMap_ScriptFails_HandsBackToTheSchematicMap', async () => {
    vi.mocked(loadStreetMap).mockRejectedValueOnce(new Error('offline'));

    const onUnavailable = renderMap();

    await waitFor(() => expect(onUnavailable).toHaveBeenCalledTimes(1));
    expect(created.maps).toHaveLength(0);
  });

  it.each(['dismissButton', 'gm-err-container'])('StreetMap_GoogleDrawsItsOwnErrorBox_%s_HandsBackToTheSchematicMap', async (className) => {
    const onUnavailable = renderMap();
    await waitFor(() => expect(created.maps).toHaveLength(1));

    const box = document.createElement('div');
    box.className = className;
    created.maps[0].element.append(box);

    await waitFor(() => expect(onUnavailable).toHaveBeenCalledTimes(1));
  });

  it('StreetMap_GoogleDrawsItsUsualControls_KeepsTheMap', async () => {
    const onUnavailable = renderMap();
    await waitFor(() => expect(created.maps).toHaveLength(1));

    const control = document.createElement('button');
    control.className = 'gm-fullscreen-control';
    created.maps[0].element.append(control);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(onUnavailable).not.toHaveBeenCalled();
  });

  it('StreetMap_KeyRefusedByGoogle_HandsBackToTheSchematicMap', async () => {
    vi.mocked(onGoogleMapsAuthFailure).mockImplementation((listener) => {
      queueMicrotask(listener);
      return () => undefined;
    });

    const onUnavailable = renderMap();

    await waitFor(() => expect(onUnavailable).toHaveBeenCalledTimes(1));
  });
});
