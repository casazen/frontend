import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { FOCUS_COLUMN } from '@/components/layout/page-columns';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { RecordPaymentBody } from './components/record-payment-body';
import { PAYMENTS_PATH } from './lib/payment-list';
import { recordPaymentPanelHref } from './lib/payment-panels';

/**
 * "Registra un incasso": the host notes a payment received outside CasaZen, in cash or by bank transfer. It is recorded as collected, on
 * the day the host says, and never goes past what is left to collect. With `paymentDetailPanels` this address opens the same form in the
 * panel over Incassi, so the links that point here keep working.
 */
export function PaymentCreatePage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const { flags } = useFeatureFlags();
  const wanted = searchParams.get('bookingId');

  if (flags.paymentDetailPanels) return <Navigate to={recordPaymentPanelHref(wanted)} replace />;

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader title={t('payment.create.title')} description={t('payment.create.description')} crumbs="auto" />
        <section className={FOCUS_COLUMN} aria-label={t('payment.create.paymentDetails')}>
          <p className="mb-4 text-sm text-muted-foreground">{t('payment.create.paymentDetailsDescription')}</p>
          <RecordPaymentBody wantedBookingId={wanted} onRecorded={() => navigate(`${PAYMENTS_PATH}?chip=collected`)} onCancel={() => navigate(PAYMENTS_PATH)} />
        </section>
      </div>
    </AppShell>
  );
}
