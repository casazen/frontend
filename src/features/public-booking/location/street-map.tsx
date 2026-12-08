import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoaderCircle, Rotate3d } from 'lucide-react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { mapStyleUrl } from '@/config/map-style.config';
import type { LatLon } from '@/features/site-maps';
import { cn } from '@/lib/utils';
import { loadMapLibre } from './load-maplibre';
import { approximateArea, approximateAreaBounds } from './location-geometry';
import type { MapPlace } from './map-place';

type Status = 'loading' | 'ready';

const EXACT_ZOOM = 17;
const ZONE_PADDING = 24;
const TILTED = { pitch: 60, bearing: -20 };
const FLAT = { pitch: 0, bearing: 0 };
const TILTED_FROM_PITCH = 10;
const ZONE_COLOR = '#f97316';
const PIN_COLOR = '#e11d48';
const ZONE_SOURCE = 'casazen-zone';
// The map starts loading a little before it scrolls into view, so that it is drawn when the guest gets there.
const LOAD_MARGIN = '300px 0px';
// A tile server that never answers would leave the spinner up for good: the page then drops the map and keeps the link.
const LOAD_TIMEOUT_MS = 20_000;

function drawZone(map: MapLibreMap, center: LatLon): void {
  map.addSource(ZONE_SOURCE, { type: 'geojson', data: approximateArea(center) });
  map.addLayer({ id: `${ZONE_SOURCE}-fill`, type: 'fill', source: ZONE_SOURCE, paint: { 'fill-color': ZONE_COLOR, 'fill-opacity': 0.15 } });
  map.addLayer({ id: `${ZONE_SOURCE}-line`, type: 'line', source: ZONE_SOURCE, paint: { 'line-color': ZONE_COLOR, 'line-width': 3, 'line-opacity': 0.9 } });
}

interface StreetMapProps {
  place: MapPlace;
  name: string;
  fullscreen: boolean;
  onUnavailable: () => void;
  className?: string;
}

export function StreetMap({ place, name, fullscreen, onUnavailable, className }: StreetMapProps) {
  const { t } = useTranslation();
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  const [status, setStatus] = useState<Status>('loading');
  const [tilted, setTilted] = useState(false);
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
    const frame = host.current;
    const container = canvas.current;
    if (!near || !frame || !container) return undefined;
    let cancelled = false;
    let loaded = false;
    let drawn: MapLibreMap | null = null;
    const fail = () => {
      if (cancelled || loaded) return;
      cancelled = true;
      unavailable();
    };
    const timeout = window.setTimeout(fail, LOAD_TIMEOUT_MS);
    const center: [number, number] = [lon, lat];

    loadMapLibre()
      .then((maplibre) => {
        if (cancelled) return;
        const instance = new maplibre.Map({
          container,
          style: mapStyleUrl(),
          ...(exact
            ? { center, zoom: EXACT_ZOOM }
            : { bounds: approximateAreaBounds({ lat, lon }), fitBoundsOptions: { padding: ZONE_PADDING } }),
          maxPitch: 70,
          // The wheel keeps scrolling the page: zooming is on the buttons, a double click and two fingers.
          scrollZoom: false,
          locale: {
            'Map.Title': t(exact ? 'publicProperty.location.map.exactTitle' : 'publicProperty.location.map.zoneTitle', { name }),
            'Marker.Title': t('publicProperty.location.map.marker', { name }),
            'NavigationControl.ZoomIn': t('publicProperty.location.map.zoomIn'),
            'NavigationControl.ZoomOut': t('publicProperty.location.map.zoomOut'),
            'NavigationControl.ResetBearing': t('publicProperty.location.map.resetBearing'),
            'FullscreenControl.Enter': t('publicProperty.location.map.enterFullscreen'),
            'FullscreenControl.Exit': t('publicProperty.location.map.exitFullscreen'),
            'AttributionControl.ToggleAttribution': t('publicProperty.location.map.attribution'),
          },
        });
        drawn = instance;
        instance.addControl(new maplibre.NavigationControl({ visualizePitch: true }), 'top-right');
        if (fullscreen) instance.addControl(new maplibre.FullscreenControl({ container: frame }), 'top-right');
        if (exact) new maplibre.Marker({ color: PIN_COLOR }).setLngLat(center).addTo(instance);
        // A tile that fails is only a hole in the map; a style that does not load leaves no map at all.
        instance.on('error', (event) => {
          if (!('sourceId' in event)) fail();
        });
        instance.on('pitchend', () => setTilted(instance.getPitch() > TILTED_FROM_PITCH));
        instance.once('load', () => {
          if (cancelled) return;
          loaded = true;
          window.clearTimeout(timeout);
          if (!exact) drawZone(instance, { lat, lon });
          map.current = instance;
          setStatus('ready');
        });
      })
      .catch(fail);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      map.current = null;
      drawn?.remove();
    };
  }, [exact, fullscreen, lat, lon, name, near, t]);

  const toggleTilt = () => {
    const next = !tilted;
    setTilted(next);
    map.current?.easeTo({ ...(next ? TILTED : FLAT), duration: 1200 });
  };

  return (
    <div
      ref={host}
      className={cn('relative isolate overflow-hidden rounded-2xl border border-[var(--cz-public-border,#e4e4e7)] bg-[#e8eaed]', className)}
      data-testid="street-map"
      data-status={status}
    >
      <div ref={canvas} className="h-full w-full" />
      {status === 'loading' ? (
        <div className="absolute inset-0 z-10 grid place-content-center justify-items-center gap-2 text-sm text-[#3c4043]" data-testid="street-map-loading">
          <LoaderCircle className="h-6 w-6 animate-spin motion-reduce:animate-none" aria-hidden />
          <p>{t('publicProperty.location.mapLoading')}</p>
        </div>
      ) : (
        <button
          type="button"
          aria-pressed={tilted}
          onClick={toggleTilt}
          className="absolute left-2.5 top-2.5 z-10 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-[#1f2937] shadow-md ring-1 ring-black/10 transition-colors hover:bg-[#f4f4f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cz-public-primary-text,#1d4ed8)] aria-pressed:bg-[#1f2937] aria-pressed:text-white motion-reduce:transition-none"
          data-testid="street-map-3d"
        >
          <Rotate3d className="h-4 w-4" aria-hidden />
          {t('publicProperty.location.view3d')}
        </button>
      )}
    </div>
  );
}
