import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Wallet } from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import type { BookingMoney } from '@/types/booking-workspace.types';
import { chargeName, touristTaxOf } from './payment-lines';
import { PaymentPanel } from './payment-panel';

export function BalancePanel({ money }: { money: BookingMoney }) {
  const { t } = useTranslation();
  const amount = (value: number) => formatCurrency(value, money.currency);
  const owed = money.lines.filter((line) => line.payer === 'Guest' && line.settled === false);
  const onlyOwed = owed.reduce((sum, line) => sum + line.amount, 0) >= money.toCollectFromGuest;
  const guestNote = !onlyOwed || owed.length === 0 ? null
    : owed.length === 1 && owed[0].kind === 'TouristTax' ? t('bookingWorkspace.payments.taxOnArrival') : owed.map((line) => chargeName(t, line)).join(', ');
  const channelNote = money.expectedPayout?.source === 'Channel' ? t('bookingWorkspace.payments.netExpected', { amount: amount(money.expectedPayout.amount) }) : null;
  const due = money.toCollect > 0;
  const tax = touristTaxOf(money);
  return (
    <PaymentPanel id="booking-collected" icon={Wallet} title={t('bookingWorkspace.payments.balance')}>
      {money.total > 0 && (
        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-success" style={{ width: `${Math.round(Math.min(1, Math.max(0, money.collected / money.total)) * 100)}%` }} />
        </div>
      )}
      <dl className="space-y-2 text-sm">
        <Row label={t('bookingWorkspace.payments.total')} value={amount(money.total)} />
        {tax > 0 && (
          <>
            <Row part label={t('bookingWorkspace.payments.stayAndExtras')} value={amount(money.total - tax)} />
            <Row part label={t('bookingWorkspace.payments.touristTax')} note={t('bookingWorkspace.payments.taxToMunicipality')} value={amount(tax)} />
          </>
        )}
        <Row label={t('bookingWorkspace.payments.collected')} value={amount(money.collected)} />
        <div className={cn('space-y-1.5 rounded-md border px-3.5 py-3', due ? 'border-warning-border bg-warning-soft' : 'border-success-border bg-success-soft')}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <dt className={cn('font-semibold', due ? 'text-warning-foreground' : 'text-success-foreground')}>{t('bookingWorkspace.toCollect')}</dt>
            <dd className="text-xl font-bold tabular-nums" data-testid="booking-money-to-collect">{amount(money.toCollect)}</dd>
          </div>
          {due && (
            <>
              <Row strong label={t('bookingWorkspace.payments.fromGuest')} note={guestNote} value={amount(money.toCollectFromGuest)} />
              <Row strong label={t('bookingWorkspace.payments.fromChannel')} note={money.toCollectFromChannel > 0 ? channelNote : null} value={amount(money.toCollectFromChannel)} />
            </>
          )}
        </div>
      </dl>
    </PaymentPanel>
  );
}

function Row({ label, note, value, strong = false, part = false }: { label: string; note?: ReactNode; value: string; strong?: boolean; part?: boolean }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3', part && 'ps-3 text-[0.8125rem]')}>
      <dt className={strong ? undefined : 'text-muted-foreground'}>{label}{note ? <span className="text-muted-foreground"> · {note}</span> : null}</dt>
      <dd className={cn('shrink-0 tabular-nums', strong && 'font-semibold')}>{value}</dd>
    </div>
  );
}
