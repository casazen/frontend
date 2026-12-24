import type { MapPlace } from './map-place';

const coordinates = ({ point }: MapPlace) => `${point.lat},${point.lon}`;

// Maps URLs (developers.google.com/maps/documentation/urls) are the external link, separate from the optional Google Maps frame on the
// page. A search for the coordinates puts Google's pin on them, so it is used only for the position the host entered; the rounded
// zone is framed without a pin.
export function googleMapsUrl(place: MapPlace): string {
  const params = place.exact
    ? new URLSearchParams({ api: '1', query: coordinates(place) })
    : new URLSearchParams({ api: '1', map_action: 'map', center: coordinates(place), zoom: '14' });
  return place.exact ? `https://www.google.com/maps/search/?${params.toString()}` : `https://www.google.com/maps/@?${params.toString()}`;
}
