import { useTranslation } from 'react-i18next';
import { Store } from 'lucide-react';
import { cn, formatCurrency, formatDate } from '@/lib/utils';
import type { Booking } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import { BookingOtaAmounts } from '../../components/booking-ota-amounts';
import { bookingSourceName } from '../../lib/ota-stay';
import { BODY_ROW, DETAIL, FOOT_ROW, HEAD_ROW, PaymentPanel, TD, TH } from './payment-panel';

export function CommissionPanel({ booking, money }: { booking: Booking; money: BookingMoney }) {
  const { t, i18n } = useTranslation();
  const commission = money.channelCommission;
  const card = money.cardCost ?? null;
  if (commission === null && !card) {
    return booking.otaAmounts ? <PaymentPanel flush icon={Store} title={t('bookingWorkspace.payments.commissionTitle')}><ChannelAmounts booking={booking} /></PaymentPanel> : null;
  }
  const amount = (value: number) => formatCurrency(value, money.currency);
  const percent = (value: number) => `${value.toLocaleString(i18n.language, { maximumFractionDigits: 1 })}%`;
  const channel = bookingSourceName(booking, t);
  const base = money.channelShare && money.channelShare > 0 ? money.channelShare : null;
  const named = (key: 'commissionOf' | 'paymentFee' | 'cardFee', share: number | null | undefined) =>
    `${t(`bookingWorkspace.payments.${key}`, { channel })}${share ? ` (${percent(share)})` : ''}`;
  const shareOf = (fee: number, of: number | null) => (of ? Math.round((fee * 1000) / of) / 10 : null);
  const rows = [
    ...(commission === null ? [] : [{ key: 'commission', label: named('commissionOf', money.channelCommissionPercent), base, amount: commission }]),
    ...(commission !== null && money.channelPaymentFee ? [{ key: 'fee', label: named('paymentFee', shareOf(money.channelPaymentFee, base)), base, amount: money.channelPaymentFee }] : []),
    ...(card ? [{ key: 'card', label: named(commission !== null && money.channelPaymentFee ? 'cardFee' : 'paymentFee', shareOf(card.fee, card.base)), base: card.base, amount: card.fee }] : []),
  ];
  const payout = commission === null ? null : money.expectedPayout;
  const payoutLabel = payout && t('bookingWorkspace.payments.payoutFrom', { channel });
  const payoutDay = payout?.expectedOn ? t('bookingWorkspace.payments.payoutOn', { date: formatDate(payout.expectedOn) }) : null;

  return (
    <PaymentPanel flush icon={Store} title={t(commission === null ? 'bookingWorkspace.payments.cardTitle' : 'bookingWorkspace.payments.commissionTitle')}>
      <table className="w-full text-sm">
        <thead className="max-md:sr-only">
          <tr className={HEAD_ROW}>
            <th scope="col" className={TH}>{t('bookingWorkspace.payments.item')}</th>
            <th scope="col" className={cn(TH, 'text-right max-md:hidden')}>{t('bookingWorkspace.payments.base')}</th>
            <th scope="col" className={cn(TH, 'text-right')}>{t('bookingWorkspace.payments.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className={BODY_ROW}>
              <th scope="row" className={cn(TD, 'text-left font-normal')}>
                {row.label}{row.base ? <span className="md:hidden"> {t('bookingWorkspace.payments.onBase', { base: amount(row.base) })}</span> : null}
              </th>
              <td className={cn(TD, 'whitespace-nowrap text-right tabular-nums max-md:hidden')}>{row.base ? amount(row.base) : '—'}</td>
              <td className={cn(TD, 'whitespace-nowrap text-right tabular-nums')}>−{amount(row.amount)}</td>
            </tr>
          ))}
        </tbody>
        {!payout && card && (
          <tfoot>
            <tr className={FOOT_ROW}>
              <th scope="row" className={cn(TD, 'py-3 text-left font-semibold')}>{t('bookingWorkspace.payments.cardNet')}</th>
              <td className="max-md:hidden" />
              <td className={cn(TD, 'whitespace-nowrap py-3 text-right font-bold tabular-nums')}>{amount(card.net)}</td>
            </tr>
          </tfoot>
        )}
        {payout && (
          <tfoot>
            <tr className={cn(FOOT_ROW, 'max-md:border-y max-md:border-warning-border max-md:bg-warning-soft max-md:text-warning-foreground')}>
              <th scope="row" className={cn(TD, 'py-3 text-left font-semibold')}>
                {payoutLabel}{payoutDay && <><span className="max-md:hidden"> · {payoutDay}</span><span className={cn(DETAIL, 'md:hidden')}>{payoutDay}</span></>}
              </th>
              <td className="max-md:hidden" />
              <td className={cn(TD, 'whitespace-nowrap py-3 text-right font-bold tabular-nums')}>{amount(payout.amount)}</td>
            </tr>
          </tfoot>
        )}
      </table>
      <ChannelAmounts booking={booking} />
    </PaymentPanel>
  );
}

/** Everything the channel said about the money, figure by figure with its source, also what the table above does not need. */
function ChannelAmounts({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  if (!booking.otaAmounts) return null;
  return (
    <details className="border-t border-[var(--stone-100)] px-4 py-2.5 sm:px-5">
      <summary className="w-fit cursor-pointer rounded-sm py-1 text-[0.8125rem] font-semibold text-primary-text focus-visible:outline-2 focus-visible:outline-ring">{t('bookingWorkspace.payments.channelAmounts')}</summary>
      <div className="py-3"><BookingOtaAmounts booking={booking} embedded /></div>
    </details>
  );
}
