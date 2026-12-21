import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { todayInRome } from '@/lib/stay-dates';
import { useApproveCharge, useCancelCharge, useCreateCharge, usePropertyCharges } from '@/queries/use-owner-accounting';
import { OWNER_CHARGE_KINDS, OWNER_CHARGE_RECURRENCES, type OwnerCharge, type OwnerChargeCommand, type OwnerChargeKind, type OwnerChargeRecurrence } from '@/types';
import { FormDialog } from '@/features/owner-accounting/components/form-dialog';
import { OwnerAccountingError } from '@/features/owner-accounting/components/owner-accounting-error';
import { failureText, messageOf } from '@/features/owner-accounting/owner-accounting-model';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { parseAmount } from '../settlement-model';

const CHARGE_DESCRIPTION_MAX_LENGTH = 300;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Za-z]{3}$/;
const CHARGE_VAT = /^\d{1,3}([.,]\d{1,2})?$/;

function parseChargeVat(text: string): number | null {
  const trimmed = text.trim();
  if (!CHARGE_VAT.test(trimmed)) return null;
  const value = Number(trimmed.replace(',', '.'));
  return value <= 100 ? value : null;
}

export function FixedRevenueSection({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const charges = usePropertyCharges(propertyId);
  const [creating, setCreating] = useState(false);

  return (
    <section aria-labelledby="fixed-revenue-title" className="min-w-0 space-y-3" data-testid="settlement-fixed-revenue">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-[1_1_16rem] space-y-1">
          <h2 id="fixed-revenue-title" className="break-words text-lg font-semibold">
            {t('ownerSettlement.fixedRevenue.title')}
          </h2>
          <p className="break-words text-sm text-foreground/70">{t('ownerSettlement.fixedRevenue.description')}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setCreating(true)} data-testid="fixed-revenue-new">
          <Plus aria-hidden="true" className="size-4" />
          {t('ownerSettlement.fixedRevenue.new')}
        </Button>
      </div>
      {charges.isPending ? (
        <p role="status" className="text-sm text-foreground/70">
          {t('ownerSettlement.fixedRevenue.loading')}
        </p>
      ) : charges.isError ? (
        <OwnerAccountingError error={charges.error} title={t('ownerSettlement.fixedRevenue.loadError')} onRetry={() => void charges.refetch()} />
      ) : charges.data.length === 0 ? (
        <p className="text-sm text-foreground/60">{t('ownerSettlement.fixedRevenue.empty')}</p>
      ) : (
        <ul role="list" className="divide-y divide-border rounded-xl border border-border bg-card">
          {charges.data.map((charge) => (
            <ChargeRow key={charge.id} charge={charge} />
          ))}
        </ul>
      )}
      {creating ? <ChargeDialog propertyId={propertyId} onClose={() => setCreating(false)} /> : null}
    </section>
  );
}

function ChargeRow({ charge }: { charge: OwnerCharge }) {
  const { t } = useTranslation();
  const { money, date, percent } = useOwnerFormat();
  const approve = useApproveCharge();
  const cancel = useCancelCharge();
  const run = async (action: 'approve' | 'cancel') => {
    try {
      await (action === 'approve' ? approve : cancel).mutateAsync(charge.id);
      toast.success(action === 'approve' ? t('ownerSettlement.fixedRevenue.approved') : t('ownerSettlement.fixedRevenue.cancelled'));
    } catch (error) {
      toast.error(messageOf(error, t));
    }
  };
  const period = charge.recurrence === 'Monthly'
    ? charge.effectiveTo
      ? t('ownerSettlement.fixedRevenue.monthlyBetween', { from: date(charge.effectiveFrom), to: date(charge.effectiveTo) })
      : t('ownerSettlement.fixedRevenue.monthlyFrom', { from: date(charge.effectiveFrom) })
    : t('ownerSettlement.fixedRevenue.oneTimeOn', { date: date(charge.effectiveFrom) });
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 text-sm" data-testid="fixed-revenue-row">
      <div className="min-w-0 flex-[1_1_14rem] space-y-0.5">
        <p className="break-words font-medium">{charge.description}</p>
        <p className="break-words text-foreground/70">
          {t(`ownerSettlement.fixedRevenue.kind.${charge.kind}`)} · {period}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 tabular-nums">
        <span>{money(charge.amount, charge.currency)}</span>
        {typeof charge.vatPercent === 'number' ? <span className="text-foreground/70">{t('ownerSettlement.fixedRevenue.vat', { percent: percent(charge.vatPercent) })}</span> : null}
        <Badge variant={charge.status === 'Approved' ? 'success' : charge.status === 'Pending' ? 'warning' : 'outline'}>{t(`ownerSettlement.fixedRevenue.status.${charge.status}`)}</Badge>
        {charge.status === 'Pending' ? (
          <Button type="button" size="sm" variant="outline" loading={approve.isPending} onClick={() => void run('approve')} data-testid="fixed-revenue-approve">
            {t('ownerSettlement.fixedRevenue.approve')}
          </Button>
        ) : null}
        {charge.status !== 'Cancelled' ? (
          <Button type="button" size="sm" variant="ghost" loading={cancel.isPending} onClick={() => void run('cancel')} data-testid="fixed-revenue-cancel">
            {t('ownerSettlement.fixedRevenue.cancel')}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

interface ChargeForm {
  kind: OwnerChargeKind;
  recurrence: OwnerChargeRecurrence;
  description: string;
  amount: string;
  currency: string;
  effectiveFrom: string;
  effectiveTo: string;
  vatPercent: string;
}

export function ChargeDialog({ propertyId, onClose }: { propertyId: string; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const create = useCreateCharge();
  const [form, setForm] = useState<ChargeForm>(() => ({
    kind: 'Charge',
    recurrence: 'Monthly',
    description: '',
    amount: '',
    currency: 'EUR',
    effectiveFrom: todayInRome(),
    effectiveTo: '',
    vatPercent: '',
  }));
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<ChargeForm>) => setForm((current) => ({ ...current, ...patch }));

  const vatOffered = isFeatureEnabled(flags, 'ownerSettlementRules') && form.kind === 'Charge';
  const amount = parseAmount(form.amount);
  const vat = form.vatPercent.trim() === '' ? null : parseChargeVat(form.vatPercent);
  const vatInvalid = vatOffered && form.vatPercent.trim() !== '' && vat === null;
  const monthly = form.recurrence === 'Monthly';
  const toInvalid = monthly && form.effectiveTo !== '' && (!DAY.test(form.effectiveTo) || form.effectiveTo < form.effectiveFrom);
  const valid =
    form.description.trim() !== '' && amount !== null && amount > 0 && CURRENCY.test(form.currency.trim()) && DAY.test(form.effectiveFrom) && !toInvalid && !vatInvalid;

  const onSubmit = async () => {
    if (!valid || amount === null) return;
    setError(null);
    const command: OwnerChargeCommand = {
      propertyId,
      kind: form.kind,
      recurrence: form.recurrence,
      description: form.description.trim(),
      amount,
      currency: form.currency.trim().toUpperCase(),
      effectiveFrom: form.effectiveFrom,
      effectiveTo: monthly && form.effectiveTo !== '' ? form.effectiveTo : null,
      ...(vatOffered && vat !== null ? { vatPercent: vat } : {}),
    };
    try {
      await create.mutateAsync(command);
      toast.success(t('ownerSettlement.fixedRevenue.created'));
      onClose();
    } catch (failure) {
      setError(failureText(failure, t, i18n.exists));
    }
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t('ownerSettlement.fixedRevenue.dialogTitle')}
      description={t('ownerSettlement.fixedRevenue.dialogDescription')}
      submitLabel={t('ownerSettlement.fixedRevenue.submit')}
      pending={create.isPending}
      submitDisabled={!valid}
      error={error}
      onSubmit={onSubmit}
      testId="charge-dialog"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('ownerSettlement.fixedRevenue.fields.kind')}>
          <Select value={form.kind} onChange={(event) => set({ kind: event.target.value as OwnerChargeKind })} data-testid="charge-kind">
            {OWNER_CHARGE_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {t(`ownerSettlement.fixedRevenue.kind.${kind}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('ownerSettlement.fixedRevenue.fields.recurrence')}>
          <Select value={form.recurrence} onChange={(event) => set({ recurrence: event.target.value as OwnerChargeRecurrence })} data-testid="charge-recurrence">
            {OWNER_CHARGE_RECURRENCES.map((recurrence) => (
              <option key={recurrence} value={recurrence}>
                {t(`ownerSettlement.fixedRevenue.recurrence.${recurrence}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={t('ownerSettlement.fixedRevenue.fields.description')}>
        <Input value={form.description} maxLength={CHARGE_DESCRIPTION_MAX_LENGTH} autoComplete="off" onChange={(event) => set({ description: event.target.value })} data-testid="charge-description" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('ownerSettlement.fixedRevenue.fields.amount')} error={form.amount.trim() === '' || (amount !== null && amount > 0) ? undefined : 'ownerSettlement.errors.amount'}>
          <Input inputMode="decimal" value={form.amount} autoComplete="off" onChange={(event) => set({ amount: event.target.value })} data-testid="charge-amount" />
        </Field>
        <Field label={t('ownerSettlement.fixedRevenue.fields.currency')}>
          <Input value={form.currency} maxLength={3} autoCapitalize="characters" autoComplete="off" onChange={(event) => set({ currency: event.target.value })} data-testid="charge-currency" />
        </Field>
      </div>
      {vatOffered ? (
        <Field
          label={t('ownerSettlement.fixedRevenue.fields.vatPercent')}
          optional
          hint={t('ownerSettlement.fixedRevenue.vatHint')}
          error={vatInvalid ? 'ownerSettlement.errors.chargeVat' : undefined}
        >
          <Input inputMode="decimal" value={form.vatPercent} autoComplete="off" onChange={(event) => set({ vatPercent: event.target.value })} data-testid="charge-vat" />
        </Field>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t(monthly ? 'ownerSettlement.fixedRevenue.fields.from' : 'ownerSettlement.fixedRevenue.fields.on')}>
          <Input type="date" value={form.effectiveFrom} onChange={(event) => set({ effectiveFrom: event.target.value })} data-testid="charge-from" />
        </Field>
        {monthly ? (
          <Field label={t('ownerSettlement.fixedRevenue.fields.to')} optional error={toInvalid ? 'ownerSettlement.errors.validTo' : undefined}>
            <Input type="date" value={form.effectiveTo} onChange={(event) => set({ effectiveTo: event.target.value })} data-testid="charge-to" />
          </Field>
        ) : null}
      </div>
    </FormDialog>
  );
}
