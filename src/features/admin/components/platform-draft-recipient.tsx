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
}

export function DraftRecipient({ draft, onChange, errors, requiresReconciliation }: Props) {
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

  return (
    <>
      {requiresReconciliation && (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border bg-card p-4 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={draft.reconciled}
            onChange={(event) => onChange({ ...draft, reconciled: event.target.checked })} />
          <span>
            <span className="block font-semibold">{t('admin.draft.checked')}</span>
            <span className="mt-1 block text-foreground/70">{t('admin.draft.checkedHint')}</span>
          </span>
        </label>
      )}
      {credit && <Alert>{t('admin.draft.creditRecipient')}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.name}
        {fields.vat}
        {fields.fiscalCode}
        {italian && !buyer.vat && !buyer.fiscalCode && <p className="text-sm text-foreground/70 sm:col-span-2">{t('admin.draft.identity')}</p>}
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
      {(italian || buyer.code || buyer.pec) && (
        <section className="space-y-3">
          <h3 className="font-semibold">{t('admin.draft.routing')}</h3>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            {fields.code}
            {fields.pec}
          </div>
          <p className="text-sm text-foreground/70">{t(italian ? 'admin.draft.routingHint' : 'admin.draft.foreignHint')}</p>
        </section>
      )}
    </>
  );
}
