import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { TriangleAlert } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { SettingsCard } from '@/components/shared/settings-card';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { supportConfig } from '@/config/support.config';
import { bookingChannelName } from '@/features/bookings/lib/ota-stay';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getProblemMessage } from '@/lib/api-errors';
import { formatCurrency } from '@/lib/utils';
import { useSaveTouristTaxPaymentSettings, useTouristTaxInUse, useTouristTaxPaymentSettings } from '@/queries/use-tourist-tax-settings';
import type { TouristTaxRate } from '@/types';
import type { TouristTaxInUse, TouristTaxPaymentSettings } from '@/types/tourist-tax-settings.types';
import { SettingSwitch } from '../components/setting-switch';
import { SettingsTable } from '../components/settings-table';
import { useSettingsDraft } from '../components/settings-draft';
import { SheetSaveBar } from '../property-sheet/sheet-save-bar';

type ComuneInUse = TouristTaxInUse['comuni'][number];

export function TouristTaxSettingsPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const inUse = useTouristTaxInUse();

  return (
    <div className="space-y-4" data-testid="settings-tourist-tax">
      {inUse.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : inUse.isError || !inUse.data ? (
        <ErrorState title={t('settingsCenter.touristTax.loadError')} error={inUse.error} onRetry={() => void inUse.refetch()} />
      ) : (
        <>
          <RatesCard comuni={inUse.data.comuni} />
          {inUse.data.comuni.length > 0 && <CollectorsCard comuni={inUse.data.comuni} />}
        </>
      )}
      {flags.touristTaxOnlinePayment && <OnlinePayment />}
    </div>
  );
}

function rateAmount(rate: TouristTaxRate, country: string, t: TFunction): string {
  if (rate.percentOfNightlyPrice !== null) return t('settingsCenter.touristTax.percent', { percent: rate.percentOfNightlyPrice });
  return formatCurrency(rate.ratePerPersonPerNight, country === 'CH' ? 'CHF' : 'EUR');
}

/** The rates of a comune often differ by season or category: each one is on its own line. */
function RateLines({ rates, children }: { rates: TouristTaxRate[]; children: (rate: TouristTaxRate) => React.ReactNode }) {
  return <span className="grid gap-1">{rates.map((rate) => <span key={rate.id}>{children(rate)}</span>)}</span>;
}

function RatesCard({ comuni }: { comuni: ComuneInUse[] }) {
  const { t } = useTranslation();
  const missing = <span className="text-muted-foreground">—</span>;
  return (
    <SettingsCard title={t('settingsCenter.touristTax.ratesTitle')} description={t('settingsCenter.touristTax.ratesHint')} testId="tourist-tax-rates">
      {comuni.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('settingsCenter.touristTax.empty')}</p>
      ) : (
        <SettingsTable
          label={t('settingsCenter.touristTax.ratesTitle')}
          rows={comuni}
          rowKey={(comune) => comune.istatCode ?? comune.city}
          columns={[
            { id: 'comune', label: t('settingsCenter.touristTax.columns.comune'), render: (comune) => comune.city },
            { id: 'properties', label: t('settingsCenter.touristTax.columns.properties'), render: (comune) => comune.propertyCount },
            {
              id: 'rate',
              label: t('settingsCenter.touristTax.columns.rate'),
              render: (comune) => comune.rates.length === 0
                ? <StatusPill tone="warning" icon={TriangleAlert}>{t('settingsCenter.touristTax.rateMissing')}</StatusPill>
                : (
                  <RateLines rates={comune.rates}>
                    {(rate) => <>{rateAmount(rate, comune.country, t)}{rate.accommodationCategory ? <span className="text-muted-foreground"> · {rate.accommodationCategory}</span> : null}</>}
                  </RateLines>
                ),
            },
            {
              id: 'exemptions',
              label: t('settingsCenter.touristTax.columns.exemptions'),
              render: (comune) => comune.rates.length === 0 ? missing : (
                <RateLines rates={comune.rates}>
                  {(rate) => rate.minimumAge > 0 ? t('settingsCenter.touristTax.under', { age: rate.minimumAge }) : missing}
                </RateLines>
              ),
            },
            {
              id: 'max',
              label: t('settingsCenter.touristTax.columns.max'),
              render: (comune) => comune.rates.length === 0 ? missing : (
                <RateLines rates={comune.rates}>
                  {(rate) => rate.maxNights ? t('settingsCenter.touristTax.nights', { count: rate.maxNights }) : missing}
                </RateLines>
              ),
            },
            {
              id: 'source',
              label: t('settingsCenter.touristTax.columns.source'),
              render: (comune) => comune.rates.length === 0
                ? supportConfig.email
                  ? <a className="font-medium text-primary-text underline underline-offset-4" href={`mailto:${supportConfig.email}?subject=${encodeURIComponent(t('settingsCenter.touristTax.reportSubject', { comune: comune.city }))}`}>{t('settingsCenter.touristTax.report')}</a>
                  : missing
                : (
                  <RateLines rates={comune.rates}>
                    {(rate) => rate.sourceUrl
                      ? <a className="font-medium text-primary-text underline underline-offset-4" href={rate.sourceUrl} target="_blank" rel="noreferrer">{t('settingsCenter.touristTax.openSource')}</a>
                      : missing}
                  </RateLines>
                ),
            },
          ]}
        />
      )}
    </SettingsCard>
  );
}

function CollectorsCard({ comuni }: { comuni: ComuneInUse[] }) {
  const { t } = useTranslation();
  const channels = [...new Set(comuni.flatMap((comune) => comune.collectors.map((row) => row.channel)))];
  const textOf = (comune: ComuneInUse, channel: string) => {
    const collector = comune.collectors.find((row) => row.channel === channel)?.collector;
    return t(`settingsCenter.touristTax.collectors.${collector ?? 'ask'}`);
  };
  return (
    <SettingsCard title={t('settingsCenter.touristTax.collectorsTitle')} description={t('settingsCenter.touristTax.collectorsHint')} testId="tourist-tax-collectors">
      <dl className="divide-y text-sm">
        {channels.map((channel) => {
          const answers = [...new Set(comuni.map((comune) => textOf(comune, channel)))];
          return (
            <div key={channel} className="grid gap-1 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[14rem_minmax(0,1fr)]">
              <dt className="font-semibold">{bookingChannelName(channel, t)}</dt>
              <dd className="grid gap-0.5">
                {answers.length === 1 ? answers[0] : comuni.map((comune) => <span key={comune.istatCode ?? comune.city}>{comune.city}: {textOf(comune, channel)}</span>)}
              </dd>
            </div>
          );
        })}
      </dl>
    </SettingsCard>
  );
}

function OnlinePayment() {
  const { t } = useTranslation();
  const settings = useTouristTaxPaymentSettings();
  if (settings.isLoading) return <Skeleton className="h-32 w-full" />;
  if (settings.isError || !settings.data) {
    return <ErrorState title={t('settingsCenter.touristTax.paymentLoadError')} error={settings.error} onRetry={() => void settings.refetch()} />;
  }
  return <OnlinePaymentForm key={JSON.stringify(settings.data)} settings={settings.data} />;
}

function OnlinePaymentForm({ settings }: { settings: TouristTaxPaymentSettings }) {
  const { t } = useTranslation();
  const update = useSaveTouristTaxPaymentSettings();
  const { draft, set, changes, reset } = useSettingsDraft(
    { enabled: settings.enabled, requiredBeforeAccessCode: settings.requiredBeforeAccessCode },
    { enabled: t('settingsCenter.touristTax.onlineTitle'), requiredBeforeAccessCode: t('settingsCenter.touristTax.beforeCode') },
  );
  return (
    <>
      <SettingsCard title={t('settingsCenter.touristTax.onlineTitle')} testId="tourist-tax-online">
        <SettingSwitch
          title={t('settingsCenter.touristTax.online')}
          hint={t('settingsCenter.touristTax.onlineHint')}
          checked={draft.enabled}
          onChange={(enabled) => set({ enabled, requiredBeforeAccessCode: enabled && draft.requiredBeforeAccessCode })}
          testId="tourist-tax-online-switch"
        />
        <SettingSwitch
          title={t('settingsCenter.touristTax.beforeCode')}
          hint={t('settingsCenter.touristTax.beforeCodeHint')}
          checked={draft.requiredBeforeAccessCode}
          disabled={!draft.enabled}
          onChange={(requiredBeforeAccessCode) => set({ requiredBeforeAccessCode })}
          testId="tourist-tax-before-code-switch"
        />
        {draft.enabled && !settings.paymentsReady && <Alert variant="warning">{t('settingsCenter.touristTax.paymentsNotReady')}</Alert>}
      </SettingsCard>
      <SheetSaveBar
        changes={changes}
        saving={update.isPending}
        onCancel={reset}
        onSave={() => update.mutate({ ...draft, paymentsReady: settings.paymentsReady })}
        error={update.isError ? getProblemMessage(update.error, t) ?? t('orgSettings.saveFailed') : null}
      />
    </>
  );
}
