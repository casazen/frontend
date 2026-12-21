import { useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { ErrorState } from '@/components/shared/error-state';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getHttpStatus } from '@/lib/api-errors';
import { usePayment } from '@/queries/use-payments';
import { RefundDialog } from './components/refund-dialog';
import { paymentPanelHref } from './lib/payment-panels';
import { PaymentDetailActions, PaymentDetailSections } from './payment-detail-view';
import { usePaymentDetailRights } from './lib/use-payment-detail-rights';
import type { Payment } from '@/types';

export function PaymentDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const { flags } = useFeatureFlags();
  if (flags.paymentDetailPanels && !params.has('view')) return <Navigate to={paymentPanelHref(id)} replace />;
  return <PaymentDetailFullPage id={id} />;
}

function PaymentDetailFullPage({ id }: { id: string }) {
  const { t } = useTranslation();
  const { data: payment, isLoading, isError, error, refetch } = usePayment(id);

  if (isLoading) return <LoadingScreen message={t('payment.detail.loading')} className="h-auto flex-1" />;
  if (isError && getHttpStatus(error) !== 404) return (
    <AppShell><ErrorState title={t('payment.list.loadError')} error={error} onRetry={() => void refetch()} /></AppShell>
  );
  if (!payment || getHttpStatus(error) === 404) return (
    <AppShell><div className="py-12 text-center">
      <h2 className="mb-2 text-2xl font-bold">{t('payment.detail.notFound')}</h2>
      <p className="text-muted-foreground">{t('payment.detail.notFoundDescription')}</p>
    </div></AppShell>
  );
  return <PaymentDetailLoaded payment={payment} />;
}

function PaymentDetailLoaded({ payment }: { payment: Payment }) {
  const { t } = useTranslation();
  const [refundOpen, setRefundOpen] = useState(false);
  const { canRefund } = usePaymentDetailRights(payment);
  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title={t('payment.detail.title') + payment.id.slice(0, 8)} crumbs="auto" action={<PaymentDetailActions payment={payment} onRefund={() => setRefundOpen(true)} />} />
        <PaymentDetailSections payment={payment} />
      </div>
      {(canRefund || refundOpen) && <RefundDialog payment={payment} open={refundOpen} onOpenChange={setRefundOpen} />}
    </AppShell>
  );
}
