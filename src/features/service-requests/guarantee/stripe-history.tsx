import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText } from 'lucide-react';
import { fetchServiceDocumentUrl, type HostServiceDocument, type HostServicePayment, type HostStripeHistory, type ServiceRentalContext } from '@/api/service-guarantee.api';
import { DeskMovements, type DeskMovement } from '@/components/shared/desk/desk';
import { Button } from '@/components/ui/button';
import { deskMoment } from '@/lib/desk-when';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { refundState } from './refund-state';

type Props = {
  history: HostStripeHistory;
  payment: HostServicePayment;
  requestId: string;
  context: ServiceRentalContext;
  money: (amount: number) => string;
};

const key = 'serviceGuarantee.history';

function StripeDocument({ doc, label, requestId, context, receipt = false }: Pick<Props, 'context' | 'requestId'> & { doc: HostServiceDocument; label: string; receipt?: boolean }) {
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function openPdf() {
    setLoading(true);
    setFailed(false);
    try {
      const url = await fetchServiceDocumentUrl(context, requestId, doc.reference);
      window.location.assign(url);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Button type="button" variant="link" size="sm" className="h-auto min-h-8 max-w-full justify-start whitespace-normal px-0 py-1 text-start text-[13px] text-primary-text" loading={loading} onClick={openPdf}>
        <FileText aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="min-w-0 break-words">
          {receipt ? label : [label, doc.number, 'PDF', doc.issuedAt ? formatRomeDateTime(doc.issuedAt, i18n.language, { dateStyle: 'medium' }) : null].filter(Boolean).join(' · ')}
        </span>
      </Button>
      {failed ? (
        <p role="alert" className="text-[13px] text-destructive">
          {t(receipt ? `${key}.receiptError` : `${key}.unavailable`)}
        </p>
      ) : null}
    </div>
  );
}

/** Every movement of the money of a request, each with its time, its state and the ids Stripe knows it by; the documents hang from the movement they are about. */
export function StripeHistory({ history, payment, requestId, context, money }: Props) {
  const { t, i18n } = useTranslation();
  const when = (value: string) => deskMoment(value, i18n.language);
  const correction = history.guaranteeCorrection;
  const paid = (state: string) => t(`desk.movement.${state}`);

  const movements: DeskMovement[] = [
    ...(history.authorizedAt
      ? [{ key: 'authorized', title: t(`${key}.authorized`), at: when(history.authorizedAt), amount: money(payment.amountCents), state: paid('authorized'), tone: 'info' as const, ids: [history.paymentIntentId] }]
      : []),
    ...(history.paidAt
      ? [
          {
            key: 'charge',
            title: t(payment.heldByCasaZen ? `${key}.charge` : `${key}.direct`),
            at: when(history.paidAt),
            amount: money(payment.amountCents),
            state: paid('done'),
            tone: 'success' as const,
            ids: [history.paymentIntentId, history.chargeId],
            extra:
              history.chargeId || history.invoice ? (
                <div className="flex flex-wrap gap-x-4">
                  {history.chargeId ? <StripeDocument doc={{ reference: history.chargeId }} label={t(`${key}.receipt`)} requestId={requestId} context={context} receipt /> : null}
                  {history.invoice ? <StripeDocument doc={history.invoice} label={t('supplier.requests.payment.saleInvoice')} requestId={requestId} context={context} /> : null}
                </div>
              ) : undefined,
          },
        ]
      : []),
    ...history.refunds.map((refund, index) => {
      const { state, tone } = refundState(refund.status);
      return {
        key: refund.refundId ?? `refund-${index}`,
        title: t(`${key}.refund`),
        at: when(refund.at),
        amount: money(refund.amountCents),
        state: paid(state),
        tone,
        ids: [refund.refundId],
        extra: refund.creditNote ? (
          <StripeDocument doc={refund.creditNote} label={t(`${key}.credit`)} requestId={requestId} context={context} />
        ) : state === 'done' && history.invoice ? (
          <p className="text-xs text-muted-foreground">{t(`${key}.noCredit`)}</p>
        ) : undefined,
      };
    }),
    ...(history.transfer
      ? [{ key: 'transfer', title: t(`${key}.transfer`), at: when(history.transfer.at), amount: money(history.transfer.amountCents), state: paid('done'), tone: 'success' as const, ids: [history.transfer.transferId] }]
      : []),
    ...(correction
      ? [
          {
            key: 'guarantee',
            title: t(`${key}.${correction.status === 'paid' ? 'recovered' : correction.status === 'open' ? 'outstanding' : 'verify'}`),
            at: correction.paidAt ? when(correction.paidAt) : null,
            amount: money(correction.amountCents),
            state: paid(correction.status === 'paid' ? 'done' : 'action'),
            tone: correction.status === 'paid' ? ('success' as const) : ('warning' as const),
            ids: [correction.paymentIntentId, correction.chargeId],
            extra: <StripeDocument doc={correction.invoice} label={t(`${key}.guaranteeInvoice`)} requestId={requestId} context={context} />,
          },
        ]
      : []),
  ];

  return <DeskMovements title={t('desk.movements')} movements={movements} testId="stripe-history" />;
}
