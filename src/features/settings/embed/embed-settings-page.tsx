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

const METHODS = ['wordpress', 'html', 'gtm'] as const;
type EmbedMethod = (typeof METHODS)[number];

const METHOD_LABELS: Record<EmbedMethod, string> = {
  wordpress: 'embed.settings.wordpress',
  html: 'embed.settings.html',
  gtm: 'embed.settings.gtm.title',
};

export function EmbedSettingsPage() {
  const { t } = useTranslation();
  const [method, setMethod] = useState<EmbedMethod>('wordpress');
  const [widgetLoaded, setWidgetLoaded] = useState(false);
  const { org, user, isLoading: userLoading } = useCurrentUser();
  const bookingSite = useOrgBookingSite(org?.id, org?.slug ?? null);

  if (user && needsOrgSetup(user)) {
    return <Navigate to="/onboarding" replace />;
  }

  const choose = (next: EmbedMethod) => {
    if (next === 'html') setWidgetLoaded(true);
    setMethod(next);
  };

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
        <div
          role="group"
          aria-label={t('embed.settings.method')}
          className="flex gap-1 overflow-x-auto border-b text-sm font-medium [scrollbar-width:none]"
        >
          {METHODS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={method === value}
              onClick={() => choose(value)}
              className="min-h-11 shrink-0 cursor-pointer whitespace-nowrap border-b-2 border-transparent px-3 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-pressed:border-primary aria-pressed:font-semibold aria-pressed:text-primary-text"
            >
              {t(METHOD_LABELS[value])}
            </button>
          ))}
        </div>
        {widgetLoaded && (
          <div hidden={method !== 'html'}>
            <EmbedWidgetBlock origin={origin} orgSlug={site.orgSlug} />
          </div>
        )}
        {method === 'wordpress' && <EmbedPluginSteps origin={origin} />}
        {method === 'gtm' ? (
          <EmbedGtmField orgId={org.id} config={config} />
        ) : (
          <>
            <EmbedConnectedSites orgId={org.id} />
            <EmbedDomainStatus site={site} config={config} />
          </>
        )}
      </div>
    );
  }

  return (
    <AppShell>
      <div className="max-w-[60rem] space-y-5" data-testid="embed-settings-page">
        <PageHeader crumbs={[]} title={t('embed.settings.title')} description={t('embed.settings.description')} />
        {body}
      </div>
    </AppShell>
  );
}
