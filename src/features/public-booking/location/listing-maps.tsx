import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useEmbed } from '@/features/embed/embed-context';
import { googleMapSource } from './map-links';

interface Destination {
  id: string;
  name: string;
  place?: string;
  mapAddress?: string | null;
}

export function GoogleMap({ name, src, className }: { name: string; src: string; className: string }) {
  return (
    <iframe
      title={`Google Maps · ${name}`}
      className={`block min-h-64 w-full rounded-2xl border-0 ${className}`}
      referrerPolicy="no-referrer"
      loading="lazy"
      allowFullScreen
      src={src}
    />
  );
}

// Open on the first listing. The same selector also keeps the price/zone overview accessible.
export function ListingMaps({ places, children, className }: { places: readonly Destination[]; children: ReactNode; className: string }) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string | null>(null);
  // External widgets keep their in-frame pin navigation and do not load third-party frames.
  const embed = useEmbed();
  if (embed) return <>{children}</>;
  const options = places.filter(({ place, mapAddress }) => place?.trim() || mapAddress?.trim());
  const current = options.find(({ id }) => id === selected) ?? options[0];
  if (!current) return <>{children}</>;
  const src = googleMapSource(current.place, current.mapAddress);
  return (
    <>
      <select
        className="min-h-11 w-full rounded-xl border bg-[var(--cz-public-surface)] px-3 text-sm text-[var(--cz-public-text)]"
        aria-label={t('publicProperty.location.mapArea')}
        value={selected === '' ? '' : current.id}
        onChange={(event) => setSelected(event.target.value)}
      >
        {options.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
        <option value="">{t('publicProperty.location.originalMap')}</option>
      </select>
      {selected === '' || !src ? children : <GoogleMap name={current.name} src={src} className={className} />}
    </>
  );
}
