import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { BookingSiteNav } from '../components/booking-site-nav';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCurrentUser, useEntitlement } from '@/queries/use-users';
import { needsOrgSetup } from '@/lib/onboarding';
import type { PublicHostMode } from '@/types/domain.types';
import { getProblemMessage } from '@/lib/api-errors';
import { CopyDomainValue } from './dns-instructions-panel';
import { DomainStatusBadge } from './domain-status-badge';
import { DomainStatusPanel } from './domain-status-panel';
import { DomainSurfacesPanel } from './domain-surfaces-panel';
import { useOrgDomain, useSetOrgDomain, useVerifyOrgDomain } from './use-org-domain';

export function CustomDomainSettingsPage() {
  const { t } = useTranslation();
  const { org, user } = useCurrentUser();
  const { data: entitlement } = useEntitlement();
  const { data: domainConfig, isLoading, isError, error, refetch } = useOrgDomain(org?.id, true, { fresh: true });
  const setDomain = useSetOrgDomain(org?.id);
  const verifyDomain = useVerifyOrgDomain(org?.id);

  const [hostMode, setHostMode] = useState<PublicHostMode>('CasazenPath');
  const [subdomain, setSubdomain] = useState('');
  const [customDomain, setCustomDomain] = useState('');

  const savedMode = domainConfig
    ? JSON.stringify([domainConfig.publicHostMode, domainConfig.subdomain ?? '', domainConfig.customDomain ?? ''])
    : null;
  const [syncedMode, setSyncedMode] = useState<string | null>(null);
  if (savedMode !== syncedMode) {
    setSyncedMode(savedMode);
    if (domainConfig) {
      setHostMode(domainConfig.publicHostMode);
      setSubdomain(domainConfig.subdomain ?? '');
      setCustomDomain(domainConfig.customDomain ?? '');
    }
  }

  if (user && needsOrgSetup(user)) {
    return <Navigate to="/onboarding" replace />;
  }

  if (!org) {
    return (
      <AppShell>
        <p className="text-muted-foreground">{t('domain.settings.noOrg')}</p>
      </AppShell>
    );
  }

  const canUseCustomDomain = entitlement?.canUseCustomDomain ?? domainConfig?.canUseCustomDomain ?? false;
  const own = domainConfig?.publicHostMode === 'CustomDomain' && domainConfig.customDomain;
  const verified = own && canUseCustomDomain && domainConfig.domainVerificationStatus === 'Verified';
  const urls = domainConfig?.publicUrls;
  const shareUrl = (verified && urls?.customDomainUrl)
    || (domainConfig?.publicHostMode === 'CasazenSubdomain' && urls?.subdomainUrl)
    || urls?.pathUrl;

  const handleSave = () => {
    setDomain.mutate({
      hostMode,
      subdomain: hostMode === 'CasazenSubdomain' ? subdomain || org.slug : undefined,
      customDomain: hostMode === 'CustomDomain' ? customDomain : undefined,
    });
  };

  return (
    <AppShell>
      <div className="space-y-2 sm:space-y-4" data-testid="custom-domain-settings-page">
        <PageHeader crumbs={[]} title={t('domain.settings.title')} />
        <BookingSiteNav />

        {isLoading ? (
          <p className="text-muted-foreground" data-testid="domain-loading">
            {t('domain.settings.loading')}
          </p>
        ) : isError && !domainConfig ? (
          <Card role="alert" data-testid="domain-load-error">
            <CardContent className="space-y-3 py-6 text-center">
              <p className="text-sm text-destructive">{getProblemMessage(error, t) ?? t('domain.settings.loadError')}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
                {t('domain.settings.retry')}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-6 pt-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
            <section className="min-w-0 space-y-1 sm:space-y-3 sm:rounded-md sm:border sm:bg-card sm:p-6" data-testid="domain-current-config">
              {own && (
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="break-all text-lg font-semibold">{own}</h2>
                  <DomainStatusBadge status={domainConfig.domainVerificationStatus} detail={domainConfig.status?.detail} />
                </header>
              )}
              <details key={savedMode} open={!own}>
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-primary-text">
                  {own ? t('domain.settings.edit') : t('domain.settings.modeTitle')}
                </summary>
                <div className="space-y-4 pb-4">
                  <p className="text-sm text-muted-foreground">{t('domain.settings.modeDescription')}</p>
                  <div className="space-y-2">
                    <Label htmlFor="host-mode">{t('domain.settings.modeTitle')}</Label>
                    <select
                      id="host-mode"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={hostMode}
                      onChange={(e) => setHostMode(e.target.value as PublicHostMode)}
                      data-testid="host-mode-radio"
                    >
                      <option value="CasazenPath">{t('domain.modes.path')}</option>
                      <option value="CasazenSubdomain">{t('domain.modes.subdomain')}</option>
                      <option value="CustomDomain" disabled={!canUseCustomDomain}>
                        {t('domain.modes.custom')}
                      </option>
                    </select>
                  </div>

                  {!canUseCustomDomain && (
                    <p className="text-sm text-muted-foreground" data-testid="upgrade-cta">
                      {t('domain.settings.upgradeCta')}{' '}
                      <Link to="/app/short-rent/settings/plan" className="underline">
                        {t('domain.settings.upgradeLink')}
                      </Link>
                    </p>
                  )}

                  {hostMode === 'CasazenSubdomain' && (
                    <div className="space-y-2">
                      <Label htmlFor="subdomain">{t('domain.settings.subdomainLabel')}</Label>
                      <Input
                        id="subdomain"
                        data-testid="subdomain-input"
                        placeholder={org.slug}
                        value={subdomain}
                        onChange={(e) => setSubdomain(e.target.value)}
                      />
                    </div>
                  )}

                  {hostMode === 'CustomDomain' && canUseCustomDomain && (
                    <div className="space-y-2">
                      <Label htmlFor="custom-domain">{t('domain.settings.customDomainLabel')}</Label>
                      <Input
                        id="custom-domain"
                        data-testid="custom-domain-input"
                        placeholder={t('domain.settings.customDomainPlaceholder')}
                        value={customDomain}
                        onChange={(e) => setCustomDomain(e.target.value)}
                      />
                    </div>
                  )}

                  <Button
                    type="button"
                    onClick={handleSave}
                    disabled={setDomain.isPending}
                    data-testid="save-domain-settings"
                  >
                    {t('domain.settings.save')}
                  </Button>
                </div>
              </details>
              {domainConfig && (
                <div className="space-y-3 text-sm">
                  {domainConfig.publicHostMode === 'CustomDomain' && !canUseCustomDomain && (
                    <p
                      className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-destructive"
                      role="alert"
                      data-testid="domain-plan-lapsed"
                    >
                      {t('domain.settings.planLapsed')}
                    </p>
                  )}

                  {domainConfig.publicHostMode === 'CustomDomain' && domainConfig.customDomain && (
                    <DomainStatusPanel
                      config={domainConfig}
                      verifying={verifyDomain.isPending}
                      onVerify={() => verifyDomain.mutate()}
                    />
                  )}
                </div>
              )}
            </section>

            {urls && shareUrl && (
              <aside className="min-w-0 space-y-3 text-sm lg:pt-6">
                <h2 className="text-base font-semibold">{t('domain.settings.guestLink')}</h2>
                {own && !verified && <p>{t('domain.settings.fallback')}</p>}
                <div className="flex items-center justify-between gap-2 rounded-md border bg-card pl-3">
                  <a href={shareUrl} target="_blank" rel="noreferrer" className="break-all underline">{shareUrl}</a>
                  <CopyDomainValue value={shareUrl} label={t('domain.settings.copy')} />
                </div>
                {shareUrl !== urls.pathUrl && (
                  <p className="break-all">{t('domain.settings.pathUrl')} <a className="underline" target="_blank" rel="noreferrer" href={urls.pathUrl}>{urls.pathUrl}</a></p>
                )}
              </aside>
            )}
            {domainConfig && <DomainSurfacesPanel orgId={org.id} config={domainConfig} />}
          </div>
        )}
      </div>
    </AppShell>
  );
}
