import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { StatusPill } from '@/components/shared/status/status-pill';
import { SettingsCard } from '@/components/shared/settings-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Stepper } from '@/components/ui/stepper';
import { getProblemMessage } from '@/lib/api-errors';
import { formatCurrency } from '@/lib/utils';
import { usePropertyGroups } from '@/queries/use-property-sheet';
import { useCancellationPolicies, useProperties } from '@/queries/use-properties';
import { useApplyBulkSettings, usePreviewBulkSettings } from '@/queries/use-property-starting-values';
import { BULK_SETTING_FIELDS, type BulkSettingField, type BulkSettingsResult } from '@/types/property-starting-values.types';
import { PropertyLabel } from '../components/property-label';
import { numberOf } from '../components/settings-draft';
import { SettingsTable } from '../components/settings-table';

const MAX_PROPERTIES = 200;
const STEPS = ['properties', 'value', 'preview'] as const;

type FieldKind = 'time' | 'money' | 'percent' | 'nights' | 'policy';
const FIELD_KIND: Record<BulkSettingField, FieldKind> = {
  checkInFrom: 'time',
  checkOutBy: 'time',
  lateArrivalUntil: 'time',
  damageDeposit: 'money',
  cleaningFee: 'money',
  cancellationPolicyId: 'policy',
  minNights: 'nights',
  weekendSurchargePercent: 'percent',
  weeklyDiscountPercent: 'percent',
  monthlyDiscountPercent: 'percent',
  petFee: 'money',
  extraGuestFeePerNight: 'money',
};

export function PropertyBulkPage() {
  const { t } = useTranslation();
  const properties = useProperties({ mode: 'short' });
  const [round, setRound] = useState(0);
  if (properties.isLoading) return <Skeleton className="h-64 w-full" />;
  if (properties.isError) {
    return <ErrorState title={t('settingsCenter.cleaning.loadError')} error={properties.error} onRetry={() => void properties.refetch()} />;
  }
  return <BulkWizard key={round} properties={properties.data ?? []} onRestart={() => setRound((current) => current + 1)} />;
}

interface BulkProperty {
  id: string;
  name: string;
  shortCode?: string | null;
  groupId?: string | null;
  currency?: string;
}

function BulkWizard({ properties, onRestart }: { properties: readonly BulkProperty[]; onRestart: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [field, setField] = useState<BulkSettingField>('checkInFrom');
  const [text, setText] = useState('');
  const preview = usePreviewBulkSettings();
  const apply = useApplyBulkSettings();
  const formatValue = useBulkValue(field, properties);

  const kind = FIELD_KIND[field];
  const numeric = kind !== 'time' && kind !== 'policy';
  const amount = numberOf(text);
  const textInvalid = numeric && text.trim() !== '' && amount === null;
  const request = { propertyIds: [...selected], field, value: text.trim() === '' ? null : numeric ? String(amount) : text };
  const fieldName = t(`settingsCenter.bulk.fields.${field}`);

  const showPreview = () => {
    if (textInvalid) return;
    apply.reset();
    preview.mutate(request, { onSuccess: () => setStep(2) });
  };

  return (
    <div className="space-y-4" data-testid="settings-property-bulk">
      <SettingsCard title={t('settingsCenter.pages.properties_bulk.title')}>
        <Stepper steps={STEPS.map((id) => ({ id, label: t(`settingsCenter.bulk.steps.${id}`) }))} current={step} label={t('settingsCenter.pages.properties_bulk.title')} />
        {step === 0 && <PropertyChoice properties={properties} selected={selected} onChange={setSelected} onNext={() => setStep(1)} />}
        {step === 1 && (
          <div className="space-y-4">
            <fieldset className="grid gap-2 sm:grid-cols-3">
              <legend className="mb-2 text-sm font-semibold">{t('settingsCenter.bulk.field')}</legend>
              {BULK_SETTING_FIELDS.map((option) => (
                <label key={option} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm has-checked:border-primary has-checked:bg-primary-soft has-checked:font-semibold">
                  <input type="radio" name="bulk-field" className="size-4 accent-primary" checked={field === option} onChange={() => { setField(option); setText(''); preview.reset(); }} data-testid={`bulk-field-${option}`} />
                  {t(`settingsCenter.bulk.fields.${option}`)}
                </label>
              ))}
            </fieldset>
            <NewValue kind={kind} label={fieldName} value={text} onChange={setText} invalid={textInvalid} />
            {preview.isError && <Alert variant="danger">{getProblemMessage(preview.error, t) ?? t('settingsCenter.bulk.previewError')}</Alert>}
            <div className="flex flex-wrap justify-between gap-2">
              <Button variant="outline" onClick={() => setStep(0)}>{t('settingsCenter.bulk.back')}</Button>
              <Button onClick={showPreview} loading={preview.isPending} disabled={textInvalid} data-testid="bulk-show-preview">{t('settingsCenter.bulk.showPreview')}</Button>
            </div>
          </div>
        )}
        {step === 2 && preview.data && (
          apply.isSuccess ? (
            <div className="space-y-4">
              <Alert variant="success" data-testid="bulk-done">{t('settingsCenter.bulk.done', { field: fieldName, count: apply.data.changedCount })}</Alert>
              <Button variant="outline" onClick={onRestart}>{t('settingsCenter.bulk.again')}</Button>
            </div>
          ) : (
            <div className="space-y-4">
              <BulkPreview result={preview.data} formatValue={formatValue} />
              {apply.isError && (
                <Alert variant="danger" action={<Button variant="outline" size="sm" onClick={() => apply.mutate(request)}>{t('settingsCenter.groups.retry')}</Button>}>
                  {t('settingsCenter.bulk.applyError')} {getProblemMessage(apply.error, t)}
                </Alert>
              )}
              <div className="flex flex-wrap justify-between gap-2">
                <Button variant="outline" onClick={() => setStep(1)} disabled={apply.isPending}>{t('settingsCenter.bulk.back')}</Button>
                <Button onClick={() => apply.mutate(request)} loading={apply.isPending} disabled={preview.data.changedCount === 0} data-testid="bulk-apply">
                  {t('settingsCenter.bulk.apply', { count: preview.data.changedCount })}
                </Button>
              </div>
            </div>
          )
        )}
      </SettingsCard>
    </div>
  );
}

function PropertyChoice({ properties, selected, onChange, onNext }: {
  properties: readonly BulkProperty[];
  selected: ReadonlySet<string>;
  onChange: (selected: ReadonlySet<string>) => void;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  const groups = usePropertyGroups();
  const [search, setSearch] = useState('');
  const [groupId, setGroupId] = useState('');
  const words = search.trim().toLocaleLowerCase();
  const shown = properties.filter((property) =>
    (groupId === '' || property.groupId === groupId)
    && `${property.shortCode ?? ''} ${property.name}`.toLocaleLowerCase().includes(words));
  const allShown = shown.length > 0 && shown.every((property) => selected.has(property.id));
  const tooMany = selected.size > MAX_PROPERTIES;
  const toggle = (ids: string[], on: boolean) => {
    const next = new Set(selected);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    onChange(next);
  };

  if (properties.length === 0) return <p className="text-sm text-muted-foreground">{t('settingsCenter.groups.noProperties')}</p>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label={t('settingsCenter.bulk.search')} placeholder={t('settingsCenter.bulk.search')} className="sm:w-64" data-testid="bulk-search" />
        {(groups.data?.length ?? 0) > 0 && (
          <Select value={groupId} onChange={(event) => setGroupId(event.target.value)} aria-label={t('settingsCenter.bulk.group')} wrapperClassName="sm:w-56">
            <option value="">{t('settingsCenter.bulk.allGroups')}</option>
            {groups.data?.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </Select>
        )}
        <span role="status" className="text-sm font-semibold sm:ms-auto" data-testid="bulk-selected">{t('settingsCenter.bulk.selected', { count: selected.size })}</span>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('settingsCenter.bulk.noMatch')}</p>
      ) : (
        <ul className="divide-y">
          <li>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
              <Checkbox checked={allShown} onCheckedChange={(checked) => toggle(shown.map((property) => property.id), checked === true)} data-testid="bulk-select-all" />
              {t('settingsCenter.bulk.selectAll')}
            </label>
          </li>
          {shown.map((property) => (
            <li key={property.id}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <Checkbox checked={selected.has(property.id)} onCheckedChange={(checked) => toggle([property.id], checked === true)} data-testid={`bulk-property-${property.id}`} />
                <PropertyLabel property={property} />
              </label>
            </li>
          ))}
        </ul>
      )}
      {tooMany && <Alert variant="warning">{t('settingsCenter.bulk.tooMany', { max: MAX_PROPERTIES })}</Alert>}
      <div className="flex justify-end">
        <Button onClick={onNext} disabled={selected.size === 0 || tooMany} data-testid="bulk-next">{t('settingsCenter.bulk.next')}</Button>
      </div>
    </div>
  );
}

function NewValue({ kind, label, value, onChange, invalid }: { kind: FieldKind; label: string; value: string; onChange: (value: string) => void; invalid: boolean }) {
  const { t } = useTranslation();
  const policies = useCancellationPolicies(kind === 'policy');
  return (
    <Field
      label={t('settingsCenter.bulk.newValue', { field: label })}
      hint={t(`settingsCenter.bulk.hints.${kind}`)}
      error={invalid ? t('settingsCenter.bulk.invalidNumber') : undefined}
      className="max-w-xs"
    >
      {kind === 'policy' ? (
        <Select value={value} onChange={(event) => onChange(event.target.value)} data-testid="bulk-value">
          <option value="">{t('settingsCenter.propertyDefaults.notSet')}</option>
          {policies.data?.map((policy) => <option key={policy.id} value={policy.id}>{policy.name}</option>)}
        </Select>
      ) : (
        <Input type={kind === 'time' ? 'time' : 'text'} inputMode={kind === 'time' ? undefined : kind === 'nights' ? 'numeric' : 'decimal'} value={value} onChange={(event) => onChange(event.target.value)} data-testid="bulk-value" />
      )}
    </Field>
  );
}

function useBulkValue(field: BulkSettingField, properties: readonly BulkProperty[]) {
  const { t } = useTranslation();
  const kind = FIELD_KIND[field];
  const policies = useCancellationPolicies(kind === 'policy');
  return (value: string | null, propertyId: string) => {
    if (value === null || value === '') return t('settingsCenter.propertyDefaults.notSet');
    if (kind === 'money') return formatCurrency(Number(value), properties.find((property) => property.id === propertyId)?.currency ?? 'EUR');
    if (kind === 'percent') return t('settingsCenter.touristTax.percent', { percent: Number(value) });
    if (kind === 'nights') return t('settingsCenter.touristTax.nights', { count: Number(value) });
    if (kind === 'policy') return policies.data?.find((policy) => policy.id === value)?.name ?? '—';
    return value.slice(0, 5);
  };
}

function BulkPreview({ result, formatValue }: { result: BulkSettingsResult; formatValue: (value: string | null, propertyId: string) => string }) {
  const { t } = useTranslation();
  return (
    <SettingsTable
      label={t('settingsCenter.bulk.steps.preview')}
      testId="bulk-preview"
      rows={result.items}
      rowKey={(item) => item.propertyId}
      columns={[
        { id: 'property', label: t('settingsCenter.cleaning.columns.property'), render: (item) => <PropertyLabel property={item} /> },
        { id: 'current', label: t('settingsCenter.bulk.now'), render: (item) => formatValue(item.current, item.propertyId) },
        { id: 'next', label: t('settingsCenter.bulk.after'), render: (item) => <strong>{formatValue(item.next, item.propertyId)}</strong> },
        {
          id: 'changes',
          label: <span className="sr-only">{t('settingsCenter.bulk.outcome')}</span>,
          bare: true,
          render: (item) => item.changes
            ? <span className="font-semibold text-warning-foreground">{t('settingsCenter.bulk.changes')}</span>
            : <StatusPill tone="success" icon={Check}>{t('settingsCenter.bulk.same')}</StatusPill>,
        },
      ]}
    />
  );
}
