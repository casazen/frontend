import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarDays, ChevronDown, Clock, FileText, Undo2 } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { documentLinkOf } from './lib/payment-ledger';
import { usePayment } from '@/queries/use-payments';
import { formatCurrency } from '@/lib/utils';
import { PAYMENT_STATUS_VARIANTS } from './schemas/payment.schema';
import { getPaymentStatusLabel, getPaymentMethodLabel } from '@/lib/i18n-labels';
import { useWorkspace } from '@/hooks/use-workspace';
import { RefundDialog } from './components/refund-dialog';
import { PaymentRefundsCard } from './components/payment-refunds-card';
import { BrandLogo } from '@/components/shared/brand-logo';
import { ErrorState } from '@/components/shared/error-state';
import { getHttpStatus } from '@/lib/api-errors';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PaymentMethodName } from './components/payment-method-name';
import { PaymentRecovery } from './components/payment-recovery';

export function PaymentDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const { data: payment, isLoading, isError, error, refetch } = usePayment(id);
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const [refundOpen, setRefundOpen] = useState(false);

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

  const open = payment.status === 'Pending' || payment.status === 'Failed';
  const collected = ['Completed', 'PartiallyRefunded', 'Refunded'].includes(payment.status);
  const documentsPath = payment.bookingId ? documentLinkOf(hasPermission, flags) : null;
  const canWrite = hasPermission('short-rent', 'payment.write');
  const canRefund = canWrite && payment.stripePaymentIntentId && ['Completed', 'PartiallyRefunded'].includes(payment.status);
  const money = (amount: number) => formatCurrency(amount, payment.currency || 'EUR', i18n.language);
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  const title = t('payment.detail.title') + payment.id.slice(0, 8);
  const history = [
    { label: t('payment.recovery.created'), at: payment.createdAt },
    ...(payment.lastReminderQueuedAt ? [{ label: t('payment.recovery.lastReminder'), at: payment.lastReminderQueuedAt }] : []),
  ];
  if (!history.some(event => Math.abs(Date.parse(event.at) - Date.parse(payment.updatedAt)) < 1000))
    history.push({ label: t('payment.detail.lastUpdated'), at: payment.updatedAt });
  history.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title={title} crumbs="auto" action={
          <div className="flex flex-wrap gap-2">
            {canRefund && <Button variant="outline" onClick={() => setRefundOpen(true)}>
              <Undo2 aria-hidden="true" className="size-4" />{t('payment.refund.action')}
            </Button>}
            {documentsPath && <Button asChild variant="outline" className="min-h-11">
              <Link to={documentsPath + '?bookingId=' + encodeURIComponent(payment.bookingId)} data-testid="payment-booking-documents">
                <FileText aria-hidden="true" className="size-4" />{t('nav.fiscalDocuments')}
              </Link>
            </Button>}
            {payment.bookingId && hasPermission('short-rent', 'booking.read') && <Button asChild variant="outline" className="min-h-11">
              <Link to={`/app/short-rent/bookings/${payment.bookingId}`}>
                <CalendarDays aria-hidden="true" className="size-4" />{t('payment.recovery.viewBooking')}
              </Link>
            </Button>}
          </div>
        } />
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4">
            <Card className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  {t(open ? 'payment.recovery.toCollect' : 'payment.detail.amount')}
                </h2>
                <Badge variant={PAYMENT_STATUS_VARIANTS[payment.status]} className="gap-2">
                  <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                  {getPaymentStatusLabel(payment.status, t)}
                </Badge>
              </div>
              <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">
                {money(payment.amount)}
              </p>
              {payment.refundedAmount != null && payment.refundedAmount > 0 && (
                <dl className="mt-3 divide-y border-t text-sm tabular-nums" data-testid="payment-refund-balance">
                  <div className="flex flex-wrap justify-between gap-2 py-2"><dt>{t('payment.detail.refundedAmount')}</dt><dd>{money(payment.refundedAmount)}</dd></div>
                  <div className="flex flex-wrap justify-between gap-2 pt-2 font-semibold"><dt>{t('payment.detail.net')}</dt><dd>{money(payment.amount - payment.refundedAmount)}</dd></div>
                </dl>
              )}
              {open && canWrite && flags.paymentRecovery && payment.bookingId && <PaymentRecovery key={payment.id} payment={payment} />}
              {payment.withholdingTaxApplied && <p data-testid="fiscal-payment-withholding" className="mt-4 text-sm">
                {t('fiscal.reports.totals', { gross: payment.amount, net: payment.netAmountAfterWithholding ?? payment.amount })}
                {payment.otaWithholdingTax != null && ` · ${money(payment.otaWithholdingTax)}`}
              </p>}
            </Card>
            {collected && payment.stripePaymentIntentId && <PaymentRefundsCard paymentId={payment.id} currency={payment.currency} />}
            {(payment.stripePaymentIntentId || payment.stripeChargeId) && <details className="group border-y">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 font-medium focus-visible:outline-ring">
                <span className="flex flex-wrap items-center gap-2"><BrandLogo brand="Stripe" variant="chip" />{t('payment.recovery.stripe')}</span><ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
              </summary>
              <dl className="space-y-3 border-t px-5 py-4 text-sm sm:px-6">
                {payment.stripePaymentIntentId && <div><dt className="text-muted-foreground">{t('payment.detail.paymentIntentId')}</dt><dd className="break-all font-mono">{payment.stripePaymentIntentId}</dd></div>}
                {payment.stripeChargeId && <div><dt className="text-muted-foreground">{t('payment.detail.chargeId')}</dt><dd className="break-all font-mono">{payment.stripeChargeId}</dd></div>}
              </dl>
            </details>}
          </div>
          <div className="min-w-0 space-y-4">
            <Card className="p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays aria-hidden="true" className="size-5" />{t('payment.recovery.booking')}</h2>
              <dl className="mt-4 divide-y text-sm">
                <div className="pb-3"><dt className="text-muted-foreground">{t('payment.detail.bookingId')}</dt>
                  <dd className="mt-1 break-all">{payment.bookingId}</dd></div>
                <div className="py-3"><dt className="text-muted-foreground">{t('payment.detail.paymentMethod')}</dt>
                  <dd className="mt-1" data-testid="payment-detail-method"><PaymentMethodName method={payment.method} name={getPaymentMethodLabel(payment.method, t)} /></dd></div>
                {payment.description && <div className="pt-3"><dt className="text-muted-foreground">{t('payment.detail.description')}</dt>
                  <dd className="mt-1 break-words">{payment.description === 'Payment link of a host booking' ? t('payment.recovery.linkDescription')
                    : payment.description === 'Direct checkout - payment on site' ? t('payment.recovery.onSiteDescription') : payment.description}</dd></div>}
              </dl>
            </Card>
            <Card className="p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><Clock aria-hidden="true" className="size-5" />{t('payment.detail.timeline')}</h2>
              <ol className="mt-4 space-y-3 border-l pl-4 text-sm">
                {history.map(event => <li key={event.label} className="relative">
                  <span aria-hidden="true" className="absolute -left-[1.22rem] top-1.5 size-1.5 rounded-full bg-primary" />
                  <p className="font-medium">{event.label}</p>
                  <time className="text-muted-foreground" dateTime={event.at}>{date.format(new Date(event.at))}</time>
                </li>)}
              </ol>
            </Card>
          </div>
        </div>
      </div>
      {(canRefund || refundOpen) && <RefundDialog payment={payment} open={refundOpen} onOpenChange={setRefundOpen} />}
    </AppShell>
  );
}
