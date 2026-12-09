import { useId, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Building2, Check, House, Sun, Wrench, type LucideIcon } from 'lucide-react';
import type { TourArea } from '@/lib/guided-demo/scenario';
import { sitePageById } from '../site-pages';
import { TourEntry } from './demo-tour';
import { ShotCrop, type ShotRect } from './shot-crop';
import { SecondaryLink } from './site-blocks';
import { useTilt } from './use-tilt';

type AreaId = 'short' | 'long' | 'agency' | 'supplier';

interface AreaFace {
  id: AreaId;
  icon: LucideIcon;
  src: string;
  wide: ShotRect;
  narrow: ShotRect;
  // The phone's crop of the supplier list stops between the «Quando» and «Dove» columns: the cut rows fade out instead of ending on a hard edge.
  narrowFade?: 'right';
  more: string;
  tour?: TourArea;
}

const SHOT = { w: 1600, h: 1000 };

// Each crop is at most about 1.6 source pixels per CSS pixel of the screen in the face (632 px on a desktop, 327 px on a 390 px
// phone), so the text of the app stays readable: a phone gets a tighter crop of the same file, not the whole screen made smaller.
// Every edge falls on a gutter of the app (between cards, columns or table rows), never through a word.
const FACES: readonly AreaFace[] = [
  {
    id: 'short',
    icon: Sun,
    src: '/site/ai/cockpit.webp',
    wide: { x: 304, y: 182, w: 752, h: 470 },
    narrow: { x: 1090, y: 400, w: 480, h: 360 },
    more: sitePageById('shortRent').path,
    tour: 'short',
  },
  {
    id: 'long',
    icon: House,
    src: '/site/ai/long-lease.webp',
    wide: { x: 940, y: 500, w: 650, h: 406 },
    narrow: { x: 956, y: 531, w: 560, h: 420 },
    more: sitePageById('longRent').path,
    tour: 'long',
  },
  {
    id: 'agency',
    icon: Building2,
    src: '/site/ai/mandate.webp',
    wide: { x: 530, y: 140, w: 530, h: 331 },
    narrow: { x: 530, y: 186, w: 530, h: 398 },
    more: '#prezzi',
  },
  {
    id: 'supplier',
    icon: Wrench,
    src: '/site/ai/supplier-requests.webp',
    wide: { x: 316, y: 362, w: 750, h: 469 },
    narrow: { x: 326, y: 342, w: 520, h: 390 },
    narrowFade: 'right',
    more: sitePageById('suppliers').path,
  },
];

const FACTS = ['fact1', 'fact2', 'fact3'] as const;

function faceIndex(area: AreaId): number {
  return Math.max(0, FACES.findIndex((face) => face.id === area));
}

// The prism always takes the short way round: from the fourth face to the first is one step forward, never three back.
function shortestStep(from: AreaId, to: AreaId): number {
  const forward = (faceIndex(to) - faceIndex(from) + FACES.length) % FACES.length;
  return forward > FACES.length / 2 ? forward - FACES.length : forward;
}

function narrowCrop({ x, y, w, h }: ShotRect): CSSProperties {
  return { '--n-cx': x / SHOT.w, '--n-cy': y / SHOT.h, '--n-cw': w / SHOT.w, '--n-ch': h / SHOT.h } as CSSProperties;
}

export function AreaPrism() {
  const { t } = useTranslation();
  const id = useId();
  const stage = useTilt<HTMLDivElement>(4);
  const [view, setView] = useState<{ area: AreaId; turn: number; moves: number }>({ area: 'short', turn: 0, moves: 0 });

  const choose = (area: AreaId) => {
    setView((current) =>
      current.area === area ? current : { area, turn: current.turn + shortestStep(current.area, area), moves: current.moves + 1 },
    );
  };

  const titleOf = (area: AreaId) => t(`site.areas.${area}.title`);

  return (
    <section
      className="cz-prism-band"
      aria-labelledby={`${id}-title`}
      data-turned={view.moves > 0 ? '' : undefined}
    >
      <div className="cz-prism-card">
        <fieldset className="cz-prism-choices">
          <legend className="cz-prism-legend">
            <h2 id={`${id}-title`} className="cz-prism-title">{t('site.areas.title')}</h2>
          </legend>
          <p className="cz-prism-intro">{t('site.areas.intro')}</p>
          <div className="cz-prism-options">
            {FACES.map(({ id: area, icon: Icon }) => (
              <label key={area} className="cz-prism-option" data-area={area}>
                <input
                  type="radio"
                  className="cz-prism-radio"
                  name={`${id}-area`}
                  value={area}
                  checked={view.area === area}
                  onChange={() => choose(area)}
                  aria-labelledby={`${id}-${area}-title`}
                  aria-describedby={`${id}-${area}-line`}
                />
                <span className="cz-prism-option__icon" aria-hidden="true">
                  <Icon strokeWidth={1.75} />
                </span>
                <span className="cz-prism-option__text">
                  <span id={`${id}-${area}-title`} className="cz-prism-option__title">{titleOf(area)}</span>
                  <span className="cz-prism-option__pill" aria-hidden="true">{t(`site.areas.${area}.pill`)}</span>
                  <span id={`${id}-${area}-line`} className="cz-prism-option__line">{t(`site.areas.${area}.line`)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="cz-prism-view">
          <figure className="cz-prism-figure" data-area={view.area}>
            <div ref={stage} className="cz-prism-stage">
              <div className="cz-prism-tilt">
                <div className="cz-prism" style={{ '--turn': view.turn } as CSSProperties}>
                  {FACES.map((face, index) => {
                    const shown = face.id === view.area;
                    return (
                      <div
                        key={face.id}
                        className={`cz-prism__face cz-prism__face--${index + 1}`}
                        data-area={face.id}
                        aria-hidden={shown ? undefined : true}
                      >
                        <div className="cz-prism__bar" aria-hidden="true">
                          <span className="cz-prism__dots" />
                          <span className="cz-prism__label">{t(`site.areas.${face.id}.screen`)}</span>
                        </div>
                        <div className="cz-prism__screen" style={narrowCrop(face.narrow)} data-narrow-fade={face.narrowFade}>
                          <ShotCrop src={face.src} crop={face.wide} source={SHOT} alt={shown ? t(`site.areas.${face.id}.alt`) : ''} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div key={view.moves} className="cz-prism-floor" aria-hidden="true" />
            </div>
            <figcaption className="cz-prism-caption">{t('site.areas.caption')}</figcaption>
          </figure>

          <div className="cz-prism-answer">
            <p className="cz-prism-live" aria-live="polite" data-area={view.area}>
              {t('site.areas.live', { area: titleOf(view.area) })}
            </p>

            {FACES.map((face) => (
              <div key={face.id} className="cz-prism-panel" data-area={face.id} hidden={face.id !== view.area}>
                <ul className="cz-prism-facts">
                  {FACTS.map((fact) => (
                    <li key={fact}>
                      <span className="cz-prism-check" aria-hidden="true">
                        <Check strokeWidth={2.5} />
                      </span>
                      <span>{t(`site.areas.${face.id}.${fact}`)}</span>
                    </li>
                  ))}
                </ul>
                <div className="cz-prism-steps">
                  {face.tour ? (
                    <>
                      <TourEntry area={face.tour} secondary />
                      <a className="cz-prism-more" href={face.more}>
                        {t(`site.areas.${face.id}.more`)}
                        <ArrowRight aria-hidden="true" />
                      </a>
                      <p className="cz-prism-note">{t('site.areas.demoNote')}</p>
                    </>
                  ) : (
                    <SecondaryLink href={face.more}>{t(`site.areas.${face.id}.more`)}</SecondaryLink>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
