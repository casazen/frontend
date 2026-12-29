import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SEO_HUB_PATH } from '@/features/public-seo/seo-paths';
import { LEGAL_SUBPROCESSORS_PATH } from '@/features/legal/legal-paths';
import { aiPmsFaq } from '../site-faq';
import { sitePageById, type SitePageId } from '../site-pages';
import type { SiteLegal } from '../site-config';
import { DayDeck } from './day-deck';
import { AiDeskScene, HeroProofRow } from './ai-desk-scene';
import { PricingSection } from './ai-sections';
import { AssistantSandbox } from './assistant-sandbox';
import { AutonomyCatalogue } from './autonomy-catalogue';
import { AiGyro, AiLimits, PillarHeroVisual, PillarSummary } from './pms-ai-pillar';
import { InviteCta } from './site-pages-content';
import { Compare, Eyebrow, Faq, PrimaryLink, SecondaryLink, Section } from './site-blocks';

const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

const FURTHER_PAGES: readonly { id: SitePageId; key: string }[] = [
  { id: 'shortRent', key: 'site.nav.shortRent' },
  { id: 'longRent', key: 'site.nav.longRent' },
  { id: 'features', key: 'site.nav.features' },
  { id: 'suppliers', key: 'site.nav.suppliers' },
];

export function AiPmsPage({ legal }: { legal: SiteLegal }) {
  const { t, i18n } = useTranslation();
  return (
    <>
      <section data-cz-hero className="relative overflow-hidden border-b border-ink-700/10 bg-gradient-to-b from-terra-50 to-cream-50">
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 py-10 sm:py-20 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <Eyebrow>{t('site.aiPms.eyebrow')}</Eyebrow>
            <h1 className="mt-5 max-w-3xl text-balance font-display text-4xl font-semibold tracking-tight text-ink-800 sm:text-5xl">{t('site.aiPms.title')}</h1>
            <p className="mt-5 max-w-3xl text-lg leading-relaxed text-ink-600">{t('site.aiPms.intro')}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <PrimaryLink href="#automazioni">{t('site.ai.hero.ctaWatch')}</PrimaryLink>
              <SecondaryLink href="#prezzi">{t('site.ai.hero.ctaPrices')}</SecondaryLink>
            </div>
          </div>
          <div className="min-w-0">
            <PillarHeroVisual />
          </div>
        </div>
      </section>

      <PillarSummary />

      <Section id="cosa-e" title={t('site.aiPms.whatTitle')}>
        <div className="max-w-[var(--cz-reading-width)] space-y-4 text-base leading-relaxed text-ink-600 sm:text-lg">
          <p>{t('site.aiPms.what1')}</p>
          <p>{t('site.aiPms.what2')}</p>
          <p>{t('site.aiPms.what3')}</p>
        </div>
      </Section>

      <div className="mx-auto max-w-screen-xl px-5 pb-10">
        <details className="cz-resources">
          <summary>{t('site.overview.day')}<ChevronDown aria-hidden="true" /></summary>
          <DayDeck />
        </details>
        <details className="cz-resources">
          <summary>{t('site.overview.translation')}<ChevronDown aria-hidden="true" /></summary>
          <div className="mx-auto max-w-2xl pb-8">
            <AiDeskScene core={<AiGyro size={112} />} />
            <HeroProofRow />
          </div>
        </details>
      </div>
      <AssistantSandbox />

      <AutonomyCatalogue variant="expanded" />

      <Section id="differenze" title={t('site.aiPms.compareTitle')} intro={t('site.aiPms.compareIntro')}>
        <Compare
          beforeTitle={t('site.aiPms.beforeTitle')}
          before={range(4).map((n) => t(`site.aiPms.before${n}`))}
          afterTitle={t('site.aiPms.afterTitle')}
          after={range(4).map((n) => t(`site.aiPms.after${n}`))}
        />
      </Section>

      <Section id="esempio-agenzia" title={t('site.aiPms.example.title')} intro={t('site.aiPms.example.scenario')}>
        <div className="max-w-[var(--cz-reading-width)] space-y-4 text-base leading-relaxed text-ink-600 sm:text-lg">
          <h3 className="text-lg font-semibold text-ink-800">
            <a className="underline underline-offset-4" href={`${sitePageById('features').path}#operations`}>
              {t('site.aiPms.example.operations')}
            </a>
          </h3>
          <p>{t('site.aiPms.example.departure')}</p>
          <h3 className="text-lg font-semibold text-ink-800">
            <a className="underline underline-offset-4" href={`${sitePageById('features').path}#owners`}>
              {t('site.aiPms.example.owners')}
            </a>
          </h3>
          <p>{t('site.aiPms.example.statement')}</p>
          <p>{t('site.aiPms.example.plan')}</p>
          <SecondaryLink href="#calcolatore">{t('site.aiPms.example.pricing')}</SecondaryLink>
        </div>
      </Section>

      <AiLimits subprocessorsHref={LEGAL_SUBPROCESSORS_PATH} />

      <PricingSection legal={legal} />

      <Section id="domande" title={t('site.aiPms.faqTitle')} intro={t('site.aiPms.faqIntro')} align="center">
        <div className="mx-auto max-w-3xl">
          {/* The same items feed the FAQPage JSON-LD of the head (site-head.ts): search engines reject markup that differs from the page. */}
          <Faq items={aiPmsFaq(t, i18n.language)} />
        </div>
      </Section>

      <Section id="invito" title={t('site.home.finalCta.title')} intro={t('site.home.finalCta.text')} tone="terra">
        <InviteCta legal={legal} />
        {legal.email && (
          <div id="esperienza" className="mt-10 border-t border-ink-700/10 pt-8">
            <h3 className="text-lg font-semibold text-ink-800">{t('site.aiPms.example.feedback')}</h3>
            <p className="mt-4 max-w-[var(--cz-reading-width)] text-base leading-relaxed text-ink-600">
              {t('site.aiPms.example.call')}
            </p>
            <a className="mt-4 inline-block font-semibold text-ink-800 underline underline-offset-4"
              href={`mailto:${legal.email}?subject=${encodeURIComponent(t('site.aiPms.example.subject'))}`}>
              {t('site.aiPms.example.link')}
            </a>
          </div>
        )}
        <nav aria-labelledby="approfondisci-title" className="mt-10 border-t border-ink-700/10 pt-8">
          <h3 id="approfondisci-title" className="text-lg font-semibold text-ink-800">
            {t('site.aiPms.moreTitle')}
          </h3>
          <ul className="mt-4 flex flex-wrap gap-3">
            {FURTHER_PAGES.map((page) => (
              <li key={page.id}>
                <SecondaryLink href={sitePageById(page.id).path}>{t(page.key)}</SecondaryLink>
              </li>
            ))}
            <li>
              <SecondaryLink href={SEO_HUB_PATH}>{t('site.nav.guides')}</SecondaryLink>
            </li>
          </ul>
        </nav>
      </Section>
    </>
  );
}
