import type { ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { History, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/shared/error-state';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { documentLinkOf, formatLedgerAmount, formatLedgerDay, formatLedgerFee, ledgerBadgeStatus, ledgerDocumentKey, ledgerReadOf, ledgerRowsOf, ledgerSourceKey, providerCurrencyOf } from '@/features/payments/lib/payment-ledger';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import { romeDateOf } from '@/lib/stay-dates';
import { cn, formatCurrency } from '@/lib/utils';
import { useBookingLedger } from '@/queries/use-payment-ledger';
import type { PaymentLedgerLine } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import { chargeName } from './payment-lines';
import { BODY_ROW, DETAIL, FOOT_ROW, HEAD_ROW, PaymentPanel, TD, TH } from './payment-panel';

interface Row {
  key: string;
  day: string | null;
  source: string;
  amount: string;
  detail: ReactNode;
}

const DAY = { day: '2-digit', month: '2-digit', year: 'numeric' } as const;

/** What came in for the booking: the lines of its ledger and, after them, the extras and the tourist tax the guest paid on their own, which the ledger does not carry. */
export function CollectionsPanel({ bookingId, money, showDocuments, onRecord }: {
  bookingId: string; money: BookingMoney; showDocuments: boolean; onRecord?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canRead = hasPermission('short-rent', 'payment.read');
  const ledger = useBookingLedger(bookingId, { enabled: canRead });
  if (!canRead) return null;

  const read = ledgerReadOf({ enabled: canRead, isError: ledger.isError, status: getHttpStatus(ledger.error), hasData: ledger.data !== undefined });
  const day = (value: string | null | undefined) => (value ? new Date(`${value}T12:00:00Z`).toLocaleDateString(i18n.language, { ...DAY, timeZone: 'UTC' }) : null);
  const documentHref = showDocuments ? documentLinkOf(hasPermission, flags) : null;
  const rows: Row[] = [
    ...ledgerRowsOf(ledger.data?.lines ?? []).map(({ key, line }) => ({
      key,
      day: day(line.date),
      source: sourceOf(t, line),
      amount: formatLedgerAmount(line.gross, line.currency, i18n.language),
      detail: <LedgerDetail line={line} language={i18n.language} showDocuments={showDocuments} documentHref={documentHref} />,
    })),
    ...money.lines.flatMap((line): Row[] => {
      if (line.settled !== true) return [];
      const paidAt = line.charge ? line.charge.settledAt : line.tax?.collectedAt;
      const source = line.charge
        ? t(`bookingWorkspace.payments.source.${line.charge.settledWith ?? 'Card'}`)
        : t(`bookingWorkspace.payments.source.${line.tax?.paidAtProperty ? 'AtProperty' : 'Card'}`);
      return [{ key: line.charge?.id ?? line.kind, day: day(romeDateOf(paidAt)), source, amount: formatCurrency(line.amount, money.currency), detail: <span className={DETAIL}>{[chargeName(t, line), line.charge?.creditedOn && t('bookingWorkspace.payments.creditedOn', { date: day(line.charge.creditedOn) })].filter(Boolean).join(' · ')}</span> }];
    }),
  ];

  return (
    <PaymentPanel flush icon={History} title={t('bookingWorkspace.payments.ledger')}
      action={onRecord && (
        <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={onRecord}><Plus aria-hidden="true" className="size-4 md:hidden" />{t('bookingWorkspace.recordPayment')}</Button>
      )}>
      <div data-testid="booking-payment-ledger" aria-busy={ledger.isFetching || undefined}>
        {ledger.data?.degraded && read === 'ok' ? <Alert variant="info" className="m-3">{t('paymentLedger.degraded')}</Alert> : null}
        {read === 'loading' ? <Skeleton className="m-4 h-16" />
          : read === 'notFound' || read === 'forbidden' ? <p className="px-4 py-3 text-sm text-muted-foreground">{t(`paymentLedger.section.${read}`)}</p>
            : read === 'failed' ? <div className="p-4"><ErrorState title={t('paymentLedger.section.loadError')} error={ledger.error} onRetry={() => void ledger.refetch()} /></div>
              : rows.length === 0 ? (
                <div className="space-y-0.5 px-4 py-4 text-sm">
                  <p className="font-medium">{t('paymentLedger.section.emptyTitle')}</p>
                  <p className="text-muted-foreground">{t('paymentLedger.section.emptyDescription')}</p>
                </div>
              ) : null}
        {rows.length > 0 && (
          <table className="w-full text-sm" aria-label={t('paymentLedger.section.label')}>
            <thead className="max-md:sr-only">
              <tr className={HEAD_ROW}>
                <th scope="col" className={TH}>{t('bookingWorkspace.payments.date')}</th>
                <th scope="col" className={TH}>{t('bookingWorkspace.payments.sourceTitle')}</th>
                <th scope="col" className={cn(TH, 'text-right')}>{t('bookingWorkspace.payments.amount')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className={BODY_ROW} data-testid="payment-ledger-row">
                  <td className={cn(TD, 'whitespace-nowrap tabular-nums max-md:hidden')}>{row.day ?? '—'}</td>
                  <td className={TD}><span className="block max-md:font-semibold">{row.day && <span className="md:hidden">{row.day} · </span>}{row.source}</span>{row.detail}</td>
                  <td className={cn(TD, 'whitespace-nowrap text-right tabular-nums')}>{row.amount}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className={FOOT_ROW}>
                <th scope="row" className={cn(TD, 'py-3 text-left font-semibold')}>{t('bookingWorkspace.payments.totalCollected')}</th>
                <td className="max-md:hidden" />
                <td className={cn(TD, 'whitespace-nowrap py-3 text-right font-bold tabular-nums')}>{formatCurrency(money.collected, money.currency)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </PaymentPanel>
  );
}

function sourceOf(t: TFunction, line: PaymentLedgerLine): string {
  if (line.kind === 'Card') return t('bookingWorkspace.payments.source.Card');
  const key = ledgerSourceKey(line);
  return key ? t(key) : line.kind;
}

function LedgerDetail({ line, language, showDocuments, documentHref }: { line: PaymentLedgerLine; language: string; showDocuments: boolean; documentHref: string | null }) {
  const { t } = useTranslation();
  const currency = providerCurrencyOf(line);
  const parts = [
    line.providerFee ? t('bookingWorkspace.payments.fee', { amount: formatLedgerFee(line.providerFee, currency, language) }) : null,
    line.providerFee && typeof line.net === 'number' ? t('bookingWorkspace.payments.net', { amount: formatLedgerAmount(line.net, currency, language) }) : null,
    line.creditDate ? t('bookingWorkspace.payments.creditedOn', { date: formatLedgerDay(line.creditDate, language) }) : null,
  ].filter(Boolean);
  const document = showDocuments ? line.document : null;
  const kindKey = document && ledgerDocumentKey('kind', document.kind);
  const documentName = document && (document.number ? t('paymentLedger.document.named', { kind: kindKey ? t(kindKey) : document.kind, number: document.number }) : kindKey ? t(kindKey) : document.kind);
  return (
    <>
      {parts.length > 0 && <span className={DETAIL}>{parts.join(' · ')}</span>}
      {line.state !== 'Paid' && <StatusBadge kind="payment" status={ledgerBadgeStatus(line.state)} className="mt-1" data-testid="payment-ledger-state" data-state={line.state} />}
      {document && documentName && (
        <span className={DETAIL}>
          {documentHref ? <Link className="font-medium text-primary-text hover:underline" to={`${documentHref}/${encodeURIComponent(document.id)}`}>{documentName}</Link> : documentName}
        </span>
      )}
    </>
  );
}
