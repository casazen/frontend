import { useTranslation } from 'react-i18next';
import { aiPmsFaq } from '../site-faq';
import { sitePageById } from '../site-pages';
import type { SiteLegal } from '../site-config';
import { AiCore } from './ai-3d';
import { AiDay, AutomationGallery, AutomationGrid, ControlLevels, PricingSection } from './ai-sections';
import { InviteCta } from './site-pages-content';
import { Compare, Eyebrow, Faq, PrimaryLink, SecondaryLink, Section } from './site-blocks';

const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

/**
 * The landing page of "PMS AI" (`/pms-ai`): what an AI PMS is, what CasaZen automates, how much the host leaves to the AI and the
 * prices, in the words people search with. The questions at the end are also declared as `FAQPage` in the head (`site-head.ts`).
 */
export function AiPmsPage({ legal }: { legal: SiteLegal }) {
  const { t, i18n } = useTranslation();
  return (
    <>
      <section className="relative overflow-hidden border-b border-ink-700/10 bg-gradient-to-b from-terra-50 to-cream-50">
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 py-10 sm:py-20 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <Eyebrow>{t('site.aiPms.eyebrow')}</Eyebrow>
            <h1 className="mt-5 max-w-3xl text-balance font-display text-4xl font-semibold tracking-tight text-ink-800 sm:text-5xl">{t('site.aiPms.title')}</h1>
            <p className="mt-5 max-w-3xl text-lg leading-relaxed text-ink-500">{t('site.aiPms.intro')}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <PrimaryLink href="#automazioni">{t('site.ai.hero.ctaWatch')}</PrimaryLink>
              <SecondaryLink href="#prezzi">{t('site.ai.hero.ctaPrices')}</SecondaryLink>
            </div>
          </div>
          <div className="cz-3d-stage hidden justify-self-center sm:block">
            <AiCore size={260} />
          </div>
        </div>
      </section>

      <Section title={t('site.aiPms.whatTitle')}>
        <div className="max-w-[var(--cz-reading-width)] space-y-4 text-base leading-relaxed text-ink-600 sm:text-lg">
          <p>{t('site.aiPms.what1')}</p>
          <p>{t('site.aiPms.what2')}</p>
          <p>{t('site.aiPms.what3')}</p>
        </div>
      </Section>

      <AutomationGrid tone="cream" />

      <AiDay />

      <Section title={t('site.aiPms.compareTitle')} intro={t('site.aiPms.compareIntro')}>
        <Compare
          beforeTitle={t('site.aiPms.beforeTitle')}
          before={range(4).map((n) => t(`site.aiPms.before${n}`))}
          afterTitle={t('site.aiPms.afterTitle')}
          after={range(4).map((n) => t(`site.aiPms.after${n}`))}
        />
        <div className="mt-8 flex flex-wrap gap-3">
          <SecondaryLink href={sitePageById('shortRent').path}>{t('site.nav.shortRent')}</SecondaryLink>
          <SecondaryLink href={sitePageById('longRent').path}>{t('site.nav.longRent')}</SecondaryLink>
          <SecondaryLink href={sitePageById('features').path}>{t('site.nav.features')}</SecondaryLink>
        </div>
      </Section>

      <AutomationGallery />

      <ControlLevels />

      <PricingSection legal={legal} />

      <Section title={t('site.aiPms.faqTitle')} intro={t('site.aiPms.faqIntro')}>
        <Faq items={aiPmsFaq(t, i18n.language)} />
      </Section>

      <Section title={t('site.home.finalCta.title')} intro={t('site.home.finalCta.text')} tone="terra">
        <InviteCta legal={legal} />
      </Section>
    </>
  );
}
