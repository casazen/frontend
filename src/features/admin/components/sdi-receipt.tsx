import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AdminBillingApi } from '@/api/admin-billing.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getProblemMessage } from '@/lib/api-errors';

/** SdI receipts are read on demand. A submission id alone is not proof of delivery. */
export function SdiReceipt({ invoiceId }: { invoiceId: string }) {
  const { t } = useTranslation();
  const receipt = useQuery({
    queryKey: ['admin', 'sdi-status', invoiceId],
    queryFn: ({ signal }) => AdminBillingApi.receipt(invoiceId, signal),
    enabled: false,
    retry: false,
    gcTime: 0,
  });
  const result = receipt.data;
  return (
    <div className="space-y-2">
      <Button variant="outline" loading={receipt.isFetching} onClick={() => void receipt.refetch()}>
        <RefreshCw className="size-4" aria-hidden="true" />
        {t('admin.billing.checkReceipt')}
      </Button>
      {!receipt.isFetching && (
        receipt.isError ? (
          <Alert variant="danger">{getProblemMessage(receipt.error, t) ?? t('admin.billing.receiptError')}</Alert>
        ) : result?.status === 'rejected' ? (
          <Alert variant="danger" title={t('admin.billing.rejected')}>
            {result.errorCode && <p>{t('admin.billing.rejectionCode', { code: result.errorCode })}</p>}
            {t('admin.billing.rejectedHint')}
          </Alert>
        ) : result?.status === 'delivered' ? (
          <Alert variant="success">{t('admin.billing.delivered')}</Alert>
        ) : result?.status === 'submitted' ? (
          <Alert>{t('admin.billing.awaitingReceipt')}</Alert>
        ) : result ? (
          <Alert variant="warning">{t('admin.billing.receiptError')}</Alert>
        ) : null
      )}
    </div>
  );
}
