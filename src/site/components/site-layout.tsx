import { CASAZEN_PROFILES } from '../site-social';
import { trackAction } from '@/lib/seo-actions';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CasaZenLogo } from '@/components/brand/casazen-mark';
import { SEO_HUB_PATH } from '@/features/public-seo/seo-paths';
import { LEGAL_DOCUMENT_PATHS, LEGAL_INDEX_PATH, LEGAL_SUBPROCESSORS_PATH } from '@/features/legal/legal-paths';
import { SEARCH_PATH, sitePageById, type SitePageId } from '../site-pages';
import type { SiteLegal } from '../site-config';
import { InviteBar, SiteHeader } from './site-header';

interface SiteLayoutProps {
  current: SitePageId;
  legal: SiteLegal;
  year: number;
  showLogin: boolean;
  children: ReactNode;
}

const NAV: { id: SitePageId; key: string }[] = [
  { id: 'aiPms', key: 'site.nav.ai' },
  { id: 'channels', key: 'site.modules.channels.name' },
  { id: 'shortRent', key: 'site.nav.shortRent' },
  { id: 'longRent', key: 'site.nav.longRent' },
  { id: 'features', key: 'site.nav.features' },
  { id: 'suppliers', key: 'site.nav.suppliers' },
  { id: 'about', key: 'site.nav.about' },
];

const INVITE_BAR_PAGES: ReadonlySet<SitePageId> = new Set(['shortRent', 'longRent']);

const PRICING_HREF = '/#prezzi';

const FOOTER_LINK = 'text-ink-200 hover:text-white hover:underline underline-offset-4';

export function SiteLayout({ current, legal, year, showLogin, children }: SiteLayoutProps) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col bg-cream-50 text-ink-700" onClickCapture={event => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (legal.email && link?.getAttribute('href')?.startsWith('mailto:' + legal.email + '?subject=')) trackAction('invite_click');
    }}>
      <SiteHeader current={current} legal={legal} showLogin={showLogin} />

      <main className="flex-1">{children}</main>
      {INVITE_BAR_PAGES.has(current) && <InviteBar legal={legal} current={current} />}

      <footer className="bg-ink-800 text-sm text-ink-200">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <a href="/" aria-label={t('site.nav.home')} className="inline-block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              <CasaZenLogo tone="dark" size={40} />
            </a>
            <p className="mt-4 max-w-xs leading-relaxed">{t('site.footer.tagline')}</p>
            <nav aria-label={t('site.footer.social')} className="mt-3 flex flex-wrap gap-x-4">
              {CASAZEN_PROFILES.map(({ name, url }) => (
                <a
                  key={name}
                  href={url}
                  rel="me noopener noreferrer"
                  target="_blank"
                  className={`${FOOTER_LINK} inline-flex min-h-11 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`}
                >
                  {name}
                </a>
              ))}
            </nav>
          </div>
          <div>
            <p className="font-semibold text-white">{t('site.footer.productTitle')}</p>
            <ul className="mt-3 space-y-2">
              <li>
                <a href="/#gestionale" className={FOOTER_LINK}>{t('site.reach.nav.overview')}</a>
              </li>
              {NAV.map((item) => (
                <li key={item.id}>
                  <a href={sitePageById(item.id).path} className={FOOTER_LINK}>
                    {t(item.key)}
                  </a>
                </li>
              ))}
              <li>
                <a href={PRICING_HREF} className={FOOTER_LINK}>
                  {t('site.nav.pricing')}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white">{t('site.footer.resourcesTitle')}</p>
            <ul className="mt-3 space-y-2">
              <li>
                <a href={sitePageById('destinations').path} className={FOOTER_LINK}>{t('site.destinations.label')}</a>
              </li>
              <li>
                <a href={sitePageById('lake').path} className={FOOTER_LINK}>{t('site.lake.label')}</a>
              </li>
              <li>
                <a href={sitePageById('ticino').path} className={FOOTER_LINK}>{t('site.travel.ticino.label')}</a>
              </li>
              <li>
                <a href={sitePageById('ticinoTax').path} className={FOOTER_LINK}>{t('site.travel.ticinoTax.label')}</a>
              </li>
              <li>
                <a href={sitePageById('hostTools').path} className={FOOTER_LINK}>{t('site.travel.hostTools.label')}</a>
              </li>
              <li>
                <a href={SEO_HUB_PATH} className={FOOTER_LINK}>
                  {t('site.footer.guides')}
                </a>
              </li>
              <li>
                <a href={SEARCH_PATH} className={FOOTER_LINK}>
                  {t('site.footer.search')}
                </a>
              </li>
              <li>
                <a href="/#calcolatore" className={FOOTER_LINK}>{t('site.calc.link')}</a>
              </li>
              <li>
                <a href="/#confronto" className={FOOTER_LINK}>{t('site.calc.compare')}</a>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white">{t('site.footer.legalTitle')}</p>
            <ul className="mt-3 space-y-2">
              <li>
                <a href={LEGAL_DOCUMENT_PATHS.privacy} className={FOOTER_LINK}>
                  {t('site.footer.privacy')}
                </a>
              </li>
              <li>
                <a href={LEGAL_DOCUMENT_PATHS.tos} className={FOOTER_LINK}>
                  {t('site.footer.terms')}
                </a>
              </li>
              <li>
                <a href={LEGAL_SUBPROCESSORS_PATH} className={FOOTER_LINK}>
                  {t('site.footer.subprocessors')}
                </a>
              </li>
              <li>
                <a href={LEGAL_INDEX_PATH} className={FOOTER_LINK}>
                  {t('site.footer.legalIndex')}
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          {/* Company data on every page, the home page included (art. 35 DPR 633/1972): only what is configured. */}
          <div className="mx-auto flex max-w-6xl flex-wrap gap-x-4 gap-y-1 px-5 py-5 text-xs">
            <span>{t('site.footer.rights', { year })}</span>
            {legal.name && <span>{legal.name}</span>}
            {legal.vatId && <span>{t('site.footer.vatId', { vatId: legal.vatId })}</span>}
            {legal.address && <span>{legal.address}</span>}
            {legal.email && (
              <span>
                {t('site.footer.contact')}:{' '}
                <a href={`mailto:${legal.email}`} className="underline underline-offset-4 hover:text-white">
                  {legal.email}
                </a>
              </span>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
