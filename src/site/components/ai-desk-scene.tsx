import { useRef, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Languages, RotateCcw } from 'lucide-react';
import { ShotCrop, type ShotRect } from './shot-crop';
import { useTilt } from './use-tilt';

const SHOT = '/site/ai/assistant.webp';

// Rectangles of the 1600×1000 screenshot. Each crop is shown at no more than 1.6× its source pixels per CSS pixel, so the
// German of the guest and the buttons of the draft stay readable once the scene is turned in 3D.
const GUEST: ShotRect = { x: 712, y: 318, w: 600, h: 145 };
const GUEST_BUBBLE: ShotRect = { x: 727, y: 352, w: 561, h: 60 };
const DRAFT: ShotRect = { x: 713, y: 515, w: 837, h: 312 };
const DRAFT_HEAD: ShotRect = { x: 732, y: 528, w: 410, h: 70 };
const DRAFT_ACTIONS: ShotRect = { x: 732, y: 708, w: 366, h: 64 };
const APPROVE_BUTTON: ShotRect = { x: 732, y: 710, w: 152, h: 49 };

const STEPS = ['guest', 'translated', 'draft', 'approved'] as const;
const PROOF = ['commission', 'tasks', 'rules'] as const;

function percent(part: number, whole: number): string {
  return `${((part / whole) * 100).toFixed(3)}%`;
}

function ringOver(crop: ShotRect): CSSProperties {
  return {
    left: percent(APPROVE_BUTTON.x - crop.x, crop.w),
    top: percent(APPROVE_BUTTON.y - crop.y, crop.h),
    width: percent(APPROVE_BUTTON.w, crop.w),
    height: percent(APPROVE_BUTTON.h, crop.h),
  };
}

export function AiDeskScene({ core }: { core?: ReactNode }) {
  const { t } = useTranslation();
  const stage = useTilt<HTMLDivElement>(8);
  const scene = useRef<HTMLDivElement>(null);

  // The story is CSS keyed on [data-play]: taking the attribute off and putting it back, with a layout read in between so the
  // browser sees the change, starts the keyframes again without a React render.
  const replay = () => {
    const element = scene.current;
    if (!element) return;
    element.removeAttribute('data-play');
    void element.offsetWidth;
    element.setAttribute('data-play', '');
  };

  return (
    <figure className="cz-desk mx-auto w-full max-w-[40rem]">
      <div ref={stage} className="cz-desk-stage" role="group" aria-label={t('site.heroDesk.label')}>
        <ol className="sr-only">
          {STEPS.map((step) => (
            <li key={step}>{t(`site.heroDesk.steps.${step}`)}</li>
          ))}
        </ol>
        <div ref={scene} className="cz-desk-scene" data-play="">
          <div aria-hidden="true" className="cz-desk-guest cz-desk-wide">
            <ShotCrop src={SHOT} crop={GUEST} loading="eager" fetchPriority="high" />
          </div>
          <div aria-hidden="true" className="cz-desk-bubble cz-desk-narrow">
            <ShotCrop src={SHOT} crop={GUEST_BUBBLE} loading="eager" fetchPriority="high" />
          </div>

          <div className="cz-desk-context">
            <img src={SHOT} alt={t('site.heroDesk.alt')} width={1600} height={1000} decoding="async" />
          </div>

          <p aria-hidden="true" className="cz-desk-chip cz-desk-chip--translated">
            <span className="cz-desk-chip__icon">
              <Languages className="size-4" />
            </span>
            <span>
              <span className="cz-desk-chip__label">{t('site.heroDesk.translated.label')}</span>{' '}
              <span className="cz-desk-chip__quote">{t('site.heroDesk.translated.quote')}</span>
            </span>
          </p>

          <div aria-hidden="true" className="cz-desk-draft cz-desk-wide">
            <ShotCrop src={SHOT} crop={DRAFT} />
            <span className="cz-desk-ring" style={ringOver(DRAFT)} />
          </div>
          <div aria-hidden="true" className="cz-desk-draft-card cz-desk-narrow">
            <ShotCrop src={SHOT} crop={DRAFT_HEAD} />
            <div className="cz-desk-actions">
              <ShotCrop src={SHOT} crop={DRAFT_ACTIONS} />
              <span className="cz-desk-ring" style={ringOver(DRAFT_ACTIONS)} />
            </div>
          </div>

          <p aria-hidden="true" className="cz-desk-chip cz-desk-chip--sent">
            <span className="cz-desk-chip__icon">
              <Check className="size-3.5" strokeWidth={3} />
            </span>
            <span>
              {t('site.heroDesk.sent.title')}
              <span className="cz-desk-chip__detail"> · {t('site.heroDesk.sent.detail')}</span>
            </span>
          </p>

          {core ? (
            <div aria-hidden="true" className="cz-desk-core cz-desk-wide">
              {core}
            </div>
          ) : null}
        </div>
      </div>
      <figcaption className="cz-desk-foot">
        <span>{t('site.heroDesk.caption')}</span>
        <button type="button" className="cz-desk-replay" onClick={replay} aria-label={t('site.heroDesk.replay')} title={t('site.heroDesk.replay')}>
          <RotateCcw aria-hidden="true" className="size-[1.125rem]" />
        </button>
      </figcaption>
    </figure>
  );
}

export function HeroProofRow() {
  const { t } = useTranslation();
  return (
    <ul className="cz-desk-proof" aria-label={t('site.heroDesk.proof.label')}>
      {PROOF.map((item) => (
        <li key={item}>
          <strong>{t(`site.heroDesk.proof.${item}.lead`)}</strong> {t(`site.heroDesk.proof.${item}.rest`)}
        </li>
      ))}
    </ul>
  );
}
