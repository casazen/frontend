import { useEffect, useId, useRef, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowUpRight,
  Calculator,
  Clock,
  Coins,
  EyeOff,
  FileUp,
  FlaskConical,
  IdCard,
  KeyRound,
  MessageSquare,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Tags,
  X,
  type LucideIcon,
} from 'lucide-react';
import { CasaZenMark } from '@/components/brand/casazen-mark';
import { ShotCrop, type ShotRect } from './shot-crop';
import { usePlayOnView } from './use-play-on-view';
import { useTilt } from './use-tilt';

type Layer = 'you' | 'ai' | 'rules' | 'data';

const LAYERS_TOP_DOWN: readonly Layer[] = ['you', 'ai', 'rules', 'data'];

const ROUTINES_CROP: ShotRect = { x: 312, y: 422, w: 1260, h: 370 };
const DECISION_CROP: ShotRect = { x: 732, y: 708, w: 366, h: 64 };

type BarTone = 'terra' | 'savoia' | 'salvia';

const CALENDAR_ROWS = 3;
const CALENDAR_DAYS = 7;
const CALENDAR_BARS: readonly {
  row: number;
  from: number;
  nights: number;
  tone: BarTone;
}[] = [
  { row: 1, from: 1, nights: 3, tone: 'terra' },
  { row: 1, from: 5, nights: 3, tone: 'salvia' },
  { row: 2, from: 2, nights: 4, tone: 'savoia' },
  { row: 3, from: 1, nights: 2, tone: 'salvia' },
  { row: 3, from: 4, nights: 4, tone: 'terra' },
];

const RULE_CHIPS: readonly {
  key: 'cin' | 'alloggiati' | 'tax';
  icon: LucideIcon;
}[] = [
  { key: 'cin', icon: ShieldCheck },
  { key: 'tax', icon: Coins },
  { key: 'alloggiati', icon: Clock },
];

// The labels and their leader lines, in em of the board (`.cz-pillar-board`, 28 × 28.5 em): `dot` is the right corner of the slab
// in the exploded state, measured on the rendered scene, and `top` is where the label starts. The board scales with its font size,
// so the lines stay on the slabs at every width.
const LABEL_LEFT = 17.4;
const TITLE_MIDDLE = 0.74;
const CALLOUTS: Record<Layer, { dot: [number, number]; top: number }> = {
  you: { dot: [15.35, 8.1], top: 3.4 },
  ai: { dot: [15.15, 13.3], top: 9.5 },
  rules: { dot: [14.95, 18.15], top: 15.5 },
  data: { dot: [14.8, 22.75], top: 22.7 },
};

function leaderPoints(layer: Layer): string {
  const { dot, top } = CALLOUTS[layer];
  const y = top + TITLE_MIDDLE;
  return `${dot[0]},${dot[1]} ${LABEL_LEFT - 0.75},${y} ${LABEL_LEFT - 0.2},${y}`;
}

function GyroBody({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return (
    <div aria-hidden="true" className={`cz-pillar-gyro ${className}`} style={style}>
      <div className="cz-pillar-gyro__glow" />
      <div className="cz-pillar-gyro__ring cz-pillar-gyro__ring--back">
        <div className="cz-pillar-gyro__orbit">
          <span className="cz-pillar-gyro__dot" />
        </div>
      </div>
      <div className="cz-pillar-gyro__disc">
        <CasaZenMark tone="dark" className="cz-pillar-gyro__mark" />
      </div>
      <div className="cz-pillar-gyro__ring cz-pillar-gyro__ring--front">
        <div className="cz-pillar-gyro__orbit">
          <span className="cz-pillar-gyro__dot" />
        </div>
      </div>
    </div>
  );
}

/**
 * The AI of CasaZen as one ring around the house of the logo. The ring is drawn twice, each copy clipped to one half, with the back
 * half before the disc and the front half after it: the ring passes behind and in front of the disc without the two crossing in 3D.
 */
export function AiGyro({ size = 160 }: { size?: number }) {
  return <GyroBody style={{ width: size, height: size }} />;
}

function CalendarSlab() {
  const cells = Array.from({ length: CALENDAR_ROWS * CALENDAR_DAYS }, (_, index) => index);
  return (
    <div className="cz-pillar-calendar">
      {cells.map((cell) => (
        <span
          key={cell}
          className="cz-pillar-calendar__day"
          style={{
            gridRow: Math.floor(cell / CALENDAR_DAYS) + 1,
            gridColumn: (cell % CALENDAR_DAYS) + 1,
          }}
        />
      ))}
      {CALENDAR_BARS.map((bar) => (
        <span
          key={`${bar.row}-${bar.from}`}
          className="cz-pillar-calendar__stay"
          data-tone={bar.tone}
          style={{
            gridRow: bar.row,
            gridColumn: `${bar.from} / span ${bar.nights}`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * The /pms-ai hero: an AI PMS taken apart into its four layers, the host's data at the bottom and the host's decision on top. The
 * slabs are a picture (hidden from assistive technology); what they mean is the ordered list next to them, real text that is also
 * what the leader lines point from.
 */
export function PillarHeroVisual() {
  const { t, i18n } = useTranslation();
  const tilt = useTilt<HTMLElement>(6);
  const board = useRef<HTMLDivElement>(null);
  usePlayOnView(board);
  return (
    <figure ref={tilt} className="cz-pillar-hero">
      <div ref={board} className="cz-pillar-board" data-play="">
        <div className="cz-pillar-stage" aria-hidden="true">
          <div className="cz-pillar-stack">
            <div className="cz-pillar-layer" data-layer="data" style={{ '--i': 0 } as CSSProperties}>
              <div className="cz-pillar-shade" />
              <div className="cz-pillar-slab">
                <div className="cz-pillar-slab__face">
                  <CalendarSlab />
                </div>
              </div>
            </div>
            <div className="cz-pillar-layer" data-layer="rules" style={{ '--i': 1 } as CSSProperties}>
              <div className="cz-pillar-shade" />
              <div className="cz-pillar-slab">
                <div className="cz-pillar-slab__face">
                  <ul className="cz-pillar-chips">
                    {RULE_CHIPS.map(({ key, icon: Icon }) => (
                      <li key={key} className="cz-pillar-chip">
                        <Icon aria-hidden="true" strokeWidth={2} />
                        {t(`site.pillar.hero.chips.${key}`)}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
            <div className="cz-pillar-layer" data-layer="ai" style={{ '--i': 2 } as CSSProperties}>
              <div className="cz-pillar-shade" />
              <div className="cz-pillar-slab">
                <div className="cz-pillar-slab__face">
                  <ShotCrop src="/site/ai/routines.webp" crop={ROUTINES_CROP} loading="eager" className="cz-pillar-shot" />
                </div>
              </div>
            </div>
            <div className="cz-pillar-layer" data-layer="you" style={{ '--i': 3 } as CSSProperties}>
              <div className="cz-pillar-shade" />
              <div className="cz-pillar-slab">
                <div className="cz-pillar-slab__face">
                  <ShotCrop
                    src={i18n.language === 'en' ? '/site/ai/assistant-en.webp' : '/site/ai/assistant.webp'}
                    crop={DECISION_CROP}
                    loading="eager"
                    className="cz-pillar-shot"
                  />
                </div>
              </div>
            </div>
            <div className="cz-pillar-float">
              <GyroBody className="cz-pillar-gyro--hero" />
            </div>
          </div>
        </div>
        <svg className="cz-pillar-leaders" viewBox="0 0 28 28.5" aria-hidden="true" focusable="false">
          {LAYERS_TOP_DOWN.map((layer) => (
            <g key={layer} data-layer={layer}>
              <polyline points={leaderPoints(layer)} />
              <circle cx={CALLOUTS[layer].dot[0]} cy={CALLOUTS[layer].dot[1]} r={0.24} />
            </g>
          ))}
        </svg>
        <ol className="cz-pillar-layers" aria-label={t('site.pillar.hero.label')}>
          {LAYERS_TOP_DOWN.map((layer) => (
            <li
              key={layer}
              data-layer={layer}
              className="cz-pillar-label"
              style={
                {
                  '--top': `${CALLOUTS[layer].top}em`,
                  '--left': `${LABEL_LEFT}em`,
                } as CSSProperties
              }
            >
              <strong>{t(`site.pillar.hero.layers.${layer}.title`)}</strong>
              <span>{t(`site.pillar.hero.layers.${layer}.text`)}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="cz-pillar-caption">{t('site.pillar.hero.caption')}</figcaption>
    </figure>
  );
}

// The date the content of /pms-ai was last checked, for <time>: it changes together with `site.pillar.summary.updated`.
const UPDATED_ON = '2026-12-09';

export function PillarSummary() {
  const { t } = useTranslation();
  const labelId = useId();
  return (
    <aside aria-labelledby={labelId} className="cz-pillar-summary">
      <div className="cz-pillar-summary__card">
        <p id={labelId} className="cz-pillar-summary__label">
          {t('site.pillar.summary.label')}
        </p>
        <p className="cz-pillar-summary__text">
          {t('site.pillar.summary.lead')} <dfn>{t('site.pillar.summary.term')}</dfn> {t('site.pillar.summary.definition')}
        </p>
        <p className="cz-pillar-summary__updated">
          <time dateTime={UPDATED_ON}>{t('site.pillar.summary.updated')}</time>
        </p>
      </div>
    </aside>
  );
}

const TOC: readonly { id: string; key: string }[] = [
  { id: 'cosa-e', key: 'what' },
  { id: 'prova', key: 'try' },
  { id: 'automazioni', key: 'tasks' },
  { id: 'differenze', key: 'differences' },
  { id: 'limiti', key: 'limits' },
  { id: 'prezzi', key: 'pricing' },
  { id: 'domande', key: 'questions' },
];

/**
 * The chips of the page's sections, pinned under the header. Which one is current is written on the link by an observer, never kept
 * in React state, so the server HTML and the first client render are the same and scrolling renders nothing.
 */
export function PillarToc() {
  const { t } = useTranslation();
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = nav.current;
    const scroller = root?.querySelector<HTMLElement>('ol');
    if (!root || !scroller || typeof IntersectionObserver === 'undefined') return;
    const targets = TOC.map(({ id }) => document.getElementById(id)).filter((target): target is HTMLElement => target !== null);
    if (targets.length === 0) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let current: string | null = null;
    let line = 0;
    let observer: IntersectionObserver | null = null;
    let frame = 0;

    const mark = (id: string | null) => {
      if (id === current) return;
      current = id;
      for (const link of root.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
        if (link.getAttribute('href') !== `#${id}`) {
          link.removeAttribute('aria-current');
          continue;
        }
        link.setAttribute('aria-current', 'true');
        if (scroller.scrollWidth > scroller.clientWidth) {
          scroller.scrollTo({ left: link.offsetLeft - (scroller.clientWidth - link.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' });
        }
      }
    };

    // The current section is the last one whose top has passed a line just under the bar. The observer only says when a target
    // crosses that line, so it works the same whether the ids are on whole sections or on their headings.
    const update = () => {
      const passed = targets.filter((target) => target.getBoundingClientRect().top <= line);
      mark(passed.length > 0 ? passed[passed.length - 1].id : null);
    };

    const observe = () => {
      observer?.disconnect();
      line = Math.round(root.getBoundingClientRect().height + (parseFloat(getComputedStyle(root).top) || 0) + 24);
      observer = new IntersectionObserver(update, { rootMargin: `-${line}px 0px -${Math.max(0, window.innerHeight - line - 1)}px 0px` });
      for (const target of targets) observer.observe(target);
      update();
    };

    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(observe);
    };

    observe();
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      observer?.disconnect();
    };
  }, []);

  return (
    <nav ref={nav} aria-label={t('site.pillar.toc.label')} className="cz-pillar-toc">
      <ol className="cz-pillar-toc__list">
        {TOC.map(({ id, key }) => (
          <li key={id}>
            <a href={`#${id}`} className="cz-pillar-toc__chip">
              {t(`site.pillar.toc.items.${key}`)}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

const LIMITS: readonly { key: string; icon: LucideIcon }[] = [
  { key: 'alloggiati', icon: FileUp },
  { key: 'replies', icon: MessageSquare },
  { key: 'prices', icon: Tags },
  { key: 'accountant', icon: Calculator },
  { key: 'codes', icon: KeyRound },
];

const GUEST_DATA: readonly { key: string; icon: LucideIcon }[] = [
  { key: 'privacy', icon: EyeOff },
  { key: 'document', icon: IdCard },
  { key: 'notice', icon: Sparkles },
  { key: 'test', icon: FlaskConical },
  { key: 'log', icon: ScrollText },
];

export function AiLimits({ subprocessorsHref }: { subprocessorsHref: string }) {
  const { t } = useTranslation();
  const titleId = useId();
  const dataTitleId = useId();
  return (
    <section id="limiti" aria-labelledby={titleId} className="cz-pillar-limits">
      <div className="cz-pillar-limits__inner">
        <h2 id={titleId} className="cz-pillar-limits__title">
          {t('site.pillar.limits.title')}
        </h2>
        <p className="cz-pillar-limits__intro">{t('site.pillar.limits.intro')}</p>
        <div className="cz-pillar-limits__grid">
          <ul className="cz-pillar-limits__list" aria-labelledby={titleId}>
            {LIMITS.map(({ key, icon: Icon }) => (
              <li key={key} className="cz-pillar-limit">
                <span aria-hidden="true" className="cz-pillar-limit__icon">
                  <Icon strokeWidth={1.75} />
                  <span className="cz-pillar-limit__no">
                    <X strokeWidth={3} />
                  </span>
                </span>
                <p>
                  <strong>{t(`site.pillar.limits.items.${key}.lead`)}</strong>
                  <span>{t(`site.pillar.limits.items.${key}.text`)}</span>
                </p>
              </li>
            ))}
          </ul>
          <div className="cz-pillar-guard">
            <h3 id={dataTitleId} className="cz-pillar-guard__title">
              {t('site.pillar.limits.data.title')}
            </h3>
            <ul className="cz-pillar-guard__list" aria-labelledby={dataTitleId}>
              {GUEST_DATA.map(({ key, icon: Icon }) => (
                <li key={key}>
                  <Icon aria-hidden="true" strokeWidth={1.75} />
                  <span>{t(`site.pillar.limits.data.items.${key}`)}</span>
                </li>
              ))}
            </ul>
            <a href={subprocessorsHref} className="cz-pillar-guard__link">
              {t('site.pillar.limits.data.subprocessors')}
              <ArrowUpRight aria-hidden="true" strokeWidth={2} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
