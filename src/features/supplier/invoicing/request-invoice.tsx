import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useFiscalDelegation } from '@/queries/use-fiscal-delegation';
import type { SupplierServiceRequest } from '@/types/service-request';
import { SupplierDocuments } from './supplier-documents';
import { useInvoiceAccess } from './use-invoice-access';

export function RequestInvoice({ request }: { request: Pick<SupplierServiceRequest, 'id' | 'payment'> }) {
  const { t } = useTranslation();
  const delegation = useFiscalDelegation(true);
  const granted = delegation.isSuccess && delegation.isFetchedAfterMount && delegation.data.addonActive && delegation.data.canSubmit;
  const { enabled, channel, profile } = useInvoiceAccess(granted, granted);
  const payment = request.payment;
  const emptyMessage = payment?.billingRequiresAttention
    ? t('supplier.requests.payment.invoiceReview')
    : payment?.serviceInvoiceNumber
      ? t('supplierInvoices.numberOnly', { number: payment.serviceInvoiceNumber })
      : payment?.billingRequiresAttention === false
        ? t('supplier.requests.payment.invoicePending')
        : t('supplierInvoices.noLinked');

  return (
    <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4" aria-label={t('eInvoice.tab')}>
      <SupplierDocuments requestId={request.id} emptyMessage={emptyMessage} canSubmit={enabled} />
      {(delegation.isError || (granted && (channel.isError || profile.isError))) && (
        <p role="alert" className="text-sm text-destructive">{t('eInvoice.loadError')}</p>
      )}
      <div className="flex flex-wrap gap-2 [&_a]:h-auto [&_a]:min-h-11 [&_a]:whitespace-normal">
        <Button asChild variant="outline"><Link to="/app/supplier/invoices">{t('supplierInvoices.open')}</Link></Button>
        <Button asChild variant="ghost"><Link to="/app/supplier/settings?tab=fatturazione">{t('supplierInvoices.settings')}</Link></Button>
      </div>
    </section>
  );
}
