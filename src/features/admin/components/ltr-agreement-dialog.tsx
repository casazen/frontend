import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Pencil } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { PanelSection } from '@/components/shared/panel-section';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { SkeletonLine } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  COEFFICIENT_COMBINATIONS,
  DATA_COMPLETENESS_VALUES,
  ltrReferenceDataApi,
  type AdminAgreementDetail,
  type AdminRentBand,
  type AgreementRules,
  type UpdateAgreementInput,
  type UpdateRentBandInput,
} from '@/api/ltr-reference-data.api';
import { getProblemMessage } from '@/lib/api-errors';
import { cn, formatDate } from '@/lib/utils';
import type { DataCompleteness } from '@/types';
import { LtrAuditTrail } from './ltr-audit-trail';
import { LTR_AGREEMENTS_KEY, ltrAgreementKey, ltrAuditKey } from '../lib/ltr-query-keys';

const FIELD_GRID = 'grid gap-3.5 md:grid-cols-2';
const SUB_FASCE = [1, 2, 3];

type NumericRule = Exclude<keyof AgreementRules, 'coefficientCombination' | 'subFascia3QualifyingTypeDElements'>;

const RULE_GROUPS: { titleKey: string; fields: NumericRule[] }[] = [
  {
    titleKey: 'ltrReferenceData.rules.subFasceTitle',
    fields: [
      'requiredTypeACount',
      'subFascia2MinTypeBCount',
      'subFascia3MinTypeCCount',
      'subFascia3MinQualifyingTypeDCount',
      'subFascia3MaxMinTypeDCount',
      'stoveHeatingMinTypeBCount',
    ],
  },
  {
    titleKey: 'ltrReferenceData.rules.surfaceTitle',
    fields: [
      'smallSqmMax',
      'smallSqmUpliftPercent',
      'midSqmMin',
      'midSqmMax',
      'midSqmUpliftPercent',
      'largeSqmMin',
      'largeSqmReductionPercent',
    ],
  },
  {
    titleKey: 'ltrReferenceData.rules.coefficientsTitle',
    fields: [
      'furnishedUpliftPercent',
      'airConditioningUpliftPercent',
      'duration4UpliftPercent',
      'duration5UpliftPercent',
      'duration6UpliftPercent',
    ],
  },
  {
    titleKey: 'ltrReferenceData.rules.appurtenancesTitle',
    fields: [
      'garageAppurtenancePercent',
      'balconyAppurtenancePercent',
      'otherAppurtenancePercent',
      'greenAreaAppurtenancePercent',
    ],
  },
];

const BAND_VALUES = [
  'subFascia1MinEurSqmYear',
  'subFascia1MaxEurSqmYear',
  'subFascia2MinEurSqmYear',
  'subFascia2MaxEurSqmYear',
  'subFascia3MinEurSqmYear',
  'subFascia3MaxEurSqmYear',
] as const;

interface Props {
  agreementId: string;
  comune: string;
  onClose: () => void;
}

export function LtrAgreementDialog({ agreementId, comune, onClose }: Props) {
  const { t } = useTranslation();
  const formId = useId();
  const queryClient = useQueryClient();
  const detail = useQuery({
    queryKey: ltrAgreementKey(agreementId),
    queryFn: () => ltrReferenceDataApi.getAgreement(agreementId),
  });
  const save = useMutation({
    mutationFn: (input: UpdateAgreementInput) => ltrReferenceDataApi.updateAgreement(agreementId, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(ltrAgreementKey(agreementId), updated);
      void queryClient.invalidateQueries({ queryKey: LTR_AGREEMENTS_KEY });
      void queryClient.invalidateQueries({ queryKey: ltrAuditKey(agreementId) });
      toast.success(t('ltrReferenceData.toast.saved'));
    },
    onError: (error) => toast.error(getProblemMessage(error, t) ?? t('ltrReferenceData.toast.saveFailed')),
  });

  return (
    <ListPanel open onOpenChange={(open) => !open && onClose()} testId="ltr-agreement-panel"
      eyebrow={t('ltrReferenceData.agreement.title')} title={comune} description={t('ltrReferenceData.agreement.description')}
      footer={<>
        <Button type="button" size="sm" variant="outline" className="max-md:min-h-12 pointer-coarse:min-h-11" onClick={onClose}>{t('ltrReferenceData.close')}</Button>
        <Button type="submit" form={formId} size="sm" variant="ink" className="max-md:min-h-12 pointer-coarse:min-h-11" disabled={!detail.data} loading={save.isPending}>{t('ltrReferenceData.save')}</Button>
      </>}>
      {detail.isLoading && <SkeletonLine lines={6} label={t('shared.loading.defaultMessage')} />}
      {detail.isError && <ErrorState title={t('ltrReferenceData.loadError')} error={detail.error} onRetry={() => void detail.refetch()} />}
      {detail.data && <AgreementEditor key={detail.data.updatedAt ?? 'new'} agreement={detail.data} formId={formId} onSave={(input) => save.mutate(input)} />}
    </ListPanel>
  );
}

function toInput(agreement: AdminAgreementDetail): UpdateAgreementInput {
  const rules = Object.fromEntries(
    RULE_GROUPS.flatMap((group) => group.fields).map((field) => [field, agreement[field]]),
  ) as Record<NumericRule, number>;
  return {
    ...rules,
    coefficientCombination: agreement.coefficientCombination,
    subFascia3QualifyingTypeDElements: agreement.subFascia3QualifyingTypeDElements,
    dataCompleteness: agreement.dataCompleteness,
    sourceUrl: agreement.sourceUrl,
    expiresAt: agreement.expiresAt ? agreement.expiresAt.slice(0, 10) : null,
    expiryNote: agreement.expiryNote,
    remainsInForceUntilReplaced: agreement.remainsInForceUntilReplaced,
  };
}

function AgreementEditor({ agreement, formId, onSave }: { agreement: AdminAgreementDetail; formId: string; onSave: (input: UpdateAgreementInput) => void }) {
  const { t } = useTranslation();
  const [form, setForm] = useState<UpdateAgreementInput>(() => toInput(agreement));

  const set = <K extends keyof UpdateAgreementInput>(key: K, value: UpdateAgreementInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  return (
    <div className="space-y-3.5">
      <form
        id={formId}
        className="space-y-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            ...form,
            sourceUrl: form.sourceUrl?.trim() || null,
            expiresAt: form.expiresAt || null,
            expiryNote: form.expiryNote?.trim() || null,
            subFascia3QualifyingTypeDElements: form.subFascia3QualifyingTypeDElements?.trim() || null,
          });
        }}
      >
        <PanelSection title={t('ltrReferenceData.agreement.dataTitle')}>
          <p className="text-[13px] text-muted-foreground" data-testid="ltr-agreement-verification">
            {agreement.lastVerifiedAt
              ? t('ltrReferenceData.lastVerified', {
                  date: formatDate(agreement.lastVerifiedAt),
                  source: agreement.verificationSource ?? '—',
                })
              : t('ltrReferenceData.neverVerified')}
          </p>
          <div className={FIELD_GRID}>
            <Field label={t('ltrReferenceData.fields.dataCompleteness')}>
              <Select id="ltr-completeness" className="min-h-11" value={form.dataCompleteness} onChange={(e) => set('dataCompleteness', e.target.value as DataCompleteness)}>
                {DATA_COMPLETENESS_VALUES.map((value) => <option key={value} value={value}>{t(`ltrReferenceData.completeness.${value}`)}</option>)}
              </Select>
            </Field>
            <Field label={t('ltrReferenceData.fields.expiresAt')}>
              <Input id="ltr-expires-at" type="date" className="min-h-11" value={form.expiresAt ?? ''} onChange={(e) => set('expiresAt', e.target.value || null)} />
            </Field>
            <Field label={t('ltrReferenceData.fields.sourceUrl')} className="md:col-span-2">
              <Input id="ltr-source-url" type="url" className="min-h-11" value={form.sourceUrl ?? ''} onChange={(e) => set('sourceUrl', e.target.value)} />
            </Field>
            <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm md:col-span-2 pointer-coarse:min-h-11">
              <input type="checkbox" className="size-4.5 shrink-0 accent-(--ink-700)" checked={form.remainsInForceUntilReplaced} onChange={(e) => set('remainsInForceUntilReplaced', e.target.checked)} />
              {t('ltrReferenceData.fields.remainsInForceUntilReplaced')}
            </label>
            <Field label={t('ltrReferenceData.fields.expiryNote')} className="md:col-span-2">
              <Textarea id="ltr-expiry-note" rows={2} value={form.expiryNote ?? ''} maxLength={500} onChange={(e) => set('expiryNote', e.target.value)} />
            </Field>
          </div>
        </PanelSection>

        {RULE_GROUPS.map((group) => (
          <PanelSection key={group.titleKey} title={t(group.titleKey)}>
            <div className={cn(FIELD_GRID, 'items-end')}>
              {group.fields.map((field) => (
                <Field key={field} label={t(`ltrReferenceData.rules.${field}`)}>
                  <Input id={`ltr-rule-${field}`} type="number" min={0} step="0.01" className="min-h-11" value={String(form[field])} onChange={(e) => set(field, Number(e.target.value))} />
                </Field>
              ))}
              {group.titleKey === 'ltrReferenceData.rules.subFasceTitle' && (
                <Field label={t('ltrReferenceData.rules.subFascia3QualifyingTypeDElements')}>
                  <Input id="ltr-rule-qualifying-d" className="min-h-11" value={form.subFascia3QualifyingTypeDElements ?? ''} maxLength={100} onChange={(e) => set('subFascia3QualifyingTypeDElements', e.target.value)} />
                </Field>
              )}
              {group.titleKey === 'ltrReferenceData.rules.coefficientsTitle' && (
                <Field label={t('ltrReferenceData.rules.coefficientCombination')}>
                  <Select id="ltr-rule-combination" className="min-h-11" value={form.coefficientCombination} onChange={(e) => set('coefficientCombination', e.target.value as UpdateAgreementInput['coefficientCombination'])}>
                    {COEFFICIENT_COMBINATIONS.map((value) => <option key={value} value={value}>{t(`ltrReferenceData.combination.${value}`)}</option>)}
                  </Select>
                </Field>
              )}
            </div>
          </PanelSection>
        ))}
      </form>
      <Bands agreement={agreement} />
      <LtrAuditTrail entityId={agreement.id} />
    </div>
  );
}

function Bands({ agreement }: { agreement: AdminAgreementDetail }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <PanelSection title={t('ltrReferenceData.bands.title')}>
      {agreement.bands.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('ltrReferenceData.bands.empty')}</p>
      ) : (
        <ul className="divide-y">
          {agreement.bands.map((band) => (
            <li key={band.id} className="py-2.5 first:pt-0 last:pb-0" data-testid={editing === band.id ? 'ltr-band-edit' : 'ltr-band'}>
              {editing === band.id ? (
                <BandEditor agreementId={agreement.id} band={band} onDone={() => setEditing(null)} />
              ) : (
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1 text-[13px]">
                    <p className="font-semibold">
                      {band.zoneName} · {band.maxSqm == null
                        ? t('leases.canoneConcordato.bandOver', { min: band.minSqm })
                        : t('leases.canoneConcordato.bandBetween', { min: band.minSqm, max: band.maxSqm })}
                    </p>
                    {band.cadastralSheets && <p className="text-xs text-muted-foreground">{t('ltrReferenceData.bands.sheets', { sheets: band.cadastralSheets })}</p>}
                    <p className="text-xs text-muted-foreground">
                      {SUB_FASCE.map((n) => `${t('ltrReferenceData.bands.subFascia', { n })}: ${band[BAND_VALUES[(n - 1) * 2]]}–${band[BAND_VALUES[(n - 1) * 2 + 1]]}`).join(' · ')}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0 pointer-coarse:size-11" aria-label={`${t('ltrReferenceData.bands.edit')} ${band.zoneName}`} onClick={() => setEditing(band.id)}>
                    <Pencil className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </PanelSection>
  );
}

function BandEditor({ agreementId, band, onDone }: { agreementId: string; band: AdminRentBand; onDone: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [value, setValue] = useState<UpdateRentBandInput>(() => ({
    zoneName: band.zoneName,
    cadastralSheets: band.cadastralSheets,
    minSqm: band.minSqm,
    maxSqm: band.maxSqm,
    subFascia1MinEurSqmYear: band.subFascia1MinEurSqmYear,
    subFascia1MaxEurSqmYear: band.subFascia1MaxEurSqmYear,
    subFascia2MinEurSqmYear: band.subFascia2MinEurSqmYear,
    subFascia2MaxEurSqmYear: band.subFascia2MaxEurSqmYear,
    subFascia3MinEurSqmYear: band.subFascia3MinEurSqmYear,
    subFascia3MaxEurSqmYear: band.subFascia3MaxEurSqmYear,
  }));

  const save = useMutation({
    mutationFn: (input: UpdateRentBandInput) => ltrReferenceDataApi.updateBand(agreementId, band.id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(ltrAgreementKey(agreementId), updated);
      void queryClient.invalidateQueries({ queryKey: LTR_AGREEMENTS_KEY });
      void queryClient.invalidateQueries({ queryKey: ltrAuditKey(agreementId) });
      toast.success(t('ltrReferenceData.toast.saved'));
      onDone();
    },
    onError: (error) => toast.error(getProblemMessage(error, t) ?? t('ltrReferenceData.toast.saveFailed')),
  });

  const numberField = (key: keyof UpdateRentBandInput, label: string, nullable = false) => (
    <Field key={key} label={label}>
      <Input
        type="number"
        min={0}
        step="0.01"
        className="min-h-11"
        value={value[key] == null ? '' : String(value[key])}
        onChange={(e) =>
          setValue((current) => ({
            ...current,
            [key]: e.target.value === '' && nullable ? null : Number(e.target.value),
          }))
        }
      />
    </Field>
  );

  return (
    <div className="space-y-3">
      <div className={cn(FIELD_GRID, 'max-md:grid-cols-2')}>
        <Field label={t('ltrReferenceData.bands.zone')} className="col-span-2">
          <Input className="min-h-11" value={value.zoneName} maxLength={100} onChange={(e) => setValue((current) => ({ ...current, zoneName: e.target.value }))} />
        </Field>
        <Field label={t('ltrReferenceData.bands.sheetsLabel')} className="col-span-2">
          <Textarea rows={2} value={value.cadastralSheets ?? ''} maxLength={200} onChange={(e) => setValue((current) => ({ ...current, cadastralSheets: e.target.value || null }))} />
        </Field>
        {numberField('minSqm', t('ltrReferenceData.bands.minSqm'))}
        {numberField('maxSqm', t('ltrReferenceData.bands.maxSqm'), true)}
        {SUB_FASCE.map((n) => [
          numberField(BAND_VALUES[(n - 1) * 2], t('ltrReferenceData.bands.min', { n })),
          numberField(BAND_VALUES[(n - 1) * 2 + 1], t('ltrReferenceData.bands.max', { n })),
        ])}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={onDone}>{t('ltrReferenceData.cancel')}</Button>
        <Button type="button" size="sm" variant="ink" className="pointer-coarse:min-h-11" loading={save.isPending} onClick={() => save.mutate(value)}>{t('ltrReferenceData.bands.save')}</Button>
      </div>
    </div>
  );
}
