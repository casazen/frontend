import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, MapPin, Rotate3d } from 'lucide-react';
import { googleMapsKey } from '@/config/google-maps.config';
import { useEmbed } from '@/features/embed/embed-context';
import { RegionMap, makeView, type MapPinData } from '@/features/site-maps';
import type { PublicPropertyDetailDto } from '@/types';
import { googleMapsUrl } from './google-maps';
import { mapPlace } from './map-place';
import { StreetMap } from './street-map';

const ImmersiveMapDialog = lazy(() => import('./immersive-map-dialog').then((m) => ({ default: m.ImmersiveMapDialog })));

const REGION_SPAN_KM = 70;
const MAP_FRAME = 'aspect-[4/3] sm:aspect-[16/9]';

// With a key, the street map of Google loads by itself when the section comes into view, with no notice on the page (the privacy
// notice of the site names Google Maps); without one, or when Google refuses to serve it, the in-house map shows the zone. A frame of another site is
// as tall as its content, so a full-screen view there would not fill the guest's screen: no 3D view in a frame.
export function PropertyLocation({ property }: { property: PublicPropertyDetailDto }) {
  const { t } = useTranslation();
  const embed = useEmbed();
  const [open, setOpen] = useState(false);
  const [googleRefused, setGoogleRefused] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const place = useMemo(() => mapPlace(property), [property]);
  const placeName = property.city?.trim() || property.name;

  const pins = useMemo<MapPinData[]>(() => {
    if (!place) return [];
    const label = property.city?.trim() || t('publicProperty.location.pinLabel');
    return [{ id: 'zone', lat: place.zone.lat, lon: place.zone.lon, place: property.city, label, name: property.name, tone: 'zone' }];
  }, [place, property.city, property.name, t]);
  const view = useMemo(() => (place ? makeView({ lat: place.zone.lat, lon: place.zone.lon, spanKm: REGION_SPAN_KM, aspect: 16 / 9 }) : undefined), [place]);

  if (!place) return null;

  const apiKey = googleMapsKey();
  const streetMap = Boolean(apiKey) && !googleRefused;
  const pinShown = streetMap && place.exact;
  const mapsUrl = googleMapsUrl(place);

  return (
    <div className="space-y-3" data-testid="property-location">
      {apiKey && streetMap ? (
        <StreetMap apiKey={apiKey} place={place} name={property.name} onUnavailable={() => setGoogleRefused(true)} className={MAP_FRAME} />
      ) : (
        <RegionMap pins={pins} view={view} hideCard hideNote className={MAP_FRAME} />
      )}

      <p className="flex items-start gap-2 text-sm text-[var(--cz-public-muted)]" data-testid="property-location-precision">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>{t(pinShown ? 'publicProperty.location.exactNote' : 'publicProperty.location.zoneNote')}</span>
      </p>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        {apiKey && streetMap && !embed ? (
          <button
            ref={trigger}
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--cz-public-primary,#111)] px-4 font-semibold text-[var(--cz-public-on-primary,#fff)] shadow-sm transition-transform hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cz-public-primary-text,#1d4ed8)] focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:scale-100"
            data-testid="property-location-3d"
          >
            <Rotate3d className="h-4 w-4" aria-hidden />
            {t('publicProperty.location.explore3d')}
          </button>
        ) : null}
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-[var(--cz-public-primary-text,#1d4ed8)] underline underline-offset-4"
          data-testid="property-location-google"
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          {t(place.exact ? 'publicProperty.location.openGoogleMapsExact' : 'publicProperty.location.openGoogleMaps')}
          <span className="sr-only">{t('publicProperty.location.newTab')}</span>
        </a>
      </div>

      {open && apiKey ? (
        <Suspense fallback={null}>
          <ImmersiveMapDialog
            apiKey={apiKey}
            place={place}
            name={property.name}
            placeName={placeName}
            mapsUrl={mapsUrl}
            onClose={() => setOpen(false)}
            restoreFocusTo={() => trigger.current}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
