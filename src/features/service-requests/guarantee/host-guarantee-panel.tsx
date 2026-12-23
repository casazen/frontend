import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import type { HostServicePayment, ServiceRentalContext } from '@/api/service-guarantee.api';
import { PlainSection } from '@/components/shared/calm';
import { MoneySplit } from '@/components/shared/money-split';
import { Button } from '@/components/ui/button';
import { Fact, Facts } from '@/features/bookings/components/booking-facts';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { heldMoneyParts } from '@/lib/service-money-split';
import { useServicePaymentTerms, type ServicePaymentTermTexts } from '@/queries/use-service-payment-terms';
import type { ServiceRequest } from '@/types/service-request';
import { HostProblemCard } from './host-problem-card';
import { StripeHistory } from './stripe-history';
import { useHostGuarantee } from './use-host-guarantee';

interface HostGuaranteePanelProps {
  context: ServiceRentalContext;
  request: ServiceRequest;
  canAct: boolean;
}

export function HostGuaranteePanel({ context, request, canAct }: HostGuaranteePanelProps) {
  const { t, i18n } = useTranslation();
  const terms = useServicePaymentTerms();
  const guarantee = useHostGuarantee(context, request, canAct);
  const { payment, problem, until, busy, recoveredCents: recovered, netRefundCents: netRefund } = guarantee;

  const invoice = request.serviceInvoiceNumber && !payment?.stripeHistory?.invoice
    ? <p className="text-sm">{t('supplier.requests.payment.saleInvoice')} · {request.serviceInvoiceNumber}</p> : null;
  if (!payment || (!payment.guaranteed && !problem && !payment.canReportProblem && !payment.stripeHistory)) return invoice;

  const money = (cents: number) => formatMoney(cents, i18n.language, payment.currency ?? problem?.currency ?? request.price?.currency);
  const servicePrice = payment.guaranteed ? payment.amountCents - payment.guaranteeCents : null;
  const parts = payment.heldByCasaZen ? heldMoneyParts({ ...payment, refundedCents: netRefund }, 'host', t) : null;

  return (
    <PlainSection
      title={t(payment.guaranteed ? 'serviceGuarantee.title' : 'serviceGuarantee.history.payment')}
      className="rounded-2xl border border-border bg-card p-4 sm:p-5"
      data-testid="host-guarantee-panel"
      data-payment={payment.status}
    >
      <div className="space-y-4">
        <Facts>
          {servicePrice != null && <Fact label={t('serviceGuarantee.servicePrice')}>{money(servicePrice)}</Fact>}
          <Fact label={t('serviceGuarantee.total')}>{money(payment.amountCents)}</Fact>
          {payment.guaranteed ? <Fact label={t('serviceGuarantee.guarantee')}>{money(payment.guaranteeCents)}</Fact> : null}
          {payment.refundedCents > 0 ? <Fact label={t('serviceGuarantee.netRefund')}>{money(netRefund)}</Fact> : null}
        </Facts>
        {parts ? <MoneySplit title={t('moneySplit.title', { amount: money(payment.amountCents) })} totalLabel={t('moneySplit.total')} parts={parts} money={money} /> : null}
        {invoice}
        {payment.stripeHistory && (
          <StripeHistory history={payment.stripeHistory} payment={payment} requestId={request.id} context={context} money={money} />
        )}
        <PaymentText payment={payment} until={until} terms={terms} />
        {problem ? (
          <HostProblemCard
            problem={problem}
            netRefundCents={recovered > 0 && problem.refundCents === payment.refundedCents ? netRefund : undefined}
            request={request}
            money={money}
            canAct={canAct}
            withEvidence={guarantee.withEvidence}
            withAi={guarantee.withAi}
            busy={busy}
            reviewBusy={guarantee.reviewBusy}
            redoBusy={guarantee.redoBusy}
            onWithdraw={guarantee.withdraw}
            onRequestReview={guarantee.requestReview}
            onAddPhoto={guarantee.addPhoto}
            onAnswerRedo={guarantee.answerRedo}
          />
        ) : null}
        {guarantee.canConfirmOk || guarantee.canReport ? (
          <div className="flex flex-wrap gap-2">
            {guarantee.canConfirmOk ? (
              <Button onClick={guarantee.openConfirm} disabled={busy} data-testid="host-guarantee-confirm-ok">
                <ShieldCheck aria-hidden="true" />
                {t('serviceGuarantee.confirmOk.open')}
              </Button>
            ) : null}
            {guarantee.canReport ? (
              <Button variant="outline" onClick={guarantee.openReport} disabled={busy} data-testid="host-guarantee-report">
                {t('serviceGuarantee.report.open')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {guarantee.dialogs}
    </PlainSection>
  );
}

function PaymentText({ payment, until, terms }: { payment: HostServicePayment; until: string | null; terms: ServicePaymentTermTexts }) {
  const { t } = useTranslation();
  const lines: string[] = [];
  if (payment.status === 'Requested' || payment.status === 'Processing') {
    if (payment.guaranteed) lines.push(t('serviceGuarantee.beforePayment', { window: terms.guarantee }));
  } else if (until && (payment.canConfirmOk || payment.canReportProblem)) {
    lines.push(t('serviceGuarantee.heldUntil', { when: until }));
    if (payment.guaranteed) lines.push(t('serviceGuarantee.refundRule'));
  } else if (payment.status === 'Released' || payment.status === 'Paid') {
    lines.push(t('serviceGuarantee.released'));
  }
  if (lines.length === 0) return null;
  return (
    <div className="space-y-1 text-sm text-muted-foreground" data-testid="host-guarantee-text">
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}
