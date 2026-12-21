import { useState } from 'react';
import { resolveBookingSite } from '@/lib/booking-link';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { needsOrgSetup } from '@/lib/onboarding';
import { useCurrentUser } from '@/queries/use-users';
import { useOrgBookingSite } from '../domain/use-org-domain';
import { EmbedConnectedSites } from './embed-connected-sites';
import { EmbedDomainStatus } from './embed-domain-status';
import { EmbedGtmField } from './embed-gtm-field';
import { EmbedPluginSteps } from './embed-plugin-steps';
import { resolveEmbedBase } from './embed-snippet';
import { EmbedWidgetBlock } from './embed-widget-block';

export function EmbedSettingsPage() {
  const { t } = useTranslation();
  const [html, setHtml] = useState(false);
  const [widgetLoaded, setWidgetLoaded] = useState(false);
  const { org, user, isLoading: userLoading } = useCurrentUser();
  const bookingSite = useOrgBookingSite(org?.id, org?.slug ?? null);

  if (user && needsOrgSetup(user)) {
    return <Navigate to="/onboarding" replace />;
  }

  let body: React.ReactNode;
  if (userLoading) {
    body = <SkeletonLine lines={4} lineClassName="h-10" label={t('embed.settings.loading')} />;
  } else if (!org || !bookingSite) {
    body = (
      <p className="text-muted-foreground" data-testid="embed-no-org">
        {t('embed.settings.noOrg')}
      </p>
    );
  } else if (bookingSite.status === 'restricted') {
    body = (
      <Alert variant="info" role="alert" icon={ShieldAlert} title={t('embed.settings.restricted.title')} data-testid="embed-restricted">
        {t('embed.settings.restricted.description')}
      </Alert>
    );
  } else if (bookingSite.status === 'loading') {
    body = (
      <div data-testid="embed-loading">
        <SkeletonLine lines={4} lineClassName="h-10" label={t('embed.settings.loading')} />
      </div>
    );
  } else if (bookingSite.status === 'failed' || !bookingSite.config) {
    body = (
      <Alert
        variant="danger"
        data-testid="embed-load-error"
        action={
          <Button type="button" variant="outline" size="sm" onClick={bookingSite.retry}>
            {t('embed.settings.retry')}
          </Button>
        }
      >
        {t('embed.settings.loadError')}
      </Alert>
    );
  } else {
    const { config } = bookingSite;
    const pending = config.publicHostMode === 'CustomDomain' && config.domainVerificationStatus !== 'Verified';
    const site = pending ? resolveBookingSite({
      orgSlug: bookingSite.site.orgSlug,
      publicUrls: { pathUrl: config.publicUrls.pathUrl },
      appOrigin: window.location.origin,
    }) : bookingSite.site;
    const origin = resolveEmbedBase(site);
    body = (
      <div className="space-y-5" data-testid="embed-content">
        <div role="group" aria-label={t('embed.settings.method')}
          className="flex gap-6 border-b text-sm font-medium *:min-h-11 *:cursor-pointer *:border-b-2 *:border-transparent *:aria-pressed:border-primary *:aria-pressed:text-primary-text">
          <button type="button" aria-pressed={!html} onClick={() => setHtml(false)}>{t('embed.settings.wordpress')}</button>
          <button type="button" aria-pressed={html} onClick={() => { setWidgetLoaded(true); setHtml(true); }}>{t('embed.settings.html')}</button>
        </div>
        <div className={html ? 'space-y-6' : 'grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]'}>
          {widgetLoaded && (
            <div hidden={!html}>
              <EmbedWidgetBlock origin={origin} orgSlug={site.orgSlug} />
            </div>
          )}
          {!html && <EmbedPluginSteps origin={origin} />}
          <aside className="min-w-0 space-y-5">
            {!html && <EmbedConnectedSites orgId={org.id} />}
            <EmbedDomainStatus site={site} config={config} />
            <details className="border-t text-sm">
              <summary className="min-h-11 cursor-pointer py-3 font-medium">{t('embed.settings.gtm.title')}</summary>
              <EmbedGtmField orgId={org.id} config={config} />
            </details>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <AppShell>
      <div className="space-y-2 sm:space-y-4" data-testid="embed-settings-page">
        <PageHeader crumbs={[]} title={t('embed.settings.title')} />
        {body}
      </div>
    </AppShell>
  );
}
