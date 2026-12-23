import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { SettingsCard } from '@/components/shared/settings-card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { getProblemMessage } from '@/lib/api-errors';
import { usePropertyStartingValues, useSaveStartingPrices } from '@/queries/use-property-starting-values';
import type { PropertyStartingPrices, PropertyStartingValues } from '@/types/property-starting-values.types';
import { BulkSettingsNotice } from '../components/bulk-settings-notice';
import { isNumberBetween, numberOf, numberText, useSettingsDraft } from '../components/settings-draft';
import { SheetSaveBar } from '../property-sheet/sheet-save-bar';

interface PriceRule {
  key: keyof PropertyStartingPrices;
  min: number;
  max: number;
  integer?: boolean;
  hint?: boolean;
}

const RULES: readonly PriceRule[] = [
  { key: 'weekendSurchargePercent', min: 0, max: 100, hint: true },
  { key: 'weeklyDiscountPercent', min: 0, max: 100 },
  { key: 'monthlyDiscountPercent', min: 0, max: 100 },
  { key: 'minNights', min: 1, max: 30, integer: true },
  { key: 'petFee', min: 0, max: 1000, hint: true },
  { key: 'extraGuestFeePerNight', min: 0, max: 1000 },
];

const byRule = <T,>(value: (rule: PriceRule) => T) =>
  Object.fromEntries(RULES.map((rule) => [rule.key, value(rule)])) as Record<keyof PropertyStartingPrices, T>;

export function PricingRulesPage() {
  const { t } = useTranslation();
  const values = usePropertyStartingValues();
  if (values.isLoading) return <Skeleton className="h-48 w-full" />;
  if (values.isError || !values.data) {
    return <ErrorState title={t('settingsCenter.pricingRules.loadError')} error={values.error} onRetry={() => void values.refetch()} />;
  }
  return <PricingRulesForm key={values.data.updatedAt ?? 'new'} values={values.data} />;
}

function PricingRulesForm({ values }: { values: PropertyStartingValues }) {
  const { t, i18n } = useTranslation();
  const update = useSaveStartingPrices();
  const { draft, set, changes, reset } = useSettingsDraft(
    byRule((rule) => numberText(values[rule.key], i18n.language)),
    byRule((rule) => t(`settingsCenter.pricingRules.names.${rule.key}`)),
  );
  const isValid = (rule: PriceRule) => isNumberBetween(draft[rule.key], rule.min, rule.max, rule.integer);
  const invalid = RULES.some((rule) => !isValid(rule));
  const save = () => {
    if (!invalid) update.mutate(byRule((rule) => numberOf(draft[rule.key])));
  };

  return (
    <form onSubmit={(event) => { event.preventDefault(); save(); }} className="space-y-4" data-testid="settings-pricing-rules" noValidate>
      <BulkSettingsNotice>{t('settingsCenter.pricingRules.notice')}</BulkSettingsNotice>
      <SettingsCard title={t('settingsCenter.pricingRules.title')}>
        <div className="grid gap-4 sm:grid-cols-3">
          {RULES.map((rule) => (
            <Field
              key={rule.key}
              label={t(`settingsCenter.pricingRules.fields.${rule.key}`)}
              hint={rule.hint ? t(`settingsCenter.pricingRules.hints.${rule.key}`) : undefined}
              error={isValid(rule) ? undefined : t('settingsCenter.pricingRules.range', { min: rule.min, max: rule.max })}
            >
              <Input
                inputMode={rule.integer ? 'numeric' : 'decimal'}
                value={draft[rule.key]}
                onChange={(event) => set({ [rule.key]: event.target.value })}
                data-testid={`pricing-rule-${rule.key}`}
              />
            </Field>
          ))}
        </div>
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
