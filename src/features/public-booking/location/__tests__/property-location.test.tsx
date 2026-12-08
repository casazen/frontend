import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import i18n from '@/i18n/config';
import { googleMapsKey } from '@/config/google-maps.config';
import { EmbedContext, type EmbedContextValue } from '@/features/embed/embed-context';
import type { RegionMapProps } from '@/features/site-maps';
import type { PublicPropertyDetailDto } from '@/types';
import { PropertyLocation } from '../property-location';
import { loadMaps3d, loadStreetMap, supportsWebGl2 } from '../google-maps';

vi.mock('@/config/google-maps.config', () => ({ googleMapsKey: vi.fn(() => null), googleMapsMapId: () => 'DEMO_MAP_ID' }));
vi.mock('@/features/site-maps', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/site-maps')>()),
  RegionMap: (props: RegionMapProps) => (
    <div data-testid="region-map-stub" data-span={props.view?.spanKm} data-hide-note={String(Boolean(props.hideNote))}>
      {props.pins.map((pin) => (
        <span key={pin.id} data-testid="region-pin" data-lat={pin.lat} data-lon={pin.lon}>
          {pin.name} · {pin.label}
        </span>
      ))}
    </div>
  ),
}));
vi.mock('../google-maps', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../google-maps')>()),
  loadMaps3d: vi.fn(() => new Promise(() => undefined)),
  loadStreetMap: vi.fn(() => new Promise(() => undefined)),
  onGoogleMapsAuthFailure: vi.fn(() => () => undefined),
  supportsWebGl2: vi.fn(() => true),
}));

const property = {
  id: 'p1',
  name: 'Lario Suite',
  city: 'Como',
  latitude: 45.82,
  longitude: 9.06,
} as PublicPropertyDetailDto;

const withPin = { ...property, latitude: 45.81, longitude: 9.08, exactPosition: { latitude: 45.813712, longitude: 9.082245 } } as PublicPropertyDetailDto;

const embed: EmbedContextValue = { widget: 'property', orgSlug: 'quokka', embedBase: '/embed', parentOrigin: null, lang: 'it', hostMode: 'platform' };

function renderLocation(value: PublicPropertyDetailDto = property, wrapper?: (children: ReactNode) => ReactNode) {
  const tree = <PropertyLocation property={value} />;
  return render(wrapper ? wrapper(tree) : tree);
}

describe('PropertyLocation', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.mocked(googleMapsKey).mockReturnValue(null);
    vi.mocked(supportsWebGl2).mockReturnValue(true);
    vi.mocked(loadStreetMap).mockReturnValue(new Promise(() => undefined));
    await i18n.changeLanguage('it');
  });

  afterEach(() => cleanup());

  it('PropertyLocation_WithoutGoogleKey_ShowsTheSchematicMapAndTheFreeLinkOnly', () => {
    renderLocation();

    expect(screen.getByTestId('region-map-stub')).toHaveAttribute('data-span', '70');
    expect(screen.getByTestId('region-map-stub')).toHaveAttribute('data-hide-note', 'true');
    const pin = screen.getByTestId('region-pin');
    expect(pin).toHaveAttribute('data-lat', '45.82');
    expect(pin).toHaveTextContent('Lario Suite · Como');
    const link = screen.getByRole('link', { name: /Apri la zona in Google Maps/ });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(new URL(link.getAttribute('href')!).searchParams.get('center')).toBe('45.82,9.06');
    expect(screen.getByTestId('property-location-precision')).toHaveTextContent(i18n.t('publicProperty.location.zoneNote'));
    expect(screen.queryByTestId('street-map')).not.toBeInTheDocument();
    expect(screen.queryByTestId('property-location-3d')).not.toBeInTheDocument();
    expect(loadStreetMap).not.toHaveBeenCalled();
  });

  it('PropertyLocation_WithoutGoogleKey_NeverDrawsTheExactPositionOnTheInHouseMap', () => {
    renderLocation(withPin);

    expect(screen.getByTestId('region-pin')).toHaveAttribute('data-lat', '45.81');
    expect(screen.getByTestId('property-location-precision')).toHaveTextContent(i18n.t('publicProperty.location.zoneNote'));
  });

  it('PropertyLocation_WithGoogleKeyAndThePositionOfTheHost_LoadsTheStreetMapWithThePinAndNoNotice', () => {
    vi.mocked(googleMapsKey).mockReturnValue('browser-key');
    renderLocation(withPin);

    expect(screen.getByTestId('street-map')).toBeInTheDocument();
    expect(screen.queryByTestId('region-map-stub')).not.toBeInTheDocument();
    expect(loadStreetMap).toHaveBeenCalledWith('browser-key', 'it');
    expect(screen.getByTestId('property-location-precision')).toHaveTextContent(i18n.t('publicProperty.location.exactNote'));
    expect(screen.queryByText(/Google riceve/)).not.toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Apri la posizione in Google Maps/ });
    expect(new URL(link.getAttribute('href')!).searchParams.get('query')).toBe('45.813712,9.082245');
  });

  it('PropertyLocation_WithGoogleKeyAndOnlyTheZone_SaysTheMapShowsTheArea', () => {
    vi.mocked(googleMapsKey).mockReturnValue('browser-key');
    renderLocation();

    expect(screen.getByTestId('street-map')).toBeInTheDocument();
    expect(screen.getByTestId('property-location-precision')).toHaveTextContent(i18n.t('publicProperty.location.zoneNote'));
  });

  it('PropertyLocation_GoogleUnavailable_FallsBackToTheSchematicMapWithoutThe3dView', async () => {
    vi.mocked(googleMapsKey).mockReturnValue('browser-key');
    vi.mocked(loadStreetMap).mockRejectedValue(new Error('offline'));
    renderLocation(withPin);

    expect(await screen.findByTestId('region-map-stub')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId('street-map')).not.toBeInTheDocument());
    expect(screen.getByTestId('property-location-precision')).toHaveTextContent(i18n.t('publicProperty.location.zoneNote'));
    expect(screen.queryByTestId('property-location-3d')).not.toBeInTheDocument();
    expect(screen.getByTestId('property-location-google')).toBeInTheDocument();
  });

  it('PropertyLocation_3dButton_OpensTheFlightToThePinOnlyWhenAsked', async () => {
    vi.mocked(googleMapsKey).mockReturnValue('browser-key');
    renderLocation(withPin);

    expect(loadMaps3d).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: i18n.t('publicProperty.location.explore3d') }));

    expect(await screen.findByRole('dialog', { name: 'Lario Suite' })).toBeInTheDocument();
    expect(loadMaps3d).toHaveBeenCalledWith('browser-key', 'it');
    expect(screen.getByText(i18n.t('publicProperty.location.viewer.exactLegend', { place: 'Como' }))).toBeInTheDocument();
  });

  it('PropertyLocation_InTheFrameOfAnotherSite_ShowsTheStreetMapButNoThreeDimensionalView', () => {
    vi.mocked(googleMapsKey).mockReturnValue('browser-key');
    renderLocation(property, (children) => <EmbedContext.Provider value={embed}>{children}</EmbedContext.Provider>);

    expect(screen.getByTestId('street-map')).toBeInTheDocument();
    expect(screen.queryByTestId('property-location-3d')).not.toBeInTheDocument();
    expect(screen.getByTestId('property-location-google')).toBeInTheDocument();
  });

  it('PropertyLocation_WithoutCity_NamesThePinAsTheHomesArea', () => {
    renderLocation({ ...property, city: '' });

    expect(screen.getByTestId('region-pin')).toHaveTextContent('Lario Suite · Zona della casa');
  });

  it.each([
    ['not set', 0, 0],
    ['missing', undefined, undefined],
    ['out of range', 123, 9],
  ])('PropertyLocation_PositionIs%s_ShowsNothing', (_case, latitude, longitude) => {
    vi.mocked(googleMapsKey).mockReturnValue('browser-key');
    renderLocation({ ...property, latitude, longitude });

    expect(screen.queryByTestId('property-location')).not.toBeInTheDocument();
  });
});
