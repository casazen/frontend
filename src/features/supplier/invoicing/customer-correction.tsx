import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { fiscalDelegationApi, type SupplierFiscalDocument } from '@/api/fiscal-delegation.api';
import { PrivateBillingFields } from '@/components/supplier-site/booking/private-billing-fields';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { getProblemMessage } from '@/lib/api-errors';
import { billingValid, EMPTY_BILLING, normalizeBilling } from '@/lib/supplier-site/private-billing';

/** Correct this rejected document only. Unmounting drops all personal data, including after a successful correction. */
export function CustomerCorrection({ doc, onClose }: { doc: SupplierFiscalDocument; onClose: () => void }) {
  const { t } = useTranslation();
  const [fullName, setName] = useState('');
  const [email, setEmail] = useState('');
  const [billing, setBilling] = useState(EMPTY_BILLING);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (!doc.requestId || !billingValid(billing) || !fullName.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await fiscalDelegationApi.correctCustomer(doc.requestId, {
        documentId: doc.id, fullName: fullName.trim(), email: email.trim(), billing: normalizeBilling(billing),
      });
      toast.success(t('eInvoice.customerSaved'));
      onClose();
    } catch (failure) {
      setError(getProblemMessage(failure, t) ?? t('eInvoice.saveError'));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} autoComplete="off">
      <fieldset disabled={busy} className="min-w-0 space-y-3 rounded-lg border p-4">
        <p>{t('eInvoice.customerHint')}</p>
        <Field label={t('eInvoice.customerName')}>
          <Input required pattern=".*\S.*" value={fullName} onChange={event => setName(event.target.value)} />
        </Field>
        <Field label={t('eInvoice.customerEmail')}>
          <Input required type="email" value={email} onChange={event => setEmail(event.target.value)} />
        </Field>
        <div className="[&_.vb-group]:space-y-3 [&_.vb-input]:min-h-10 [&_.vb-input]:w-full [&_.vb-input]:rounded-md [&_.vb-input]:border [&_.vb-input]:px-3 [&_.vb-row]:grid [&_.vb-row]:gap-3 sm:[&_.vb-row]:grid-cols-2 [&_.vb-error]:text-destructive">
          <PrivateBillingFields value={billing} onChange={setBilling} showErrors={tried} />
        </div>
        {error && <Alert variant="danger">{error}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={busy}>{t('eInvoice.save')}</Button>
          <Button type="button" variant="outline" onClick={onClose}>{t('shared.cancel')}</Button>
        </div>
      </fieldset>
    </form>
  );
}
