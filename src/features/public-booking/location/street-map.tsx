import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoaderCircle } from 'lucide-react';
import { googleMapsMapId } from '@/config/google-maps.config';
import type { LatLon } from '@/features/site-maps';
import { cn } from '@/lib/utils';
import { loadStreetMap, onGoogleMapsAuthFailure } from './google-maps';
import type { StreetMapLibrary } from './google-maps-types';
import { APPROXIMATE_RADIUS_M } from './location-geometry';
import type { MapPlace } from './map-place';

type Status = 'loading' | 'ready';

const EXACT_ZOOM = 17;
const ZONE_ZOOM = 14;
const ZONE_COLOR = '#f97316';
// The map starts loading a little before it scrolls into view, so that it is drawn when the guest gets there.
const LOAD_MARGIN = '300px 0px';
// When Google serves the map but not to this site (no billing on the key, a map ID of another project), no event says so: Google
// draws its own error box and a "for development purposes only" watermark inside the map. The guest must never see them, so the
// page swaps to its own map as soon as that box appears.
const GOOGLE_ERROR_BOX = '.gm-err-container, .dismissButton';

function drawStreetMap(library: StreetMapLibrary, canvas: HTMLElement, point: LatLon, exact: boolean, name: string): void {
  const center = { lat: point.lat, lng: point.lon };
  const map = new library.Map(canvas, {
    center,
    zoom: exact ? EXACT_ZOOM : ZONE_ZOOM,
    mapId: googleMapsMapId(),
    gestureHandling: 'cooperative',
    clickableIcons: false,
    mapTypeControl: true,
    streetViewControl: true,
    fullscreenControl: true,
  });
  if (exact) {
    new library.AdvancedMarkerElement({ map, position: center, title: name });
    return;
  }
  new library.Circle({
    map,
    center,
    radius: APPROXIMATE_RADIUS_M,
    strokeColor: ZONE_COLOR,
    strokeOpacity: 0.9,
    strokeWeight: 3,
    fillColor: ZONE_COLOR,
    fillOpacity: 0.15,
    clickable: false,
  });
}

interface StreetMapProps {
  apiKey: string;
  place: MapPlace;
  name: string;
  onUnavailable: () => void;
  className?: string;
}

export function StreetMap({ apiKey, place, name, onUnavailable, className }: StreetMapProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language?.toLowerCase().startsWith('en') ? 'en' : 'it';
  const host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  const [status, setStatus] = useState<Status>('loading');
  const unavailable = useEffectEvent(onUnavailable);

  useEffect(() => {
    const element = host.current;
    if (near || !element) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setNear(true);
      },
      { rootMargin: LOAD_MARGIN },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);

  const { lat, lon } = place.point;
  const { exact } = place;
  useEffect(() => {
    const element = host.current;
    if (!near || !element) return undefined;
    let cancelled = false;
    const canvas = document.createElement('div');
    canvas.className = 'absolute inset-0';
    const fail = () => {
      if (cancelled) return;
      cancelled = true;
      unavailable();
    };
    const stopAuthWatch = onGoogleMapsAuthFailure(fail);
    const errorWatch = new MutationObserver(() => {
      if (canvas.querySelector(GOOGLE_ERROR_BOX)) fail();
    });

    loadStreetMap(apiKey, language).then((library) => {
      if (cancelled) return;
      errorWatch.observe(canvas, { childList: true, subtree: true });
      element.append(canvas);
      drawStreetMap(library, canvas, { lat, lon }, exact, name);
      setStatus('ready');
    }, fail);

    return () => {
      cancelled = true;
      stopAuthWatch();
      errorWatch.disconnect();
      canvas.remove();
    };
  }, [apiKey, exact, language, lat, lon, name, near]);

  return (
    <div
      ref={host}
      className={cn('relative overflow-hidden rounded-2xl border border-[var(--cz-public-border,#e4e4e7)] bg-[#e8eaed]', className)}
      data-testid="street-map"
      data-status={status}
    >
      {status === 'loading' ? (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 text-sm text-[#3c4043]" data-testid="street-map-loading">
          <LoaderCircle className="h-6 w-6 animate-spin motion-reduce:animate-none" aria-hidden />
          <p>{t('publicProperty.location.mapLoading')}</p>
        </div>
      ) : null}
    </div>
  );
}
