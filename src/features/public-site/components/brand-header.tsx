import { Link, useLocation, useMatch } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { CasaZenLogo } from '@/components/brand/casazen-mark';
import { SiteSwitcher } from '@/components/site-switcher';
import { showLoginEntryPoints } from '@/config/login-entry';
import { SEO_HUB_PATH } from '@/features/public-seo/seo-paths';
import { useAppLocale } from '@/hooks/use-app-locale';
import { SiteHeader } from '@/site/components/site-header';
import { readSiteLegal } from '@/site/site-config';
import { SEARCH_PATH } from '@/site/site-pages';
import '@/site/styles/cz-reach.css';

function StaysHeader() {
  const { t } = useTranslation();
  const { locale, setLocale } = useAppLocale();
  const otherLanguage = locale === 'it' ? 'en' : 'it';
  return (
    <header className="cz-reach-header" data-testid="brand-header">
      <div className="cz-reach-row">
        <Link to={SEARCH_PATH} aria-label={t('site.nav.home')} className="cz-reach-logo">
          <CasaZenLogo size={35} className="cz-reach-logo__full" />
          <CasaZenLogo size={32} collapsed className="cz-reach-logo__mark" />
        </Link>
        <SiteSwitcher active="stays" />
        <button
          type="button"
          onClick={() => setLocale(otherLanguage)}
          aria-label={t('site.reach.nav.switchLanguageLabel')}
          className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm font-medium text-[var(--cz-brand-ink)] hover:bg-[var(--cz-brand-ink-soft)] sm:px-3"
        >
          <Globe size={18} className="hidden sm:block" aria-hidden="true" />
          <span lang={otherLanguage}>{otherLanguage.toUpperCase()}</span>
        </button>
      </div>
    </header>
  );
}

export function BrandHeader() {
  const { pathname } = useLocation();
  const isSearch = useMatch(SEARCH_PATH);
  if (isSearch) return <StaysHeader />;

  const guides = pathname === SEO_HUB_PATH || pathname.startsWith(SEO_HUB_PATH + '/') || pathname.startsWith('/p/tassa-soggiorno/');
  return (
    <SiteHeader
      current={guides ? 'guides' : 'other'}
      legal={readSiteLegal(import.meta.env)}
      showLogin={showLoginEntryPoints(import.meta.env.VITE_PUBLIC_SITE_URL)}
    />
  );
}
