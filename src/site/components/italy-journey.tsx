import { useId, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, Hand, Signpost, type LucideIcon } from 'lucide-react';
import { SEO_FEATURED_TAX_PAGES } from '@/features/public-seo/seo-paths';
import { sitePageById } from '../site-pages';
import { ShotCrop, type ShotRect } from './shot-crop';

type Status = 'does' | 'guides' | 'you';

const STATUS_ICON: Record<Status, LucideIcon> = { does: Check, guides: Signpost, you: Hand };

const STEPS: readonly { key: string; status: Status }[] = [
  { key: 'activation', status: 'guides' },
  { key: 'cin', status: 'does' },
  { key: 'checkin', status: 'does' },
  { key: 'alloggiati', status: 'you' },
  { key: 'touristTax', status: 'does' },
  { key: 'reports', status: 'does' },
];

type Part = 'plan' | 'do' | 'wait' | 'you';

interface Slab {
  part: Part;
  crop: ShotRect;
  // Height, in pixels of the capture from the top of the slab, of the first line the slab is about: the label's leader points at it.
  lead: number;
}

const SHOT = { w: 1600, h: 1000 };

// The dialog of the capture cut along its own sections, 12 px inside its edges so that the × and the longest lines stay whole.
// The English capture has the same dialog a little taller («I do» wraps one more line), so it has its own cuts.
const WINDOW: Record<'it' | 'en', { src: string; slabs: readonly Slab[] }> = {
  it: {
    src: '/site/ai/autopilot.webp',
    slabs: [
      { part: 'plan', crop: { x: 496, y: 117, w: 608, h: 83 }, lead: 37 },
      { part: 'do', crop: { x: 496, y: 200, w: 608, h: 280 }, lead: 64 },
      { part: 'wait', crop: { x: 496, y: 480, w: 608, h: 150 }, lead: 65 },
      { part: 'you', crop: { x: 496, y: 630, w: 608, h: 253 }, lead: 62 },
    ],
  },
  en: {
    src: '/site/ai/autopilot-en.webp',
    slabs: [
      { part: 'plan', crop: { x: 496, y: 106, w: 608, h: 83 }, lead: 37 },
      { part: 'do', crop: { x: 496, y: 189, w: 608, h: 302 }, lead: 64 },
      { part: 'wait', crop: { x: 496, y: 491, w: 608, h: 150 }, lead: 66 },
      { part: 'you', crop: { x: 496, y: 641, w: 608, h: 253 }, lead: 62 },
    ],
  },
};

export function AutopilotAssembly() {
  const { t, i18n } = useTranslation();
  const { src, slabs } = WINDOW[i18n.language === 'en' ? 'en' : 'it'];
  return (
    <figure className="cz-italy-figure">
      <div className="cz-italy-stage">
        <div className="cz-italy-stack">
          {/* The top slab is lifted the most: under the tilt a lifted slab moves up the screen, so the sheets fan out instead of piling up. */}
          {slabs.map(({ part, crop }, index) => (
            <div key={part} className="cz-italy-slab" data-part={part} style={{ '--lift': slabs.length - 1 - index } as CSSProperties}>
              <span className="cz-italy-slab__side" aria-hidden="true" />
              <div className="cz-italy-sheet">
                <ShotCrop src={src} crop={crop} source={SHOT} alt={index === 0 ? t('site.italy.window.alt') : ''} />
              </div>
            </div>
          ))}
        </div>
        <ol className="cz-italy-labels" role="list" aria-label={t('site.italy.window.labelsLabel')}>
          {slabs.map(({ part, crop, lead }) => (
            <li key={part} className="cz-italy-label" data-part={part} style={{ '--lead': `${((lead / crop.h) * 100).toFixed(2)}%` } as CSSProperties}>
              <span className="cz-italy-label__line" aria-hidden="true" />
              <p className="cz-italy-label__body">
                <strong className="cz-italy-label__term">{t(`site.italy.window.${part}.term`)}</strong>{' '}
                <span className="cz-italy-label__text">{t(`site.italy.window.${part}.text`)}</span>
              </p>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="cz-italy-caption">{t('site.italy.window.caption')}</figcaption>
    </figure>
  );
}

export function ItalyJourney({ cinCheckHref, taxGuideHref }: { cinCheckHref?: string; taxGuideHref?: string }) {
  const { t } = useTranslation();
  const id = useId();
  const taxPage = SEO_FEATURED_TAX_PAGES[0];
  return (
    <section className="cz-italy-band" aria-labelledby={`${id}-title`}>
      <div className="cz-italy-inner">
        <div className="cz-italy-copy">
          <h2 id={`${id}-title`} className="cz-italy-title">{t('site.italy.title')}</h2>
          <p className="cz-italy-intro">{t('site.italy.intro')}</p>
          <ol className="cz-italy-steps" role="list">
            {STEPS.map(({ key, status }, index) => {
              const Icon = STATUS_ICON[status];
              return (
                <li key={key} className="cz-italy-step" data-status={status}>
                  <span className="cz-italy-step__dot" aria-hidden="true">{index + 1}</span>
                  <div className="cz-italy-step__head">
                    <h3 className="cz-italy-step__title">{t(`site.italy.steps.${key}.title`)}</h3>
                    <p className="cz-italy-pill" data-status={status}>
                      <Icon aria-hidden="true" strokeWidth={2.25} />
                      <span>{t(`site.italy.status.${status}`)}</span>
                    </p>
                  </div>
                  <p className="cz-italy-step__text">
                    {t(`site.italy.steps.${key}.text`)}
                    {key === 'cin' && cinCheckHref ? (
                      <>
                        {' '}
                        <a href={cinCheckHref} className="cz-italy-inline-link">
                          {t('site.italy.steps.cin.check')}
                        </a>
                      </>
                    ) : null}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
        <AutopilotAssembly />
        <ul className="cz-italy-links" role="list">
          <li>
            <a href={sitePageById('shortRent').path} className="cz-italy-link">
              {t('site.italy.links.shortRent')}
              <ArrowRight aria-hidden="true" />
            </a>
          </li>
          <li>
            <a href={taxGuideHref ?? taxPage.path} className="cz-italy-link">
              {t('site.italy.links.tax', { comune: taxPage.comune })}
              <ArrowRight aria-hidden="true" />
            </a>
          </li>
        </ul>
      </div>
    </section>
  );
}
