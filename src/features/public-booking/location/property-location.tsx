import { useState } from 'react';
import { useEmbed } from '@/features/embed/embed-context';
import type { PublicPropertyDetailDto } from '@/types';
import { GoogleMap } from './listing-maps';
import { googleMapSource } from './map-links';
import { mapPlace } from './map-place';
import { StreetMap } from './street-map';

const MAP_FRAME = 'aspect-[4/3] sm:aspect-[16/9]';

export function PropertyLocation({ property }: { property: PublicPropertyDetailDto }) {
  const embed = useEmbed();
  const [unavailable, setUnavailable] = useState(false);
  const src = googleMapSource(property.city, property.mapAddress);
  if (src && !embed) {
    return (
      <div data-testid="property-location">
        <GoogleMap name={property.name} src={src} className={MAP_FRAME} />
      </div>
    );
  }

  // Legacy listings may have coordinates but no municipality.
  const place = mapPlace(property);
  if (!place || unavailable) return null;
  return (
    <div data-testid="property-location">
      <StreetMap place={place} name={property.name} fullscreen={!embed} onUnavailable={() => setUnavailable(true)} className={MAP_FRAME} />
    </div>
  );
}
