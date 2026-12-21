import { useId, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  CHARGE_BASES,
  MANAGER_PERCENT_BASES,
  REVENUE_ITEM_FREQUENCIES,
  REVENUE_ITEM_GUEST_BASES,
  SETTLEMENT_CHANNELS,
  SETTLEMENT_DOCUMENT_TARGETS,
  SETTLEMENT_PARTIES,
  SETTLEMENT_TAX_TREATMENTS,
  type SettlementDocumentTarget,
} from '@/types';
import {
  ACCOUNT_MAX_LENGTH,
  DESCRIPTION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  type ChannelCommissionDraft,
  type PercentChargeDraft,
  type RevenueItemDraft,
  type RowErrors,
  type RuleDraft,
} from '../settlement-model';
import { ChannelChecklist, CheckboxField, ChoiceField, DateReferenceField, FullWidth, NumberField, RowCard, ValidityFields } from './settlement-controls';

interface SectionProps {
  id: string;
  title: string;
  description: string;
  empty: string;
  hiddenCount: number;
  onAdd: () => void;
  note?: ReactNode;
  children: ReactNode;
}

export function SettlementSection({ id, title, description, empty, hiddenCount, onAdd, note, children }: SectionProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const rows = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  return (
    <section aria-labelledby={titleId} className="min-w-0 space-y-3" data-testid={`settlement-section-${id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-[1_1_16rem] space-y-1">
          <h2 id={titleId} className="break-words text-lg font-semibold">
            {title}
          </h2>
          <p className="break-words text-sm text-foreground/70">{description}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onAdd} data-testid={`settlement-add-${id}`}>
          <Plus aria-hidden="true" className="size-4" />
          {t('ownerSettlement.actions.add')}
        </Button>
      </div>
      {note}
      {rows.length === 0 ? <p className="text-sm text-foreground/60">{empty}</p> : <div className="space-y-3">{children}</div>}
      {hiddenCount > 0 ? (
        <p className="text-sm text-foreground/60" data-testid={`settlement-hidden-${id}`}>
          {t('ownerSettlement.hiddenRows', { count: hiddenCount })}
        </p>
      ) : null}
    </section>
  );
}

const TERM_FIELDS = ['priority', 'minNights', 'maxNights', 'minimumFee', 'maximumFee'] as const;
const TARGET_FIELDS = ['cleaningIn', 'extrasIn', 'touristTaxIn', 'commissionsIn'] as const;

function useTargetLabel() {
  const { t } = useTranslation();
  return (target: SettlementDocumentTarget) => t(`ownerSettlement.target.${target}`);
}

interface RowProps<T> {
  row: T;
  index: number;
  past: boolean;
  errors: RowErrors;
  onChange: (patch: Partial<T>) => void;
  onRemove: () => void;
}

export function RuleRow({ row, index, past, errors, onChange, onRemove }: RowProps<RuleDraft>) {
  const { t } = useTranslation();
  const targetLabel = useTargetLabel();
  const testId = `settlement-rule-${index}`;
  return (
    <RowCard title={t('ownerSettlement.rules.rowTitle', { number: index + 1 })} past={past} onRemove={onRemove} testId={testId}>
      <FullWidth>
        <ChannelChecklist value={row.channels} onChange={(channels) => onChange({ channels })} error={errors.channels} testId={`${testId}-channels`} />
      </FullWidth>
      <ValidityFields validFrom={row.validFrom} validTo={row.validTo} errors={errors} onChange={onChange} testId={testId} />
      <DateReferenceField value={row.dateReference} onChange={(dateReference) => onChange({ dateReference })} testId={`${testId}-date-reference`} />
      <NumberField label={t('ownerSettlement.fields.managerPercent')} value={row.managerPercent} onChange={(managerPercent) => onChange({ managerPercent })} error={errors.managerPercent} testId={`${testId}-percent`} />
      <ChoiceField
        label={t('ownerSettlement.fields.percentBase')}
        value={row.percentBase}
        options={MANAGER_PERCENT_BASES}
        labelOf={(value) => t(`ownerSettlement.percentBase.${value}`)}
        onChange={(percentBase) => onChange({ percentBase })}
        testId={`${testId}-percent-base`}
      />
      <CheckboxField
        label={t('ownerSettlement.fields.deductChannelCommission')}
        checked={row.deductChannelCommission}
        onChange={(deductChannelCommission) => onChange({ deductChannelCommission })}
        testId={`${testId}-deduct-commission`}
      />
      <CheckboxField label={t('ownerSettlement.fields.deductVat')} checked={row.deductVat} onChange={(deductVat) => onChange({ deductVat })} testId={`${testId}-deduct-vat`} />
      <NumberField
        label={t('ownerSettlement.fields.stayVatPercent')}
        value={row.stayVatPercent}
        onChange={(stayVatPercent) => onChange({ stayVatPercent })}
        optional={!row.deductVat}
        error={errors.stayVatPercent}
        testId={`${testId}-stay-vat`}
      />
      <NumberField
        label={t('ownerSettlement.fields.channelCommissionVatPercent')}
        value={row.channelCommissionVatPercent}
        onChange={(channelCommissionVatPercent) => onChange({ channelCommissionVatPercent })}
        error={errors.channelCommissionVatPercent}
        testId={`${testId}-commission-vat`}
      />
      <ChoiceField
        label={t('ownerSettlement.fields.commissionsBorneBy')}
        value={row.commissionsBorneBy}
        options={SETTLEMENT_PARTIES}
        labelOf={(value) => t(`ownerSettlement.party.${value}`)}
        onChange={(commissionsBorneBy) => onChange({ commissionsBorneBy })}
        testId={`${testId}-borne-by`}
      />
      <ChoiceField
        label={t('ownerSettlement.fields.withholdingOnCommissions')}
        value={row.withholdingOnCommissions}
        options={SETTLEMENT_TAX_TREATMENTS}
        labelOf={(value) => t(`ownerSettlement.taxTreatment.${value}`)}
        onChange={(withholdingOnCommissions) => onChange({ withholdingOnCommissions })}
        hint={t('ownerSettlement.rules.withholdingOnCommissionsHint')}
        testId={`${testId}-withholding`}
      />
      <FullWidth>
        <div className="space-y-3 rounded-lg bg-muted/40 p-4">
          <h3 className="font-medium">{t('ownerSettlement.advanced.terms')}</h3>
          <p className="text-sm text-muted-foreground">{t('ownerSettlement.advanced.termsHint')}</p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {TERM_FIELDS.map((field) => (
              <NumberField key={field} label={t(`ownerSettlement.advanced.${field}`)} value={row[field]} error={errors[field]}
                onChange={(value) => onChange({ [field]: value })} optional={field !== 'priority'} testId={`${testId}-${field}`} />
            ))}
          </div>
        </div>
      </FullWidth>
      <FullWidth>
        <CheckboxField label={t('ownerSettlement.advanced.routing')} hint={t('ownerSettlement.advanced.routingHint')}
          checked={row.applyDocumentRouting} onChange={(applyDocumentRouting) => onChange({ applyDocumentRouting })} testId={`${testId}-routing`} />
      </FullWidth>
      <CheckboxField label={t('ownerSettlement.fields.cedolareSecca')} checked={row.cedolareSecca} onChange={(cedolareSecca) => onChange({ cedolareSecca })} testId={`${testId}-cedolare`} />
      <CheckboxField
        label={t('ownerSettlement.fields.splitFeesInReceipt')}
        checked={row.splitFeesInReceipt}
        onChange={(splitFeesInReceipt) => onChange({ splitFeesInReceipt })}
        testId={`${testId}-split-fees`}
      />
      {TARGET_FIELDS.map((field) => (
        <ChoiceField
          key={field}
          label={t(`ownerSettlement.fields.${field}`)}
          value={row[field]}
          options={SETTLEMENT_DOCUMENT_TARGETS}
          labelOf={targetLabel}
          onChange={(value) => onChange({ [field]: value })}
          hint={field === 'commissionsIn' ? t('ownerSettlement.rules.commissionsInHint') : undefined}
          testId={`${testId}-${field}`}
        />
      ))}
      <Field label={t('ownerSettlement.fields.cleaningLedger')}>
        <Input value={t('ownerSettlement.rules.cleaningLedgerValue')} readOnly aria-readonly="true" className="bg-muted/40" data-testid={`${testId}-cleaning-ledger`} />
      </Field>
    </RowCard>
  );
}

export function RevenueItemRow({ row, index, past, errors, onChange, onRemove }: RowProps<RevenueItemDraft>) {
  const { t } = useTranslation();
  const testId = `settlement-item-${index}`;
  return (
    <RowCard title={row.name.trim() || t('ownerSettlement.revenueItems.rowTitle', { number: index + 1 })} past={past} onRemove={onRemove} testId={testId}>
      <Field label={t('ownerSettlement.fields.name')} error={errors.name}>
        <Input value={row.name} maxLength={NAME_MAX_LENGTH} autoComplete="off" onChange={(event) => onChange({ name: event.target.value })} data-testid={`${testId}-name`} />
      </Field>
      <NumberField label={t('ownerSettlement.fields.amount')} value={row.amount} onChange={(amount) => onChange({ amount })} error={errors.amount} testId={`${testId}-amount`} />
      <NumberField label={t('ownerSettlement.fields.vatPercent')} value={row.vatPercent} onChange={(vatPercent) => onChange({ vatPercent })} error={errors.vatPercent} testId={`${testId}-vat`} />
      <ChoiceField
        label={t('ownerSettlement.fields.frequency')}
        value={row.frequency}
        options={REVENUE_ITEM_FREQUENCIES}
        labelOf={(value) => t(`ownerSettlement.frequency.${value}`)}
        onChange={(frequency) => onChange({ frequency })}
        testId={`${testId}-frequency`}
      />
      <ChoiceField
        label={t('ownerSettlement.fields.guestBasis')}
        value={row.guestBasis}
        options={REVENUE_ITEM_GUEST_BASES}
        labelOf={(value) => t(`ownerSettlement.guestBasis.${value}`)}
        onChange={(guestBasis) => onChange({ guestBasis })}
        testId={`${testId}-guest-basis`}
      />
      <ChoiceField
        label={t('ownerSettlement.fields.includeIn')}
        value={row.includeIn}
        options={SETTLEMENT_PARTIES}
        labelOf={(value) => t(`ownerSettlement.party.${value}`)}
        onChange={(includeIn) => onChange({ includeIn })}
        testId={`${testId}-include-in`}
      />
      <ChoiceField
        label={t('ownerSettlement.fields.withholdingTreatment')}
        value={row.withholdingTreatment}
        options={SETTLEMENT_TAX_TREATMENTS}
        labelOf={(value) => t(`ownerSettlement.taxTreatment.${value}`)}
        onChange={(withholdingTreatment) => onChange({ withholdingTreatment })}
        testId={`${testId}-withholding`}
      />
      <CheckboxField
        label={t('ownerSettlement.fields.includeInManagerPercent')}
        checked={row.includeInManagerPercent}
        onChange={(includeInManagerPercent) => onChange({ includeInManagerPercent })}
        testId={`${testId}-in-percent`}
      />
      <FullWidth>
        <ChannelChecklist value={row.channels} onChange={(channels) => onChange({ channels })} error={errors.channels} testId={`${testId}-channels`} />
      </FullWidth>
      <DateReferenceField value={row.dateReference} onChange={(dateReference) => onChange({ dateReference })} testId={`${testId}-date-reference`} />
      <ValidityFields validFrom={row.validFrom} validTo={row.validTo} errors={errors} onChange={onChange} testId={testId} />
    </RowCard>
  );
}

interface PercentChargeRowProps extends RowProps<PercentChargeDraft> {
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

export function PercentChargeRow({ row, index, past, errors, onChange, onRemove, onMoveUp, onMoveDown }: PercentChargeRowProps) {
  const { t } = useTranslation();
  const testId = `settlement-charge-${index}`;
  return (
    <RowCard
      title={row.description.trim() || t('ownerSettlement.percentCharges.rowTitle', { number: index + 1 })}
      past={past}
      onRemove={onRemove}
      onMoveUp={onMoveUp}
      onMoveDown={onMoveDown}
      testId={testId}
    >
      <Field label={t('ownerSettlement.fields.description')} error={errors.description}>
        <Input value={row.description} maxLength={DESCRIPTION_MAX_LENGTH} autoComplete="off" onChange={(event) => onChange({ description: event.target.value })} data-testid={`${testId}-description`} />
      </Field>
      <NumberField label={t('ownerSettlement.fields.percent')} value={row.percent} onChange={(percent) => onChange({ percent })} error={errors.percent} testId={`${testId}-percent`} />
      <NumberField label={t('ownerSettlement.fields.vatPercent')} value={row.vatPercent} onChange={(vatPercent) => onChange({ vatPercent })} error={errors.vatPercent} testId={`${testId}-vat`} />
      <FullWidth>
        <fieldset className="min-w-0" data-testid={`${testId}-base`}>
          <legend className="mb-1 text-sm font-medium">{t('ownerSettlement.percentCharges.base')}</legend>
          <div className="flex flex-wrap gap-x-6">
            <CheckboxField label={t('ownerSettlement.fields.onStay')} checked={row.onStay} onChange={(onStay) => onChange({ onStay })} testId={`${testId}-on-stay`} />
            <CheckboxField label={t('ownerSettlement.fields.onCommissions')} checked={row.onCommissions} onChange={(onCommissions) => onChange({ onCommissions })} testId={`${testId}-on-commissions`} />
            <CheckboxField label={t('ownerSettlement.fields.onCleaning')} checked={row.onCleaning} onChange={(onCleaning) => onChange({ onCleaning })} testId={`${testId}-on-cleaning`} />
          </div>
          {errors.base ? (
            <p role="alert" className="mt-1 text-sm text-destructive" data-testid={`${testId}-base-error`}>
              {t(errors.base)}
            </p>
          ) : null}
        </fieldset>
      </FullWidth>
      <ChoiceField
        label={t('ownerSettlement.advanced.basis')}
        value={row.basis}
        options={CHARGE_BASES}
        labelOf={(value) => t(`ownerSettlement.advanced.${value}`)}
        hint={t('ownerSettlement.advanced.basisHint')}
        onChange={(basis) => onChange({ basis })}
        testId={`${testId}-basis`}
      />
      <CheckboxField
        label={t('ownerSettlement.fields.percentIncludesVat')}
        checked={row.percentIncludesVat}
        onChange={(percentIncludesVat) => onChange({ percentIncludesVat })}
        testId={`${testId}-includes-vat`}
      />
      <NumberField
        label={t('ownerSettlement.fields.amountPerBooking')}
        value={row.amountPerBooking}
        onChange={(amountPerBooking) => onChange({ amountPerBooking })}
        optional
        error={errors.amountPerBooking}
        testId={`${testId}-per-booking`}
      />
      <Field label={t('ownerSettlement.fields.account')} optional error={errors.account}>
        <Input value={row.account} maxLength={ACCOUNT_MAX_LENGTH} autoComplete="off" onChange={(event) => onChange({ account: event.target.value })} data-testid={`${testId}-account`} />
      </Field>
      <FullWidth>
        <ChannelChecklist value={row.channels} onChange={(channels) => onChange({ channels })} error={errors.channels} testId={`${testId}-channels`} />
      </FullWidth>
      <DateReferenceField value={row.dateReference} onChange={(dateReference) => onChange({ dateReference })} testId={`${testId}-date-reference`} />
      <ValidityFields validFrom={row.validFrom} validTo={row.validTo} errors={errors} onChange={onChange} testId={testId} />
    </RowCard>
  );
}

export function ChannelCommissionRow({ row, index, past, errors, onChange, onRemove }: RowProps<ChannelCommissionDraft>) {
  const { t } = useTranslation();
  const testId = `settlement-commission-${index}`;
  return (
    <RowCard title={t('ownerSettlement.channelCommissions.rowTitle', { channel: t(`ownerSettlement.channels.${row.channel}`) })} past={past} onRemove={onRemove} testId={testId}>
      <ChoiceField
        label={t('ownerSettlement.fields.channel')}
        value={row.channel}
        options={SETTLEMENT_CHANNELS}
        labelOf={(value) => t(`ownerSettlement.channels.${value}`)}
        onChange={(channel) => onChange({ channel })}
        error={errors.channel}
        testId={`${testId}-channel`}
      />
      <NumberField label={t('ownerSettlement.fields.percent')} value={row.percent} onChange={(percent) => onChange({ percent })} error={errors.percent} testId={`${testId}-percent`} />
      <div className="hidden lg:block" aria-hidden="true" />
      <ValidityFields validFrom={row.validFrom} validTo={row.validTo} errors={errors} onChange={onChange} testId={testId} />
    </RowCard>
  );
}

export function ReferenceOnlyNote() {
  const { t } = useTranslation();
  return (
    <Alert variant="info" data-testid="settlement-reference-note">
      {t('ownerSettlement.rules.referenceNote')}
    </Alert>
  );
}
