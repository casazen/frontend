import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Settings2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { SettingsCard } from '@/components/shared/settings-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { marketingChoices, type MarketingChoiceId } from '@/features/marketing/marketing-choices';
import { propertyOption } from '@/features/marketing/property-options';
import { SettingsWizard } from '@/features/marketing/settings-wizard';
import { useSegments } from '@/queries/campaigns';
import { useMarketingSettings } from '@/queries/marketing-settings';
import { useProperties } from '@/queries/use-properties';
import { useOrgSettings } from '@/features/settings/organization/use-org-settings';

const AGENCY_DETAILS_PATH = '/app/settings/agency';
const MARKETING_PATH = '/app/short-rent/crm/campaigns';

export function MarketingSettingsPage() {
  const { t } = useTranslation();
  const settings = useMarketingSettings();
  const properties = useProperties({ mode: 'short' });
  const segments = useSegments();
  const { data: org } = useOrgSettings(true);
  const [open, setOpen] = useState<MarketingChoiceId | null>(null);
  const houses = useMemo(() => (properties.data ?? []).map(propertyOption), [properties.data]);

  return (
    <div className="space-y-4" data-testid="marketing-settings-page">
      <PageHeader title={t('nav.marketingSettings')} description={t('settingsHub.marketing.description')} crumbs="auto" />
      <section className="space-y-4 rounded-lg border bg-card p-4 sm:p-5">
        <p className="text-sm">{t('settingsHub.marketing.text')}</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setOpen('voice')}>
            <Settings2 aria-hidden="true" className="size-4" />
            {t('marketingStudio.settings')}
          </Button>
          <Button asChild variant="outline">
            <Link to={MARKETING_PATH}>{t('settingsHub.marketing.open')}</Link>
          </Button>
        </div>
      </section>
      <SettingsCard title={t('settingsHub.marketing.choices')} bodyClassName="divide-y space-y-0 py-0" testId="marketing-choices">
        {settings.data && !properties.isPending && !segments.isPending ? (
          marketingChoices(settings.data, houses, segments.data ?? [], t).map(({ id, label, value }) => (
            <div key={id} className="grid gap-1 py-3 text-sm sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
              <p className="text-muted-foreground">{label}</p>
              <p className="min-w-0 break-words font-medium">{value.replace(/\n/g, ' · ')}</p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="justify-self-start"
                onClick={() => setOpen(id)}
                aria-label={`${t('marketingHub.settingsWizard.review.change')}: ${label}`}
                data-testid={`marketing-change-${id}`}
              >
                {t('marketingHub.settingsWizard.review.change')}
              </Button>
            </div>
          ))
        ) : settings.isError ? (
          <ErrorState title={t('marketingHub.settingsWizard.gate.errorTitle')} error={settings.error} onRetry={() => void settings.refetch()} />
        ) : (
          <div className="py-4">
            <SkeletonLine lines={4} label={t('marketingHub.settingsWizard.gate.loading')} />
          </div>
        )}
      </SettingsCard>
      {org && !org.registeredOffice?.trim() && (
        <Alert
          variant="warning"
          title={t('settingsHub.marketing.senderTitle')}
          data-testid="marketing-sender-missing"
          action={
            <Button asChild variant="outline" size="sm">
              <Link to={AGENCY_DETAILS_PATH}>{t('settingsHub.marketing.senderAction')}</Link>
            </Button>
          }
        >
          {t('settingsHub.marketing.senderText', { name: org.name })}
        </Alert>
      )}
      <SettingsWizard key={open} open={open !== null} initialStep={open ?? undefined} onOpenChange={(next) => !next && setOpen(null)} />
    </div>
  );
}
