import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GoogleMapSwitch } from '@/features/public-booking/location/google-map-switch';
import { ExternalLink, MapPin } from 'lucide-react';
import { useEmbed } from '@/features/embed/embed-context';
import type { PublicPropertyDetailDto } from '@/types';
import { googleMapsUrl } from './map-links';
import { mapPlace } from './map-place';
import { StreetMap } from './street-map';

const MAP_FRAME = 'aspect-[4/3] sm:aspect-[16/9]';

// The street map (OpenStreetMap data) loads by itself when the section comes into view. When it cannot be drawn (no WebGL, the
// tiles do not answer) the section keeps only the link, with no message. A frame of another site is as tall as its content, so
// a full-screen map there would not fill the guest's screen: no full-screen button in a frame.
export function PropertyLocation({ property }: { property: PublicPropertyDetailDto }) {
  const { t } = useTranslation();
  const embed = useEmbed();
  const [unavailable, setUnavailable] = useState(false);
  const place = useMemo(() => mapPlace(property), [property]);

  if (!place) return null;

  return (
    <div className="space-y-3" data-testid="property-location">
      <GoogleMapSwitch
        places={[
          {
            id: property.id,
            name: property.name,
            ...place.point,
            exact: place.exact,
          },
        ]}
        className={MAP_FRAME}
      >
        {unavailable ? null : (
          <>
            <StreetMap place={place} name={property.name} fullscreen={!embed} onUnavailable={() => setUnavailable(true)} className={MAP_FRAME} />
            <p className="flex items-start gap-2 text-sm text-[var(--cz-public-muted)]" data-testid="property-location-precision">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{t(place.exact ? 'publicProperty.location.exactNote' : 'publicProperty.location.zoneNote')}</span>
            </p>
          </>
        )}
      </GoogleMapSwitch>
      <a
        href={googleMapsUrl(place)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--cz-public-primary-text,#1d4ed8)] underline underline-offset-4"
        data-testid="property-location-google"
      >
        <ExternalLink className="h-4 w-4" aria-hidden />
        {t(place.exact ? 'publicProperty.location.openGoogleMapsExact' : 'publicProperty.location.openGoogleMaps')}
        <span className="sr-only">{t('publicProperty.location.newTab')}</span>
      </a>
    </div>
  );
}
