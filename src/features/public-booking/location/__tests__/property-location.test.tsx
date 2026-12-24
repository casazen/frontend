import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import i18n from '@/i18n/config';
import { EmbedContext, type EmbedContextValue } from '@/features/embed/embed-context';
import type { PublicPropertyDetailDto } from '@/types';
import { PropertyLocation } from '../property-location';
import { loadMapLibre } from '../load-maplibre';
import { FakeFullscreenControl, FakeMap, fakeMapLibre } from './fake-maplibre';

vi.mock('../load-maplibre', () => ({ loadMapLibre: vi.fn() }));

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
    vi.mocked(loadMapLibre).mockResolvedValue(fakeMapLibre());
    await i18n.changeLanguage('it');
  });

  afterEach(() => cleanup());

  it('PropertyLocation_PositionOfTheHost_ShowsTheStreetMapWithThePinAndNoNotice', async () => {
    renderLocation(withPin);

    expect(screen.getByTestId('street-map')).toBeInTheDocument();
    await waitFor(() => expect(FakeMap.instances).toHaveLength(1));
    expect(FakeMap.instances[0].options).toMatchObject({ center: [9.082245, 45.813712], zoom: 17 });
    expect(screen.getByTestId('property-location-precision')).toHaveTextContent(i18n.t('publicProperty.location.exactNote'));
    expect(screen.queryByTestId('region-map')).not.toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Apri la posizione in Google Maps/ });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(new URL(link.getAttribute('href')!).searchParams.get('query')).toBe('45.813712,9.082245');
  });

  it('PropertyLocation_OnlyTheZone_SaysTheMapShowsTheArea', async () => {
    renderLocation();

    await waitFor(() => expect(FakeMap.instances).toHaveLength(1));
    expect(FakeMap.instances[0].options.bounds).toHaveLength(2);
    expect(screen.getByTestId('property-location-precision')).toHaveTextContent(i18n.t('publicProperty.location.zoneNote'));
    const link = screen.getByRole('link', { name: /Apri la zona in Google Maps/ });
    expect(new URL(link.getAttribute('href')!).searchParams.get('center')).toBe('45.82,9.06');
  });

  it.each([
    [property, 'll', '45.82,9.06'],
    [withPin, 'q', '45.813712,9.082245'],
  ] as const)('loads Google Maps only on request with the published %s position', async (value, key, point) => {
    renderLocation(value);
    await waitFor(() => expect(FakeMap.instances).toHaveLength(1));
    expect(document.querySelector('iframe')).toBeNull();
    fireEvent.click(screen.getByTestId('google-map-toggle'));
    const url = new URL(screen.getByTitle('Google Maps · Lario Suite').getAttribute('src')!);
    expect(url.origin).toBe('https://www.google.com');
    expect(url.searchParams.get('output')).toBe('embed');
    expect(url.searchParams.get(key)).toBe(point);
    if (key === 'll') expect(url.searchParams.has('q')).toBe(false);
    fireEvent.click(screen.getByTestId('google-map-toggle'));
    expect(document.querySelector('iframe')).toBeNull();
    await waitFor(() => expect(FakeMap.instances).toHaveLength(2));
  });

  it('PropertyLocation_MapUnavailable_KeepsOnlyTheLinkWithNoMessage', async () => {
    vi.mocked(loadMapLibre).mockRejectedValue(new Error('offline'));
    renderLocation(withPin);

    await waitFor(() => expect(screen.queryByTestId('street-map')).not.toBeInTheDocument());
    expect(screen.queryByTestId('property-location-precision')).not.toBeInTheDocument();
    expect(screen.getByTestId('property-location')).toHaveTextContent(i18n.t('publicProperty.location.openGoogleMapsExact'));
    expect(screen.getByTestId('property-location').querySelectorAll('svg, p, [role="alert"]')).toHaveLength(1);
  });

  it('PropertyLocation_InTheFrameOfAnotherSite_ShowsTheStreetMapWithoutFullScreen', async () => {
    renderLocation(property, (children) => <EmbedContext.Provider value={embed}>{children}</EmbedContext.Provider>);

    await waitFor(() => expect(FakeMap.instances).toHaveLength(1));
    expect(FakeMap.instances[0].controls.some(({ control }) => control instanceof FakeFullscreenControl)).toBe(false);
    expect(screen.getByTestId('property-location-google')).toBeInTheDocument();
  });

  it.each([
    ['not set', 0, 0],
    ['missing', undefined, undefined],
    ['out of range', 123, 9],
  ])('PropertyLocation_PositionIs%s_ShowsNothing', (_case, latitude, longitude) => {
    renderLocation({ ...property, latitude, longitude });

    expect(screen.queryByTestId('property-location')).not.toBeInTheDocument();
    expect(loadMapLibre).not.toHaveBeenCalled();
  });
});
