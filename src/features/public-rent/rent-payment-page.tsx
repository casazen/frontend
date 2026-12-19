import { useState, type ReactNode } from 'react';
import { RentComposition } from '@/features/leases/components/rent-composition';
import { useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2, LockKeyhole } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { StripeIntentPayment } from '@/features/public-booking/components/stripe-intent-payment';
import {
  clientStatusFromRedirect,
  type ClientPaymentStatus,
} from '@/features/public-booking/checkout-outcome';
import { getHttpStatus, getProblemMessage } from '@/lib/api-errors';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useCreateRentPaymentSession, usePublicRentPayment } from '@/queries/use-rent';
import type { PublicRentPayment } from '@/types';

/**
 * The tenant pays a rent installment (LT-06), `/rent/pay/:installmentId?token=…` from the payment request email. The
 * payment goes to the landlord's Stripe connected account with the Stripe Payment Element; the page shows "paid" only
 * when the backend says so (Stripe webhook), never from the browser's own result. Also the Stripe `return_url` of
 * redirect methods.
 */
export function RentPaymentPage() {
  const { t } = useTranslation();
  const { installmentId = '' } = useParams<{ installmentId: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [clientStatus, setClientStatus] = useState<ClientPaymentStatus | null>(
    clientStatusFromRedirect(searchParams.get('redirect_status')),
  );
  const awaitingStripe = clientStatus === 'succeeded' || clientStatus === 'processing';
  const { data: payment, isLoading, isError, error, refetch, isFetching } = usePublicRentPayment(
    installmentId,
    token,
    awaitingStripe,
  );

  return (
    <div className="min-h-dvh bg-muted/40 px-0 py-6 sm:px-4 sm:py-10">
      <div className="mx-auto max-w-xl space-y-4">
        <p className="flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground" data-testid="rent-payment-brand">
          <LockKeyhole aria-hidden="true" className="size-4" />
          {t('rentPayment.brand')}
        </p>
        <main className="space-y-5 border-y bg-card p-4 shadow-sm sm:rounded-2xl sm:border sm:p-6" data-testid="rent-payment-page">
          <h1 className="text-2xl font-semibold tracking-tight">{t('rentPayment.title')}</h1>
          {!token ? (
            <InvalidLink />
          ) : isLoading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status" data-testid="rent-payment-loading">
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              {t('rentPayment.loading')}
            </p>
          ) : isError ? (
            getHttpStatus(error) === 404 ? (
              <InvalidLink />
            ) : (
              <Alert
                variant="danger"
                data-testid="rent-payment-error"
                action={
                  <Button variant="outline" size="sm" className="min-h-11" onClick={() => void refetch()} disabled={isFetching}>
                    {t('rentPayment.retry')}
                  </Button>
                }
              >
                {getProblemMessage(error, t) ?? t('rentPayment.loadError')}
              </Alert>
            )
          ) : payment ? (
            <PaymentContent
              payment={payment}
              token={token}
              clientStatus={clientStatus}
              onSubmitted={(status) => {
                setClientStatus(status);
                void refetch();
              }}
            />
          ) : null}
        </main>
      </div>
    </div>
  );
}

function InvalidLink() {
  const { t } = useTranslation();
  return (
    <Alert variant="danger" data-testid="rent-payment-invalid-link">
      {t('rentPayment.invalidLink')}
    </Alert>
  );
}

interface PaymentContentProps {
  payment: PublicRentPayment;
  token: string;
  clientStatus: ClientPaymentStatus | null;
  onSubmitted: (status: ClientPaymentStatus) => void;
}

function PaymentContent({ payment, token, clientStatus, onSubmitted }: PaymentContentProps) {
  const { t } = useTranslation();
  const session = useCreateRentPaymentSession(payment.installmentId, token);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const row = (label: string, value: ReactNode, strong = false) => (
    <div className="grid grid-cols-2 items-baseline gap-3 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={strong ? 'text-lg font-semibold tabular-nums' : 'min-w-0 break-words font-medium tabular-nums'}>{value}</dd>
    </div>
  );
  const summary = (
    <dl className="divide-y border-y text-sm" data-testid="rent-payment-summary">
      {row(t('rentPayment.property'), payment.propertyName)}
      {row(t('rentPayment.landlord'), payment.landlordName)}
      {row(t('rentPayment.period'), `${formatDate(payment.periodStart)} – ${formatDate(payment.periodEnd)}`)}
      {row(t('rentPayment.dueDate'), formatDate(payment.dueDate))}
      {row(t('tenantSepa.installment'), formatCurrency(payment.amount, payment.currency))}
      {row(t('tenantSepa.feeLabel'), formatCurrency(payment.transactionFee ?? 1, payment.currency))}
      {row(t('tenantSepa.total'), formatCurrency(payment.totalAmount ?? payment.amount + 1, payment.currency), true)}
    </dl>
  );

  if (payment.state === 'Paid') {
    return (
      <div className="space-y-4">
        {summary}
        <Alert variant="success" data-testid="rent-payment-paid">
          {t('rentPayment.paid')}
        </Alert>
      </div>
    );
  }

  if (payment.state === 'Processing' || (payment.state === 'Payable' && (clientStatus === 'succeeded' || clientStatus === 'processing'))) {
    return (
      <div className="space-y-4">
        {summary}
        <Alert variant="info" data-testid="rent-payment-processing">
          {t('rentPayment.processing')}
        </Alert>
      </div>
    );
  }

  if (payment.state === 'Unavailable') {
    return (
      <div className="space-y-4">
        {summary}
        <Alert variant="warning" data-testid="rent-payment-unavailable">
          {t('rentPayment.unavailable')}
        </Alert>
      </div>
    );
  }

  const failed = payment.lastPaymentFailed || clientStatus === 'failed';
  return (
    <div className="space-y-4">
      {summary}
      <section aria-labelledby="rent-payment-composition" className="space-y-2">
        <h2 id="rent-payment-composition" className="text-sm font-semibold">{t('rentPayment.composition')}</h2>
        <RentComposition row={payment} currency={payment.currency} />
      </section>
      {failed && (
        <Alert variant="danger" data-testid="rent-payment-failed">
          {t('rentPayment.failed')}
        </Alert>
      )}
      {paymentError && <Alert variant="danger">{paymentError}</Alert>}
      {session.data ? (
        <StripeIntentPayment
          mode="payment"
          publishableKey={session.data.publishableKey}
          stripeAccountId={session.data.stripeAccountId}
          clientSecret={session.data.clientSecret}
          returnUrl={window.location.href}
          onSubmitted={(status) => {
            setPaymentError(null);
            onSubmitted(status);
          }}
          onError={setPaymentError}
        />
      ) : (
        <div className="space-y-2">
          {session.isError && (
            <Alert variant="danger" data-testid="rent-payment-session-error">
              {getProblemMessage(session.error, t) ?? t('rentPayment.sessionError')}
            </Alert>
          )}
          <Button className="min-h-12 w-full text-base" onClick={() => session.mutate()} disabled={session.isPending} data-testid="rent-payment-start">
            {session.isPending && <Loader2 aria-hidden="true" className="mr-2 size-4 animate-spin" />}
            {t('rentPayment.payNow', { amount: formatCurrency(payment.totalAmount ?? payment.amount + 1, payment.currency) })}
          </Button>
          <p className="text-xs text-muted-foreground">{t('rentPayment.stripeNotice')}</p>
        </div>
      )}
    </div>
  );
}
