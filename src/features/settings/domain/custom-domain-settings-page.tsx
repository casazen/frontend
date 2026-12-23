import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { SheetSaveBar } from '@/features/settings-center/property-sheet/sheet-save-bar';
import { BookingSiteNav } from '../components/booking-site-nav';
import { RadioOption, SettingsCard } from '../components/settings-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCurrentUser, useEntitlement } from '@/queries/use-users';
import { needsOrgSetup } from '@/lib/onboarding';
import type { PublicHostMode } from '@/types/domain.types';
import { getProblemMessage } from '@/lib/api-errors';
import { CopyDomainValue } from './dns-instructions-panel';
import { DomainStatusPanel } from './domain-status-panel';
import { DomainSurfacesPanel } from './domain-surfaces-panel';
import { useOrgDomain, useSetOrgDomain, useVerifyOrgDomain } from './use-org-domain';

const withoutProtocol = (url: string) => url.replace(/^https?:\/\//, '');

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

  const resetForm = () => {
    if (!domainConfig) return;
    setHostMode(domainConfig.publicHostMode);
    setSubdomain(domainConfig.subdomain ?? '');
    setCustomDomain(domainConfig.customDomain ?? '');
  };

  const savedMode = domainConfig
    ? JSON.stringify([domainConfig.publicHostMode, domainConfig.subdomain ?? '', domainConfig.customDomain ?? ''])
    : null;
  const [syncedMode, setSyncedMode] = useState<string | null>(null);
  if (savedMode !== syncedMode) {
    setSyncedMode(savedMode);
    resetForm();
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

  const dirty =
    hostMode !== domainConfig?.publicHostMode ||
    (hostMode === 'CasazenSubdomain' && subdomain.trim() !== (domainConfig.subdomain ?? '')) ||
    (hostMode === 'CustomDomain' && customDomain.trim() !== (domainConfig.customDomain ?? ''));

  const handleSave = () => {
    setDomain.mutate({
      hostMode,
      subdomain: hostMode === 'CasazenSubdomain' ? subdomain || org.slug : undefined,
      customDomain: hostMode === 'CustomDomain' ? customDomain : undefined,
    });
  };

  return (
    <AppShell>
      <div className="max-w-[60rem] space-y-5" data-testid="custom-domain-settings-page">
        <PageHeader crumbs={[]} title={t('domain.settings.title')} description={t('domain.settings.description')} />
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
          <div className="space-y-5">
            <SettingsCard
              title={t('domain.settings.addressTitle')}
              testId="domain-current-config"
            >
              <fieldset disabled={setDomain.isPending} className="min-w-0 space-y-3">
                <legend className="sr-only">{t('domain.settings.addressTitle')}</legend>
                <RadioOption
                  name="host-mode"
                  value="CasazenPath"
                  checked={hostMode === 'CasazenPath'}
                  onChange={() => setHostMode('CasazenPath')}
                  data-testid="host-mode-CasazenPath"
                  title={t('domain.modes.path')}
                  description={urls ? withoutProtocol(urls.pathUrl) : undefined}
                />
                <RadioOption
                  name="host-mode"
                  value="CasazenSubdomain"
                  checked={hostMode === 'CasazenSubdomain'}
                  onChange={() => setHostMode('CasazenSubdomain')}
                  data-testid="host-mode-CasazenSubdomain"
                  title={t('domain.modes.subdomain')}
                  description={urls?.subdomainUrl ? withoutProtocol(urls.subdomainUrl) : t('domain.modes.subdomainHelp')}
                />
                {hostMode === 'CasazenSubdomain' && (
                  <div className="space-y-2 ps-1 sm:ps-10">
                    <Label htmlFor="subdomain">{t('domain.settings.subdomainLabel')}</Label>
                    <Input
                      id="subdomain"
                      className="max-w-md"
                      data-testid="subdomain-input"
                      placeholder={org.slug}
                      value={subdomain}
                      onChange={(e) => setSubdomain(e.target.value)}
                    />
                  </div>
                )}
                <RadioOption
                  name="host-mode"
                  value="CustomDomain"
                  checked={hostMode === 'CustomDomain'}
                  disabled={!canUseCustomDomain}
                  onChange={() => setHostMode('CustomDomain')}
                  data-testid="host-mode-CustomDomain"
                  title={t('domain.modes.custom')}
                  description={domainConfig?.customDomain || t('domain.modes.customHelp')}
                />
                {!canUseCustomDomain && (
                  <p className="text-sm text-muted-foreground" data-testid="upgrade-cta">
                    {t('domain.settings.upgradeCta')}{' '}
                    <Link to="/app/short-rent/settings/plan" className="underline">
                      {t('domain.settings.upgradeLink')}
                    </Link>
                  </p>
                )}
                {hostMode === 'CustomDomain' && canUseCustomDomain && (
                  <div className="space-y-2 ps-1 sm:ps-10">
                    <Label htmlFor="custom-domain">{t('domain.settings.customDomainLabel')}</Label>
                    <Input
                      id="custom-domain"
                      className="max-w-md"
                      data-testid="custom-domain-input"
                      placeholder={t('domain.settings.customDomainPlaceholder')}
                      value={customDomain}
                      onChange={(e) => setCustomDomain(e.target.value)}
                    />
                  </div>
                )}
              </fieldset>
              {domainConfig?.publicHostMode === 'CustomDomain' && !canUseCustomDomain && (
                <p
                  className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive"
                  role="alert"
                  data-testid="domain-plan-lapsed"
                >
                  {t('domain.settings.planLapsed')}
                </p>
              )}
              {urls && shareUrl && (
                <div className="space-y-1 border-t border-border/60 pt-4 text-sm" data-testid="domain-guest-link">
                  <h3 className="font-semibold">{t('domain.settings.guestLink')}</h3>
                  {own && !verified && <p className="text-muted-foreground">{t('domain.settings.fallback')}</p>}
                  <div className="flex items-center gap-1">
                    <a href={shareUrl} target="_blank" rel="noreferrer" className="break-all underline underline-offset-4">{shareUrl}</a>
                    <CopyDomainValue value={shareUrl} label={t('domain.settings.copy')} />
                  </div>
                  {shareUrl !== urls.pathUrl && (
                    <p className="break-all text-muted-foreground">
                      {t('domain.settings.pathUrl')}{' '}
                      <a className="underline underline-offset-4" target="_blank" rel="noreferrer" href={urls.pathUrl}>{urls.pathUrl}</a>
                    </p>
                  )}
                </div>
              )}
            </SettingsCard>
            {own && <DomainStatusPanel config={domainConfig} verifying={verifyDomain.isPending} onVerify={() => verifyDomain.mutate()} />}
            {domainConfig && <DomainSurfacesPanel orgId={org.id} config={domainConfig} />}
            <SheetSaveBar
              changes={dirty ? [t('domain.settings.addressTitle')] : []}
              saving={setDomain.isPending}
              onCancel={resetForm}
              onSave={handleSave}
              saveTestId="save-domain-settings"
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
