import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { SettingsCard } from '@/components/shared/settings-card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { useOrgSettings, useUpdateOrgSettings } from '@/features/settings/organization/use-org-settings';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getProblemMessage } from '@/lib/api-errors';
import { useCancellationPolicies } from '@/queries/use-properties';
import { usePropertyStartingValues, useSaveStartingFields } from '@/queries/use-property-starting-values';
import type { OrgSettings } from '@/types';
import type { PropertyStartingValues } from '@/types/property-starting-values.types';
import { BulkSettingsNotice } from '../components/bulk-settings-notice';
import { isNumberBetween, numberOf, numberText, useSettingsDraft } from '../components/settings-draft';
import { SheetSaveBar } from '../property-sheet/sheet-save-bar';

const MAX_AMOUNT = { damageDeposit: 50_000, cleaningFee: 10_000 } as const;

const minutesOf = (time: string | null | undefined) => (time ? time.slice(0, 5) : '');

export function PropertyDefaultsPage() {
  const { flags } = useFeatureFlags();
  return flags.propertyStartingValues ? <StartingValues /> : <LateArrivalOnly />;
}

function StartingValues() {
  const { t } = useTranslation();
  const values = usePropertyStartingValues();
  if (values.isLoading) return <Skeleton className="h-48 w-full" />;
  if (values.isError || !values.data) {
    return <ErrorState title={t('settingsCenter.propertyDefaults.loadError')} error={values.error} onRetry={() => void values.refetch()} />;
  }
  return <StartingValuesForm key={values.data.updatedAt ?? 'new'} values={values.data} />;
}

function StartingValuesForm({ values }: { values: PropertyStartingValues }) {
  const { t, i18n } = useTranslation();
  const policies = useCancellationPolicies();
  const update = useSaveStartingFields();
  const label = (key: string) => t(`settingsCenter.propertyDefaults.${key}`);
  const { draft, set, changes, reset } = useSettingsDraft(
    {
      checkInFrom: minutesOf(values.checkInFrom),
      checkOutBy: minutesOf(values.checkOutBy),
      lateArrivalUntil: minutesOf(values.lateArrivalUntil),
      damageDeposit: numberText(values.damageDeposit, i18n.language),
      cleaningFee: numberText(values.cleaningFee, i18n.language),
      cancellationPolicyId: values.cancellationPolicyId ?? '',
    },
    {
      checkInFrom: label('checkInFrom'),
      checkOutBy: label('checkOutBy'),
      lateArrivalUntil: label('lateArrival'),
      damageDeposit: label('damageDeposit'),
      cleaningFee: label('cleaningFee'),
      cancellationPolicyId: label('cancellation'),
    },
  );
  const amountError = (key: keyof typeof MAX_AMOUNT) =>
    isNumberBetween(draft[key], 0, MAX_AMOUNT[key]) ? undefined : t('settingsCenter.pricingRules.range', { min: 0, max: MAX_AMOUNT[key] });
  const invalid = Boolean(amountError('damageDeposit') || amountError('cleaningFee'));

  const save = () => {
    if (invalid) return;
    update.mutate({
      checkInFrom: draft.checkInFrom || null,
      checkOutBy: draft.checkOutBy || null,
      lateArrivalUntil: draft.lateArrivalUntil || null,
      damageDeposit: numberOf(draft.damageDeposit),
      cleaningFee: numberOf(draft.cleaningFee),
      cancellationPolicyId: draft.cancellationPolicyId || null,
    });
  };
  const time = (key: 'checkInFrom' | 'checkOutBy' | 'lateArrivalUntil', testId: string) => (
    <Input type="time" value={draft[key]} onChange={(event) => set({ [key]: event.target.value })} data-testid={testId} />
  );
  const amount = (key: 'damageDeposit' | 'cleaningFee', testId: string) => (
    <Input inputMode="decimal" value={draft[key]} onChange={(event) => set({ [key]: event.target.value })} data-testid={testId} />
  );

  return (
    <form onSubmit={(event) => { event.preventDefault(); save(); }} className="space-y-4" data-testid="settings-property-defaults" noValidate>
      <BulkSettingsNotice>{t('settingsCenter.propertyDefaults.notice')}</BulkSettingsNotice>
      <SettingsCard title={t('settingsCenter.propertyDefaults.timesTitle')}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={label('checkInFrom')}>{time('checkInFrom', 'property-defaults-check-in')}</Field>
          <Field label={label('checkOutBy')}>{time('checkOutBy', 'property-defaults-check-out')}</Field>
          <Field label={label('lateArrival')} hint={label('lateArrivalHint')}>{time('lateArrivalUntil', 'property-defaults-late-arrival')}</Field>
        </div>
      </SettingsCard>
      <SettingsCard title={label('costsTitle')}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={label('damageDepositField')} error={amountError('damageDeposit')}>{amount('damageDeposit', 'property-defaults-deposit')}</Field>
          <Field label={label('cleaningFeeField')} error={amountError('cleaningFee')}>{amount('cleaningFee', 'property-defaults-cleaning-fee')}</Field>
          <Field label={label('cancellation')} error={policies.isError ? label('policiesError') : undefined}>
            <Select value={draft.cancellationPolicyId} onChange={(event) => set({ cancellationPolicyId: event.target.value })} disabled={!policies.data} data-testid="property-defaults-policy">
              <option value="">{label('notSet')}</option>
              {policies.data?.map((policy) => <option key={policy.id} value={policy.id}>{policy.name}</option>)}
            </Select>
          </Field>
        </div>
        <p className="text-sm text-muted-foreground">
          {label('pricesElsewhere')}{' '}
          <Link to={`${SETTINGS_ROOT}/bookings/pricing`} className="font-medium text-primary-text underline underline-offset-4">{t('settingsCenter.pages.bookings_pricing.title')}</Link>.
        </p>
      </SettingsCard>
      <SheetSaveBar
        changes={changes}
        saving={update.isPending}
        saveBlocked={invalid}
        onCancel={reset}
        onSave={save}
        error={update.isError ? getProblemMessage(update.error, t) ?? t('orgSettings.saveFailed') : null}
        lastChange={values}
      />
    </form>
  );
}

function LateArrivalOnly() {
  const { t } = useTranslation();
  const settings = useOrgSettings();
  if (settings.isLoading) return <Skeleton className="h-48 w-full" />;
  if (settings.isError || !settings.data) {
    return <ErrorState title={t('settingsCenter.propertyDefaults.loadError')} error={settings.error} onRetry={() => void settings.refetch()} />;
  }
  return <LateArrivalForm key={settings.data.updatedAt ?? 'new'} settings={settings.data} />;
}

function LateArrivalForm({ settings }: { settings: OrgSettings }) {
  const { t } = useTranslation();
  const update = useUpdateOrgSettings();
  const { draft, set, changes, reset } = useSettingsDraft(
    { lateArrival: minutesOf(settings.propertyDefaults?.lateArrivalUntil) },
    { lateArrival: t('settingsCenter.propertyDefaults.lateArrival') },
  );
  const save = () =>
    update.mutate({
      name: settings.name,
      slug: settings.slug,
      contactEmail: settings.contactEmail,
      contactEmailPublic: settings.contactEmailPublic,
      defaultLateArrivalUntil: draft.lateArrival || null,
    });

  return (
    <form onSubmit={(event) => { event.preventDefault(); save(); }} className="space-y-4" data-testid="settings-property-defaults">
      <SettingsCard title={t('settingsCenter.propertyDefaults.timesTitle')}>
        <Field label={t('settingsCenter.propertyDefaults.lateArrival')} hint={t('settingsCenter.propertyDefaults.lateArrivalHint')}>
          <Input
            type="time"
            value={draft.lateArrival}
            onChange={(event) => set({ lateArrival: event.target.value })}
            className="max-w-40"
            data-testid="property-defaults-late-arrival"
          />
        </Field>
      </SettingsCard>
      <SheetSaveBar
        changes={changes}
        saving={update.isPending}
        onCancel={reset}
        onSave={save}
        error={update.isError ? getProblemMessage(update.error, t) ?? t('orgSettings.saveFailed') : null}
        lastChange={settings}
      />
    </form>
  );
}
