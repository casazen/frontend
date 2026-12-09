import { useEffect, useId, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  Check,
  ChevronDown,
  Maximize2,
  FileSearch,
  Hand,
  Languages,
  Megaphone,
  MessageSquareText,
  PenLine,
  ScanLine,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Star,
  Tags,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { sitePageById } from '../site-pages';
import { ShotCrop, type ShotFade, type ShotRect } from './shot-crop';
import { IconTile, type Tint } from './site-blocks';
import { usePlayOnView } from './use-play-on-view';
import { useTilt } from './use-tilt';

type Mode = 'suggest' | 'approve' | 'auto';
type Filter = 'all' | Mode;

type TaskKey =
  | 'messages'
  | 'agents'
  | 'autopilot'
  | 'ask'
  | 'listing'
  | 'price'
  | 'checkin'
  | 'translation'
  | 'suppliers'
  | 'marketing'
  | 'reviews'
  | 'mandates';

const MODES: readonly Mode[] = ['suggest', 'approve', 'auto'];
const FILTERS: readonly Filter[] = ['all', ...MODES];

const MODE_ICON: Record<Mode, LucideIcon> = { suggest: Sparkles, approve: Hand, auto: Zap };

const AUTOMATIONS: readonly { key: TaskKey; icon: LucideIcon; tint: Tint; mode: Mode }[] = [
  { key: 'messages', icon: MessageSquareText, tint: 'terra', mode: 'approve' },
  { key: 'agents', icon: Bot, tint: 'salvia', mode: 'auto' },
  { key: 'autopilot', icon: ShieldCheck, tint: 'savoia', mode: 'approve' },
  { key: 'ask', icon: SearchCheck, tint: 'ink', mode: 'approve' },
  { key: 'listing', icon: PenLine, tint: 'ametista', mode: 'suggest' },
  { key: 'price', icon: Tags, tint: 'terra', mode: 'suggest' },
  { key: 'checkin', icon: ScanLine, tint: 'salvia', mode: 'auto' },
  { key: 'translation', icon: Languages, tint: 'savoia', mode: 'suggest' },
  { key: 'suppliers', icon: Wrench, tint: 'ink', mode: 'suggest' },
  { key: 'marketing', icon: Megaphone, tint: 'ametista', mode: 'approve' },
  { key: 'reviews', icon: Star, tint: 'terra', mode: 'approve' },
  { key: 'mandates', icon: FileSearch, tint: 'savoia', mode: 'suggest' },
];

const COUNTS: Record<Filter, number> = {
  all: AUTOMATIONS.length,
  suggest: AUTOMATIONS.filter((task) => task.mode === 'suggest').length,
  approve: AUTOMATIONS.filter((task) => task.mode === 'approve').length,
  auto: AUTOMATIONS.filter((task) => task.mode === 'auto').length,
};

interface Screen {
  src: string;
  wide: ShotRect;
  narrow: ShotRect;
  fade?: ShotFade;
  narrowFade?: ShotFade;
  source?: { w: number; h: number };
  phone?: boolean;
}

// Every crop is 16:10. The wide one fills a card of about 500 px on a desktop and the narrow one about 320 px on a phone, so the
// app's text is never shown at less than about 1/1.6 of its pixels: a phone gets a tighter window of the same file, which costs
// no second download. The check-in is the guest's phone, so it stays portrait and is shown near its own size.
const CROPS: Record<TaskKey, Screen> = {
  messages: { src: '/site/ai/assistant.webp', wide: { x: 716, y: 318, w: 800, h: 500 }, narrow: { x: 716, y: 524, w: 496, h: 310 } },
  agents: { src: '/site/ai/routines.webp', wide: { x: 300, y: 400, w: 644, h: 402 }, narrow: { x: 328, y: 430, w: 496, h: 310 }, narrowFade: 'both' },
  autopilot: { src: '/site/ai/autopilot.webp', wide: { x: 480, y: 488, w: 640, h: 400 }, narrow: { x: 496, y: 130, w: 496, h: 310 } },
  ask: { src: '/site/ai/ask.webp', wide: { x: 427, y: 270, w: 752, h: 470 }, narrow: { x: 440, y: 384, w: 496, h: 310 } },
  listing: { src: '/site/ai/listing.webp', wide: { x: 428, y: 64, w: 744, h: 465 }, narrow: { x: 456, y: 196, w: 496, h: 310 } },
  price: {
    src: '/site/ai/price.webp',
    wide: { x: 330, y: 356, w: 760, h: 475 },
    narrow: { x: 344, y: 500, w: 528, h: 330 },
    fade: 'right',
    narrowFade: 'right',
  },
  checkin: {
    src: '/site/checkin-poster.webp',
    source: { w: 390, h: 780 },
    wide: { x: 20, y: 180, w: 350, h: 400 },
    narrow: { x: 20, y: 196, w: 350, h: 260 },
    phone: true,
  },
  translation: { src: '/site/ai/assistant.webp', wide: { x: 704, y: 220, w: 800, h: 500 }, narrow: { x: 712, y: 320, w: 496, h: 310 } },
  suppliers: { src: '/site/ai/request.webp', wide: { x: 346, y: 600, w: 640, h: 400 }, narrow: { x: 348, y: 632, w: 496, h: 310 } },
  // The idea card stops above its body: the preview there shows the campaign's merge tag ({{nome}}) as the app stores it.
  marketing: { src: '/site/ai/marketing.webp', wide: { x: 310, y: 322, w: 410, h: 256 }, narrow: { x: 310, y: 322, w: 410, h: 256 } },
  reviews: {
    src: '/site/ai/reviews.webp',
    wide: { x: 716, y: 404, w: 800, h: 500 },
    narrow: { x: 732, y: 555, w: 480, h: 300 },
    fade: 'both',
    narrowFade: 'both',
  },
  mandates: { src: '/site/ai/mandate.webp', wide: { x: 516, y: 186, w: 568, h: 355 }, narrow: { x: 528, y: 186, w: 496, h: 310 } },
};

// The English page shows the same windows captured with the app in English.
const CROPS_EN: Partial<Record<TaskKey, Screen>> = {
  messages: { ...CROPS.messages, src: '/site/ai/assistant-en.webp' },
  autopilot: { src: '/site/ai/autopilot-en.webp', wide: { x: 480, y: 500, w: 640, h: 400 }, narrow: { x: 496, y: 120, w: 496, h: 310 } },
  translation: { ...CROPS.translation, src: '/site/ai/assistant-en.webp' },
};

const TRUST = ['privacy', 'test', 'log', 'notice'] as const;
const EXAMPLES = ['example1', 'example2', 'example3'] as const;

// The visible cards always fill whole rows of a 12-column grid: a row holds up to `perRow` cards and the rows share them out
// evenly, so five cards are three and two, never four and a lonely one beside empty cells.
function rowSpans(count: number, perRow: number): number[] {
  const rows = Math.ceil(count / perRow);
  const spans: number[] = [];
  for (let row = 0; row < rows; row += 1) {
    const size = Math.floor(count / rows) + (row < count % rows ? 1 : 0);
    for (let n = 0; n < size; n += 1) spans.push(12 / size);
  }
  return spans;
}

function shows(filter: Filter, mode: Mode): boolean {
  return filter === 'all' || filter === mode;
}

function narrowCrop({ x, y, w, h }: ShotRect, source: { w: number; h: number }): CSSProperties {
  return { '--n-cx': x / source.w, '--n-cy': y / source.h, '--n-cw': w / source.w, '--n-ch': h / source.h, '--n-ar': w / h } as CSSProperties;
}

function ModeBadge({ mode }: { mode: Mode }) {
  const { t } = useTranslation();
  const Icon = MODE_ICON[mode];
  return (
    <span className="cz-cat-badge" data-mode={mode}>
      <Icon aria-hidden="true" strokeWidth={2.25} />
      {t(`site.autonomy.modes.${mode}.badge`)}
    </span>
  );
}

function ModeIcon({ mode }: { mode: Mode }) {
  const Icon = MODE_ICON[mode];
  return (
    <span className="cz-cat-mode-icon" data-mode={mode} aria-hidden="true">
      <Icon strokeWidth={2.25} />
    </span>
  );
}

function Dial() {
  const { t } = useTranslation();
  const stage = useTilt<HTMLDivElement>(6);
  usePlayOnView(stage);
  return (
    <div ref={stage} className="cz-cat-dial" aria-hidden="true" data-play="">
      <div className="cz-cat-dial__disc">
        <svg className="cz-cat-dial__gauge" viewBox="0 0 220 120" focusable="false">
          <path className="cz-cat-dial__ticks" d="M 30 110 A 80 80 0 0 1 190 110" pathLength={180} />
          {MODES.map((mode, index) => (
            <path
              key={mode}
              className="cz-cat-dial__arc"
              data-mode={mode}
              d="M 14 110 A 96 96 0 0 1 206 110"
              pathLength={180}
              strokeDasharray="48 400"
              strokeDashoffset={-(index * 60 + 6)}
            />
          ))}
        </svg>
        {MODES.map((mode) => {
          const Icon = MODE_ICON[mode];
          return (
            <span key={mode} className="cz-cat-dial__mark" data-mode={mode}>
              <Icon strokeWidth={2.25} />
            </span>
          );
        })}
        <span className="cz-cat-dial__needle" />
        <span className="cz-cat-dial__hub" />
        <span className="cz-cat-dial__readout">
          {FILTERS.map((option) => (
            <span key={option} className="cz-cat-dial__count" data-mode={option}>
              {COUNTS[option]}
            </span>
          ))}
          <span className="cz-cat-dial__unit">{t('site.autonomy.unit')}</span>
        </span>
      </div>
    </div>
  );
}

function Panel({ filter, active }: { filter: Filter; active: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="cz-cat-panel" data-mode={filter} data-active={active ? '' : undefined}>
      {filter === 'all' ? (
        <>
          <p className="cz-cat-panel__title">{t('site.autonomy.note')}</p>
          <p className="cz-cat-panel__text">{t('site.autonomy.start')}</p>
          <ol className="cz-cat-ladder">
            {MODES.map((mode) => (
              <li key={mode}>
                <ModeBadge mode={mode} />
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          <p className="cz-cat-panel__title">
            <ModeIcon mode={filter} />
            <span>{t(`site.autonomy.modes.${filter}.title`)}</span>
          </p>
          <p className="cz-cat-panel__text">{t(`site.autonomy.modes.${filter}.text`)}</p>
          <ul className="cz-cat-examples">
            {EXAMPLES.map((example) => (
              <li key={example}>
                <Check aria-hidden="true" strokeWidth={2.5} />
                <span>{t(`site.autonomy.modes.${filter}.${example}`)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Shot({ task, alt }: { task: TaskKey; alt: string }) {
  const { i18n } = useTranslation();
  const screen = (i18n.language === 'en' && CROPS_EN[task]) || CROPS[task];
  const source = screen.source ?? { w: 1600, h: 1000 };
  return (
    <div
      className={`cz-cat-shot${screen.phone ? ' cz-cat-shot--phone' : ''}`}
      style={narrowCrop(screen.narrow, source)}
      data-narrow-fade={screen.narrowFade}
    >
      <ShotCrop src={screen.src} crop={screen.wide} source={source} alt={alt} fade={screen.fade} />
    </div>
  );
}

export function AutonomyCatalogue({ variant = 'compact' }: { variant?: 'compact' | 'expanded' }) {
  const { t, i18n } = useTranslation();
  const uid = useId();
  const [filter, setFilter] = useState<Filter>('all');
  const [deals, setDeals] = useState(0);
  const expanded = variant === 'expanded';

  const visible = AUTOMATIONS.filter((task) => shows(filter, task.mode)).map((task) => task.key);
  const twoSpans = rowSpans(visible.length, 2);
  const wideSpans = rowSpans(visible.length, expanded ? 2 : 4);

  const choose = (next: Filter) => {
    setFilter(next);
    setDeals((count) => count + 1);
  };

  // A link to one task (#ai-price) must land on it even when the filter hides it: the filter goes back to all, then the page
  // scrolls once the card is shown again.
  useEffect(() => {
    if (!expanded) return;
    let frame = 0;
    const reveal = () => {
      const task = AUTOMATIONS.find((item) => `#ai-${item.key}` === window.location.hash);
      const target = task ? document.getElementById(`ai-${task.key}`) : null;
      if (!task || !target?.closest('li')?.hidden) return;
      setFilter('all');
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => document.getElementById(`ai-${task.key}`)?.scrollIntoView());
    };
    window.addEventListener('hashchange', reveal);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', reveal);
    };
  }, [expanded]);

  const label = (filter: Filter) => (filter === 'all' ? t('site.autonomy.all') : t(`site.autonomy.modes.${filter}.badge`));
  const screenHref = (task: TaskKey) => ((i18n.language === 'en' && CROPS_EN[task]) || CROPS[task]).src;

  return (
    <section id="automazioni" className="cz-cat" data-variant={variant} aria-labelledby={`${uid}-title`}>
      <div className="cz-cat-inner">
        <div className="cz-cat-head">
          <div className="cz-cat-heading">
            <h2 id={`${uid}-title`} className="cz-cat-title">
              {t('site.autonomy.title')}
            </h2>
            <p className="cz-cat-intro">{t('site.autonomy.intro')}</p>
          </div>

          <fieldset className="cz-cat-console">
            <legend className="cz-cat-legend">{t('site.autonomy.legend')}</legend>
            <Dial />
            <div className="cz-cat-segments">
              {FILTERS.map((option) => (
                <label key={option} className="cz-cat-segment" data-mode={option}>
                  <input
                    type="radio"
                    className="cz-cat-radio"
                    name={`${uid}-filter`}
                    value={option}
                    checked={filter === option}
                    onChange={() => choose(option)}
                    aria-label={t('site.autonomy.option', { label: label(option), total: COUNTS[option] })}
                  />
                  <span className="cz-cat-segment__label">{label(option)}</span>
                  <span className="cz-cat-segment__count">
                    <span className="cz-cat-segment__dot" aria-hidden="true" />
                    {COUNTS[option]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="cz-cat-panels">
            <p className="sr-only" role="status">
              {t('site.autonomy.live', { total: COUNTS[filter] })}
            </p>
            {FILTERS.map((option) => (
              <Panel key={option} filter={option} active={option === filter} />
            ))}
          </div>
        </div>

        <ul className="cz-cat-grid" data-deal={deals === 0 ? undefined : deals % 2 === 0 ? 'b' : 'a'}>
          {AUTOMATIONS.map(({ key, icon, tint, mode }) => {
            const index = visible.indexOf(key);
            const shown = index >= 0;
            const style = shown
              ? ({ '--cz-cat-i': index, '--cz-cat-two': twoSpans[index], '--cz-cat-wide': wideSpans[index] } as CSSProperties)
              : undefined;
            const titleId = expanded ? `ai-${key}` : `${uid}-${key}`;
            const title = t(`site.autonomy.tasks.${key}.title`);
            return (
              <li
                key={key}
                className="cz-cat-card"
                data-mode={mode}
                data-whole={shown && wideSpans[index] === 12 && expanded ? '' : undefined}
                hidden={!shown}
                style={style}
              >
                {expanded ? <Shot task={key} alt={t(`site.autonomy.tasks.${key}.alt`)} /> : null}
                <div className="cz-cat-card__body">
                  <IconTile icon={icon} tint={tint} className="cz-cat-card__icon" />
                  <h3 id={titleId} className="cz-cat-card__title">
                    {title}
                  </h3>
                  <ModeBadge mode={mode} />
                  {expanded ? (
                    <>
                      <p className="cz-cat-card__text">{t(`site.autonomy.tasks.${key}.text`)}</p>
                      <a className="cz-cat-card__link" href={screenHref(key)}>
                        {t('site.autonomy.fullScreen')}
                        <span className="sr-only">: {title}</span>
                        <Maximize2 aria-hidden="true" />
                      </a>
                    </>
                  ) : (
                    <>
                      <p className="cz-cat-card__line">{t(`site.autonomy.tasks.${key}.line`)}</p>
                      <details className="cz-cat-card__more">
                        <summary aria-describedby={titleId}>
                          <span>{t('site.autonomy.details')}</span>
                          <ChevronDown aria-hidden="true" />
                        </summary>
                        <p>{t(`site.autonomy.tasks.${key}.text`)}</p>
                      </details>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {expanded ? (
          <p className="cz-cat-caption">{t('site.autonomy.caption')}</p>
        ) : (
          <div className="cz-cat-foot">
            <ul className="cz-cat-trust">
              {TRUST.map((item) => (
                <li key={item}>
                  <BadgeCheck aria-hidden="true" strokeWidth={2} />
                  <span>{t(`site.autonomy.trust.${item}`)}</span>
                </li>
              ))}
            </ul>
            <a className="cz-cat-more" href={`${sitePageById('aiPms').path}#automazioni`}>
              {t('site.autonomy.more')}
              <ArrowRight aria-hidden="true" />
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
