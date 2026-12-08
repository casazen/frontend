import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, LoaderCircle, Map as MapIcon, MapPin, Pause, Play, RotateCcw, Satellite, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { loadMaps3d, onGoogleMapsAuthFailure, supportsWebGl2 } from './google-maps';
import { FLIGHT_MS, ORBIT_MS, RETURN_MS, approximateAreaPath, arrivalCamera, departureCamera, orbitCamera, type CameraPlan } from './location-geometry';
import type { Map3DElement, Map3DMode, Maps3DLibrary } from './google-maps-types';
import type { MapPlace } from './map-place';

type Status = 'loading' | 'ready' | 'unsupported' | 'failed';
type Phase = 'idle' | 'flying' | 'orbiting';

const AREA_STROKE = '#f97316';
const AREA_FILL = 'rgba(249, 115, 22, 0.2)';
const PIN_HEIGHT_M = 25;

const CONTROL =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50';
const ICON_CONTROL =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

const GESTURES = ['pointerdown', 'wheel', 'touchstart', 'keydown'] as const;

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const onGround = (camera: CameraPlan) => ({ ...camera, altitudeMode: 'RELATIVE_TO_GROUND' as const });

// The end of a stopped animation can arrive after the next one has started: the orbit only follows a flight that really
// reached the zone.
function reachedZone(map: Map3DElement, { point, exact }: MapPlace): boolean {
  const target = arrivalCamera(point, exact).range;
  return typeof map.range === 'number' && Math.abs(map.range - target) / target < 0.2;
}

interface ImmersiveMapDialogProps {
  apiKey: string;
  place: MapPlace;
  name: string;
  placeName: string;
  mapsUrl: string;
  onClose: () => void;
  restoreFocusTo?: () => HTMLElement | null;
}

export function ImmersiveMapDialog({ apiKey, place, name, placeName, mapsUrl, onClose, restoreFocusTo }: ImmersiveMapDialogProps) {
  const { point, exact } = place;
  const { t, i18n } = useTranslation();
  const language = i18n.language?.toLowerCase().startsWith('en') ? 'en' : 'it';
  // The dialog's portal mounts its content after the first commit: the map starts when the container exists.
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const map = useRef<Map3DElement | null>(null);
  const phase = useRef<Phase>('idle');
  const [calm] = useState(prefersReducedMotion);
  const [status, setStatus] = useState<Status>(() => (supportsWebGl2() ? 'loading' : 'unsupported'));
  const [attempt, setAttempt] = useState(0);
  const [orbiting, setOrbiting] = useState(false);
  const [mode, setMode] = useState<Map3DMode>('HYBRID');
  const [announcement, setAnnouncement] = useState('');

  const settle = () => {
    phase.current = 'idle';
    setOrbiting(false);
  };

  const orbit = (element: Map3DElement) => {
    phase.current = 'orbiting';
    setOrbiting(true);
    element.flyCameraAround({ camera: onGround(orbitCamera(point, element.range, exact)), durationMillis: ORBIT_MS, repeatCount: 1 });
    setAnnouncement(t('publicProperty.location.viewer.orbiting'));
  };

  const fly = (element: Map3DElement) => {
    if (calm) {
      settle();
      element.flyCameraTo({ endCamera: onGround(arrivalCamera(point, exact)), durationMillis: 0 });
      setAnnouncement(t('publicProperty.location.viewer.arrived', { place: placeName }));
      return;
    }
    const start = departureCamera(point);
    element.center = start.center;
    element.range = start.range;
    element.tilt = start.tilt;
    element.heading = start.heading;
    phase.current = 'flying';
    setOrbiting(false);
    element.flyCameraTo({ endCamera: onGround(arrivalCamera(point, exact)), durationMillis: FLIGHT_MS });
    setAnnouncement(t('publicProperty.location.viewer.flying', { place: placeName }));
  };

  const createMap = useEffectEvent((library: Maps3DLibrary): Map3DElement => {
    const start = calm ? arrivalCamera(point, exact) : departureCamera(point);
    const element = new library.Map3DElement({
      ...start,
      mode: 'HYBRID',
      language,
      gestureHandling: 'GREEDY',
      description: t(exact ? 'publicProperty.location.viewer.exactMapDescription' : 'publicProperty.location.viewer.mapDescription', { place: placeName }),
    });
    element.style.display = 'block';
    element.style.width = '100%';
    element.style.height = '100%';
    element.append(
      exact
        ? new library.Marker3DElement({
            position: { lat: point.lat, lng: point.lon, altitude: PIN_HEIGHT_M },
            altitudeMode: 'RELATIVE_TO_GROUND',
            extruded: true,
          })
        : new library.Polygon3DElement({
            path: approximateAreaPath(point),
            altitudeMode: 'CLAMP_TO_GROUND',
            fillColor: AREA_FILL,
            strokeColor: AREA_STROKE,
            strokeWidth: 4,
            drawsOccludedSegments: true,
          }),
    );
    return element;
  });

  const startFlight = useEffectEvent((element: Map3DElement) => {
    map.current = element;
    setStatus('ready');
    fly(element);
  });

  const onAnimationEnd = useEffectEvent((element: Map3DElement) => {
    if (phase.current === 'flying' && reachedZone(element, place)) orbit(element);
    else if (phase.current === 'orbiting') settle();
  });

  const onGesture = useEffectEvent((element: Map3DElement) => {
    if (phase.current === 'idle') return;
    settle();
    element.stopCameraAnimation();
  });

  useEffect(() => {
    if (!container || !supportsWebGl2()) return undefined;
    let cancelled = false;
    let refused = false;
    let element: Map3DElement | null = null;
    const fail = () => {
      refused = true;
      if (!cancelled) setStatus('failed');
    };
    const animationEnd = () => {
      if (element) onAnimationEnd(element);
    };
    const gesture = () => {
      if (element) onGesture(element);
    };
    const stopAuthWatch = onGoogleMapsAuthFailure(fail);

    loadMaps3d(apiKey, language).then((library) => {
      if (cancelled || refused) return;
      element = createMap(library);
      element.addEventListener('gmp-animationend', animationEnd);
      element.addEventListener('gmp-error', fail);
      for (const name of GESTURES) element.addEventListener(name, gesture, { passive: true });
      container.replaceChildren(element);
      startFlight(element);
    }, fail);

    return () => {
      cancelled = true;
      stopAuthWatch();
      phase.current = 'idle';
      element?.stopCameraAnimation();
      map.current = null;
      container.replaceChildren();
    };
  }, [apiKey, attempt, container, exact, language, point.lat, point.lon]);

  const replay = () => {
    const element = map.current;
    if (!element) return;
    phase.current = 'idle';
    element.stopCameraAnimation();
    fly(element);
  };

  const recenter = () => {
    const element = map.current;
    if (!element) return;
    settle();
    element.flyCameraTo({ endCamera: onGround(arrivalCamera(point, exact)), durationMillis: calm ? 0 : RETURN_MS });
    setAnnouncement(t('publicProperty.location.viewer.arrived', { place: placeName }));
  };

  const toggleOrbit = () => {
    const element = map.current;
    if (!element) return;
    if (phase.current === 'orbiting') {
      settle();
      element.stopCameraAnimation();
      setAnnouncement(t('publicProperty.location.viewer.orbitStopped'));
    } else orbit(element);
  };

  const toggleMode = () => {
    const element = map.current;
    if (!element) return;
    const next: Map3DMode = mode === 'HYBRID' ? 'ROADMAP' : 'HYBRID';
    element.mode = next;
    setMode(next);
  };

  const retry = () => {
    setStatus('loading');
    setAttempt((value) => value + 1);
  };

  const ready = status === 'ready';
  const googleLink = (
    <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={CONTROL} data-testid="immersive-map-google-link">
      <ExternalLink className="h-4 w-4" aria-hidden />
      {t(exact ? 'publicProperty.location.openGoogleMapsExact' : 'publicProperty.location.openGoogleMaps')}
      <span className="sr-only">{t('publicProperty.location.newTab')}</span>
    </a>
  );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        sheetOnPhone={false}
        data-testid="immersive-map"
        onCloseAutoFocus={(event) => {
          const target = restoreFocusTo?.();
          if (!target) return;
          event.preventDefault();
          target.focus();
        }}
        className="left-0 top-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-[#0b1220] p-0 font-sans text-white sm:rounded-none [&>button]:hidden"
      >
        <div className="flex items-start justify-between gap-3 px-4 py-3">
          <div className="min-w-0 space-y-1">
            <DialogTitle className="truncate text-base font-semibold text-white">{name}</DialogTitle>
            <DialogDescription className="flex items-start gap-2 text-sm text-white/80">
              {exact ? (
                <MapPin aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-[#ea4335]" />
              ) : (
                <span aria-hidden className="mt-1 inline-block h-3 w-3 shrink-0 rounded-full border-2" style={{ borderColor: AREA_STROKE, backgroundColor: AREA_FILL }} />
              )}
              <span>{t(exact ? 'publicProperty.location.viewer.exactLegend' : 'publicProperty.location.viewer.legend', { place: placeName })}</span>
            </DialogDescription>
          </div>
          <DialogClose className={ICON_CONTROL}>
            <X className="h-5 w-5" aria-hidden />
            <span className="sr-only">{t('shared.close')}</span>
          </DialogClose>
        </div>

        <div className="relative min-h-0 flex-1 bg-black">
          <div ref={setContainer} className="absolute inset-0" data-testid="immersive-map-host" />
          {status === 'loading' ? (
            <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 text-center text-white/85" data-testid="immersive-map-loading">
              <LoaderCircle className="h-8 w-8 animate-spin motion-reduce:animate-none" aria-hidden />
              <p>{t('publicProperty.location.viewer.loading')}</p>
            </div>
          ) : null}
          {status === 'unsupported' || status === 'failed' ? (
            <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-6 text-center" data-testid="immersive-map-error">
              <p className="max-w-md text-base font-semibold">
                {t(status === 'unsupported' ? 'publicProperty.location.viewer.unsupported' : 'publicProperty.location.viewer.failed')}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {status === 'failed' ? (
                  <button type="button" className={CONTROL} onClick={retry}>
                    <RotateCcw className="h-4 w-4" aria-hidden />
                    {t('publicProperty.location.viewer.retry')}
                  </button>
                ) : null}
                {googleLink}
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-3" role="toolbar" aria-label={t('publicProperty.location.viewer.controls')}>
          <button type="button" className={CONTROL} onClick={calm ? recenter : replay} disabled={!ready}>
            <RotateCcw className="h-4 w-4" aria-hidden />
            {t(calm ? 'publicProperty.location.viewer.recenter' : 'publicProperty.location.viewer.replay')}
          </button>
          <button type="button" className={CONTROL} onClick={toggleOrbit} disabled={!ready} aria-pressed={orbiting}>
            {orbiting ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
            {t(orbiting ? 'publicProperty.location.viewer.stopOrbit' : 'publicProperty.location.viewer.orbit')}
          </button>
          <button type="button" className={CONTROL} onClick={toggleMode} disabled={!ready}>
            {mode === 'HYBRID' ? <MapIcon className="h-4 w-4" aria-hidden /> : <Satellite className="h-4 w-4" aria-hidden />}
            {t(mode === 'HYBRID' ? 'publicProperty.location.viewer.showMap' : 'publicProperty.location.viewer.showSatellite')}
          </button>
          {googleLink}
        </div>

        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>
      </DialogContent>
    </Dialog>
  );
}
