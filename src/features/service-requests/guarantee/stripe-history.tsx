import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownLeft, ArrowUpRight, FileText } from 'lucide-react';
import { fetchServiceDocumentUrl, type HostServiceDocument, type HostServicePayment, type HostStripeHistory, type ServiceRentalContext } from '@/api/service-guarantee.api';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';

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
    <div className="mt-2">
      <Button type="button" variant="outline" size="sm" className="h-auto max-w-full whitespace-normal py-2 text-left" loading={loading} onClick={openPdf}>
        <FileText aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 break-words">{label}{!receipt && <> {doc.number} · PDF</>}</span>
      </Button>
      {!receipt && <p className="mt-1 break-all text-xs text-muted-foreground">
        {doc.issuedAt && <>{formatRomeDateTime(doc.issuedAt, i18n.language, { dateStyle: 'medium' })} · </>}
        <code>{doc.reference}</code>
      </p>}
      {failed && <p role="alert" className="mt-1 text-sm text-destructive">{t(receipt ? `${key}.receiptError` : `${key}.unavailable`)}</p>}
    </div>
  );
}

export function StripeHistory({ history, payment, requestId, context, money }: Props) {
  const { t, i18n } = useTranslation();
  const when = (value: string) => formatRomeDateTime(value, i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  const correction = history.guaranteeCorrection;
  const recovered = correction?.status === 'paid' ? correction.amountCents : 0;
  const balance = payment.amountCents - payment.refundedCents + recovered;
  const onlyGuarantee = payment.guaranteed && payment.refundedCents > 0 && balance > 0 && balance === payment.guaranteeCents;

  return (
    <section className="overflow-hidden rounded-xl border border-border text-sm" data-testid="stripe-history">
      <h3 className="bg-muted/40 px-4 py-3 font-semibold">{t(`${key}.title`)}</h3>
      <ol className="divide-y divide-border">
        <li className="flex gap-3 p-4">
          <ArrowUpRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap justify-between gap-1 font-semibold">
              <span>{t(payment.heldByCasaZen ? `${key}.charge` : `${key}.direct`)}</span>
              <span className="whitespace-nowrap tabular-nums">−{money(payment.amountCents)}</span>
            </div>
            <p className="text-muted-foreground">{when(history.paidAt)}</p>
            {history.chargeId && <p className="mt-1 break-all text-xs">{t(`${key}.chargeId`)} · <code>{history.chargeId}</code></p>}
            {history.paymentIntentId && <p className="break-all text-xs">Payment Intent · <code>{history.paymentIntentId}</code></p>}
            <div className="flex flex-wrap gap-x-3">
              {history.chargeId && <StripeDocument doc={{ reference: history.chargeId }} label={t(`${key}.receipt`)} requestId={requestId} context={context} receipt />}
              {history.invoice && <StripeDocument doc={history.invoice} label={t('supplier.requests.payment.saleInvoice')} requestId={requestId} context={context} />}
            </div>
          </div>
        </li>
        {history.refunds.map((refund, index) => {
          const done = refund.status === 'Succeeded';
          const state = done ? (payment.heldByCasaZen ? 'succeeded' : 'directRefund') : refund.status === 'Failed' ? 'failed' : refund.status === 'Canceled' ? 'canceled' : refund.status === 'RequiresAction' ? 'action' : 'pending';
          return (
            <li className="flex gap-3 p-4" key={refund.refundId ?? index}>
              <ArrowDownLeft aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap justify-between gap-1 font-semibold">
                  <span>{t(`${key}.${state}`)}</span>
                  <span className="whitespace-nowrap tabular-nums">{done && '+'}{money(refund.amountCents)}</span>
                </div>
                <p className="text-muted-foreground">{when(refund.at)}</p>
                {refund.refundId && <p className="mt-1 break-all text-xs">{t(`${key}.refundId`)} · <code>{refund.refundId}</code></p>}
                {refund.creditNote ? <StripeDocument doc={refund.creditNote} label={t(`${key}.credit`)} requestId={requestId} context={context} />
                  : done && history.invoice ? <p className="mt-2 text-xs text-muted-foreground">{t(`${key}.noCredit`)}</p> : null}
              </div>
            </li>
          );
        })}
        {history.transfer && (
          <li className="flex gap-3 p-4" data-testid="stripe-transfer">
            <ArrowUpRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap justify-between gap-1 font-semibold">
                <span>{t(`${key}.transfer`)}</span>
                <span className="whitespace-nowrap tabular-nums">{money(history.transfer.amountCents)}</span>
              </div>
              <p className="text-muted-foreground">{when(history.transfer.at)}</p>
              <p className="mt-1 break-all text-xs">{t(`${key}.transferId`)} · <code>{history.transfer.transferId}</code></p>
            </div>
          </li>
        )}
        {correction && (
          <li className="flex gap-3 p-4">
            <FileText aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap justify-between gap-1 font-semibold">
                <span>{t(`${key}.${recovered ? 'recovered' : correction.status === 'open' ? 'outstanding' : 'verify'}`)}</span>
                <span className="tabular-nums">{recovered > 0 && '−'}{money(correction.amountCents)}</span>
              </div>
              {correction.paidAt && <p className="text-muted-foreground">{when(correction.paidAt)}</p>}
              {correction.chargeId && <p className="mt-1 break-all text-xs">{t(`${key}.chargeId`)} · <code>{correction.chargeId}</code></p>}
              {correction.paymentIntentId && <p className="break-all text-xs">Payment Intent · <code>{correction.paymentIntentId}</code></p>}
              <StripeDocument doc={correction.invoice} label={t(`${key}.guaranteeInvoice`)} requestId={requestId} context={context} />
            </div>
          </li>
        )}
      </ol>
      {onlyGuarantee && <p className="border-t px-4 py-3">{t(`${key}.${recovered ? 'separate' : 'retained'}`, { amount: money(balance) })}</p>}
      <div className="flex flex-wrap justify-between gap-2 border-t bg-muted/40 px-4 py-3 font-semibold">
        <span>{t(`${key}.net`)}</span>
        <span className="tabular-nums" data-testid="stripe-net">{money(balance)}</span>
      </div>
    </section>
  );
}
