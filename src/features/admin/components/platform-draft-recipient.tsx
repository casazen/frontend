import { useTranslation } from 'react-i18next';
import type { PlatformDraft, PlatformRecipient } from '@/api/platform-issuance.api';
import { Alert } from '@/components/ui/alert';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface Props {
  draft: PlatformDraft;
  onChange: (draft: PlatformDraft) => void;
  errors: string[];
  requiresReconciliation: boolean;
  /** All the fields in two columns, one after the other, as the staff board has them. */
  flat?: boolean;
}

export function DraftRecipient({ draft, onChange, errors, requiresReconciliation, flat = false }: Props) {
  const { t } = useTranslation();
  const buyer = draft.recipient;
  const italian = buyer.country === 'IT';
  const credit = !!draft.creditForId;

  function field(key: keyof PlatformRecipient, maxLength: number, error?: string, wide = false) {
    return (
      <Field label={t('admin.draft.recipient.' + key)}
        error={error && errors.includes(error) ? t('admin.draft.errors.' + error) : undefined}
        className={cn(wide && 'sm:col-span-2')}>
        <Input autoComplete="off" maxLength={maxLength} value={buyer[key]} readOnly={credit && key !== 'code' && key !== 'pec'}
          type={key === 'pec' ? 'email' : 'text'}
          onChange={(event) => {
            const raw = event.target.value;
            const value = ['country', 'province', 'fiscalCode', 'vat', 'code'].includes(key) ? raw.toUpperCase() : raw;
            onChange({ ...draft, recipient: { ...buyer, [key]: value } });
          }} />
      </Field>
    );
  }

  const fields = {
    name: field('name', 80, 'buyer_incomplete', true),
    vat: field('vat', 30, 'buyer_vat'),
    fiscalCode: field('fiscalCode', 16, 'buyer_fiscal_code'),
    street: field('street', 60, 'buyer_address'),
    civic: field('civic', 8),
    postal: field('postal', italian ? 5 : 12),
    city: field('city', 60),
    province: field('province', 2),
    country: field('country', 2),
    code: field('code', 7, 'recipient_code'),
    pec: field('pec', 254, 'recipient_pec'),
  };

  const reconciliation = requiresReconciliation && (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-(--ink-700)" checked={draft.reconciled}
        onChange={(event) => onChange({ ...draft, reconciled: event.target.checked })} />
      <span>
        {t('admin.draft.checked')}
        <span className="mt-1 block text-[13px] text-muted-foreground">{t('admin.draft.checkedHint')}</span>
      </span>
    </label>
  );
  const identity = italian && !buyer.vat && !buyer.fiscalCode && <p className="text-sm text-foreground/70 sm:col-span-2">{t('admin.draft.identity')}</p>;
  const routing = (italian || buyer.code || buyer.pec) && t(italian ? 'admin.draft.routingHint' : 'admin.draft.foreignHint');

  if (flat) {
    return (
      <>
        {credit && <Alert>{t('admin.draft.creditRecipient')}</Alert>}
        <div className="grid gap-x-3.5 gap-y-3 sm:grid-cols-2">
          {field('name', 80, 'buyer_incomplete')}
          {fields.vat}
          {fields.fiscalCode}
          {fields.country}
          {identity}
          {fields.street}
          {fields.civic}
          {fields.postal}
          {fields.city}
          {fields.province}
          {routing && fields.code}
          {routing && fields.pec}
          {routing && <p className="text-sm text-foreground/70 sm:col-span-2">{routing}</p>}
        </div>
        {reconciliation}
      </>
    );
  }

  return (
    <>
      {reconciliation}
      {credit && <Alert>{t('admin.draft.creditRecipient')}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.name}
        {fields.vat}
        {fields.fiscalCode}
        {identity}
      </div>
      <section className="space-y-3">
        <h3 className="font-semibold">{t('admin.draft.address')}</h3>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          {fields.street}
          <div className="grid grid-cols-2 gap-3 sm:contents">
            {fields.civic}
            {fields.postal}
          </div>
          {fields.city}
          <div className="grid grid-cols-2 gap-3 sm:contents">
            {fields.province}
            {fields.country}
          </div>
        </div>
      </section>
      {routing && (
        <section className="space-y-3">
          <h3 className="font-semibold">{t('admin.draft.routing')}</h3>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            {fields.code}
            {fields.pec}
          </div>
          <p className="text-sm text-foreground/70">{routing}</p>
        </section>
      )}
    </>
  );
}
