import { useEffect } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { getPublicSiteOrigin } from '@/config/public-site';
import { ownerPortalPaths } from '@/features/owner-portal/paths';
import { useAuth } from '@/hooks/use-auth';
import { getHostSite, hidesBookingSite } from '@/lib/host-site';
import { useSeoMeta } from '@/lib/seo-meta';
import { useCheckInContext } from '@/queries/use-checkin';

export type HostBootstrapState = 'loading' | 'not-found' | 'error';

/**
 * Full-page state of an org's own host before the app starts (BK-16): loading, "no site here" (an unknown domain, a custom
 * domain waiting for its verification or no longer paid for) or "could not check" (network or server error, with a retry:
 * an outage is never shown as "the site does not exist"). Never indexed.
 */
export function HostSiteBootstrapPage({ state, onRetry }: { state: HostBootstrapState; onRetry?: () => void }) {
  const { t } = useTranslation();
  useSeoMeta({ title: t(state === 'error' ? 'hostSite.error.title' : 'hostSite.notFound.title'), noindex: true });

  if (state === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center" role="status" aria-label={t('hostSite.loading')} data-testid="host-site-loading">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const platformOrigin = getPublicSiteOrigin();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center" data-testid={`host-site-${state}`}>
      <h1 className="text-2xl font-semibold">{t(state === 'error' ? 'hostSite.error.title' : 'hostSite.notFound.title')}</h1>
      <p className="max-w-md text-muted-foreground">
        {t(state === 'error' ? 'hostSite.error.description' : 'hostSite.notFound.description')}
      </p>
      {state === 'error' && onRetry ? (
        <Button type="button" onClick={onRetry}>
          {t('hostSite.error.retry')}
        </Button>
      ) : null}
      {state === 'not-found' && platformOrigin ? (
        <Button asChild variant="outline">
          <a href={platformOrigin}>{t('hostSite.platformLink')}</a>
        </Button>
      ) : null}
    </main>
  );
}

export function HostSiteNotFoundPage() {
  const { t } = useTranslation();
  useSeoMeta({ title: t('hostSite.pageNotFound.title'), noindex: true });

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center" data-testid="host-site-page-not-found">
      <p className="text-sm font-semibold text-primary">404</p>
      <h1 className="text-2xl font-semibold">{t('hostSite.pageNotFound.title')}</h1>
      <p className="max-w-md text-muted-foreground">{t('hostSite.pageNotFound.description')}</p>
      <Button asChild>
        <Link to="/">{t('hostSite.pageNotFound.home')}</Link>
      </Button>
    </main>
  );
}

export function HostOrgGuard({ children }: { children: ReactNode }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const hostSite = getHostSite();

  if (!hostSite || orgSlug !== hostSite.slug) return <HostSiteNotFoundPage />;
  return hidesBookingSite(hostSite) ? <HostBookingSiteElsewhere slug={hostSite.slug}>{children}</HostBookingSiteElsewhere> : <>{children}</>;
}

/**
 * The agency keeps its booking site on the CasaZen address: a link already given out on this domain goes to the same page there. The
 * bookings of a guest stay here, they are not part of the choice.
 */
function HostBookingSiteElsewhere({ slug, children }: { slug: string; children: ReactNode }) {
  const { pathname } = useLocation();
  const servedHere = pathname === `/book/${slug}/my-bookings` || getPublicSiteOrigin() === null;

  return servedHere ? <>{children}</> : <PublicSiteRedirect />;
}

/**
 * The same rule for the check-in page of an org's own host (NF-140): a link of another agency's guest, typed or followed on this domain, is «not found» here, so a domain never shows
 * another agency's page under its name. The answer of the link names the agency it belongs to (`orgSlug`, sent for every usable link whether or not the agency has a published privacy notice);
 * an answer of a backend that does not send that field yet names it only through the privacy notice the link carries (`privacyNoticeOrgSlug`), which is the fallback. When the slug is there and is
 * not the host's the page is not shown. It reads the answer with the hook of the page itself (`useCheckInContext`), so the two share one request and the check-in page is not touched. While the
 * answer is not here, or when it fails, or when it carries no slug at all (an old backend with a link that has no privacy notice, or an answer that holds no data), the page decides what it
 * shows, as it always did; a cached answer of another agency stays «not found» whatever a later failure says.
 */
export function HostCheckInGuard({ children }: { children: ReactNode }) {
  const { token = '' } = useParams<{ token: string }>();
  const { data: context } = useCheckInContext(token);
  const hostSite = getHostSite();

  const linkSlug = (context?.orgSlug ?? context?.privacyNoticeOrgSlug)?.toLowerCase();
  const ofAnotherAgency = Boolean(linkSlug) && linkSlug !== hostSite?.slug.toLowerCase();
  return hostSite && !ofAnotherAgency ? <>{children}</> : <HostSiteNotFoundPage />;
}

export function HostOwnerPortalGate({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useAuth();

  return !isLoading && !isAuthenticated ? <Navigate to={ownerPortalPaths.signIn} replace /> : <>{children}</>;
}

export function HostLegalRedirect() {
  return <PublicSiteRedirect />;
}

function PublicSiteRedirect() {
  const { pathname, search } = useLocation();
  const origin = getPublicSiteOrigin();

  useEffect(() => {
    if (origin) window.location.replace(`${origin}${pathname}${search}`);
  }, [origin, pathname, search]);

  return origin ? <HostSiteBootstrapPage state="loading" /> : <HostSiteNotFoundPage />;
}
