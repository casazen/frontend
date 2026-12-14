import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogIn, Search } from 'lucide-react';
import { CasaZenLogo } from '@/components/brand/casazen-mark';
import { showLoginEntryPoints } from '@/config/login-entry';
import { supportConfig } from '@/config/support.config';
import { SEO_HUB_PATH } from '@/features/public-seo/seo-paths';
import { inviteHref } from '@/site/site-links';
import { sitePageById, type SitePageId } from '@/site/site-pages';

const SITE_NAV: { id: SitePageId; key: string }[] = [
  { id: 'aiPms', key: 'site.nav.ai' },
  { id: 'shortRent', key: 'site.nav.shortRent' },
  { id: 'longRent', key: 'site.nav.longRent' },
  { id: 'features', key: 'site.nav.features' },
  { id: 'suppliers', key: 'site.nav.suppliers' },
  { id: 'about', key: 'site.nav.about' },
];

function PortalHeader({ search }: { search: boolean }) {
  const { t } = useTranslation();
  const nav = 'inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-1.5 font-semibold text-[var(--cz-brand-ink)] hover:underline aria-[current=page]:bg-[var(--cz-brand-ink-soft)] sm:px-4';

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--cz-public-border)] bg-[var(--cz-brand-paper)]" data-testid="brand-header">
      <nav aria-label={t('site.nav.main')} className="mx-auto flex max-w-[1200px] items-center justify-between gap-1 px-2 py-2 text-xs sm:gap-4 sm:px-4 sm:py-3 sm:text-sm">
        <a href="/" aria-label={t('site.nav.home')} className="flex min-h-11 min-w-10 items-center rounded-lg sm:mr-4">
          <CasaZenLogo size={32} className="max-sm:[&>span]:hidden" />
        </a>
        <Link to="/search" aria-current={search ? 'page' : undefined} className={nav}>
          <Search className="hidden size-4 sm:block" aria-hidden="true" />
          {t('publicSite.explore')}
        </Link>
        <Link to={SEO_HUB_PATH} aria-current={search ? undefined : 'page'} className={nav}>{t('site.nav.guides')}</Link>
        <a href="/#gestionale" className={`${nav} sm:ml-auto`}>{t('platformSearch.portal.management')}</a>
        {showLoginEntryPoints(import.meta.env.VITE_PUBLIC_SITE_URL) && (
          <a href="/login" className="flex min-h-11 min-w-11 items-center justify-center rounded-full bg-[var(--cz-brand-ink)] font-semibold text-white hover:bg-[var(--cz-brand-ink-hover)] sm:px-5">
            <LogIn className="size-4 sm:hidden" aria-hidden="true" />
            <span className="max-sm:sr-only">{t('site.nav.login')}</span>
          </a>
        )}
      </nav>
    </header>
  );
}

const NAV_LINK = 'text-[var(--cz-public-muted)] hover:text-[var(--cz-public-text)]';

/**
 * Header of CasaZen's own public pages (search, guides, legal documents, supplier showcase): the logo, the pages of the
 * public site, the search and the way in to the app, the same as the header of the public site (`SiteLayout`). An org's
 * booking site has its own (`PublicSiteShell`): the host's name or logo, never CasaZen's. The way in ("Accedi") is not
 * offered on the production site (`src/config/login-entry.ts`): the app is reached there by its address only.
 *
 * The pages of the public site (`/`, `/funzionalita`, ...) are static files that the routing middleware serves, and
 * `/login` needs Auth0, which the public pages do not load: they are plain links (a router link would stay in the app,
 * which has no such route and would open the login or a 404). The guides and the search are pages of the app.
 */
export function BrandHeader() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const search = pathname === '/search' || pathname === '/search/';
  if (search || pathname === SEO_HUB_PATH || pathname.startsWith(SEO_HUB_PATH + '/') || pathname.startsWith('/p/tassa-soggiorno/')) {
    return <PortalHeader search={search} />;
  }
  const inviteLink = inviteHref(supportConfig.email, t('site.invite.subject'));

  return (
    <header
      className="sticky top-0 z-30 border-b border-[var(--cz-public-border)] bg-[var(--cz-public-surface)]/95 backdrop-blur"
      data-testid="brand-header"
    >
      <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-3 py-3 md:gap-8 md:px-4">
        <a href="/" aria-label={t('site.nav.home')} className="shrink-0 rounded-lg">
          <CasaZenLogo size={34} />
        </a>
        <nav aria-label={t('site.nav.main')} className="hidden md:block md:flex-1">
          <ul className="flex gap-6 text-[0.95rem] font-medium">
            {SITE_NAV.map((item) => (
              <li key={item.id}>
                <a href={sitePageById(item.id).path} className={NAV_LINK}>
                  {t(item.key)}
                </a>
              </li>
            ))}
            <li>
              <Link to={SEO_HUB_PATH} className={NAV_LINK}>
                {t('site.nav.guides')}
              </Link>
            </li>
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-4 text-sm font-medium">
          <Link to="/search" className={`inline-flex items-center gap-1.5 ${NAV_LINK}`}>
            <Search className="h-4 w-4" aria-hidden="true" />
            {t('publicSite.explore')}
          </Link>
          {inviteLink ? (
            <a
              href={inviteLink}
              className="rounded-full bg-[var(--cz-public-primary)] px-4 py-2 font-semibold text-[var(--cz-public-on-primary)] transition-opacity hover:opacity-90"
            >
              {t('site.invite.cta')}
            </a>
          ) : null}
          {showLoginEntryPoints(import.meta.env.VITE_PUBLIC_SITE_URL) ? (
            <a
              href="/login"
              className="rounded-full bg-[var(--cz-brand-ink)] px-4 py-2 font-semibold text-white transition-colors hover:bg-[var(--cz-brand-ink-hover)]"
            >
              {t('site.nav.login')}
            </a>
          ) : null}
        </div>
      </div>
    </header>
  );
}
