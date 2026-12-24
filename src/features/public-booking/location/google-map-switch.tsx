import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { isPositionSet } from '@/features/site-maps';

interface Destination {
  id: string;
  name: string;
  lat: number;
  lon: number;
  exact?: boolean;
}

// Only the detail API can publish an exact point. A region never gets a house pin.
export function GoogleMapSwitch({ places, children, className }: { places: readonly Destination[]; children: ReactNode; className: string }) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string | null>(null);
  const options = places.filter(({ lat, lon }) => isPositionSet(lat, lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180);
  const current = options.find(({ id }) => id === selected) ?? options[0];
  if (!current) return <>{children}</>;

  const google = selected !== null;
  const point = current.exact ? [current.lat, current.lon] : [current.lat.toFixed(2), current.lon.toFixed(2)];
  const params = new URLSearchParams({
    [current.exact ? 'q' : 'll']: point.join(','),
    z: current.exact ? '16' : '14',
    output: 'embed',
  });
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="google-map-toggle"
          aria-pressed={google}
          className="min-h-11 rounded-full border border-current px-4 text-sm font-semibold text-[var(--cz-public-primary-text)]"
          onClick={() => setSelected(google ? null : current.id)}
        >
          {google ? t('publicProperty.location.originalMap') : 'Google Maps'}
        </button>
        {google && options.length > 1 && (
          <select
            className="min-h-11 min-w-0 flex-1 rounded-xl border bg-[var(--cz-public-surface)] px-3 text-sm text-[var(--cz-public-text)]"
            aria-label={t('publicProperty.location.mapArea')}
            value={current.id}
            onChange={(event) => setSelected(event.target.value)}
          >
            {options.map((place) => (
              <option key={place.id} value={place.id}>
                {place.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {google ? (
        <iframe
          title={`Google Maps · ${current.name}`}
          className={`block w-full rounded-2xl border-0 ${className}`}
          referrerPolicy="no-referrer"
          allowFullScreen
          src={`https://www.google.com/maps?${params.toString()}`}
        />
      ) : (
        children
      )}
    </>
  );
}
