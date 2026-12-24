import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, CircleDashed, Clock, RotateCcw, Wallet, type LucideIcon } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { StatusPill } from '@/components/shared/status/status-pill';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn, formatCurrency } from '@/lib/utils';
import { useBookingMoney } from '@/queries/use-booking-workspace';
import type { Booking } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import { touristTaxOf } from '../workspace/payments/payment-lines';

type PaymentState = NonNullable<Booking['paymentState']>;

const STATE_LOOK: Record<PaymentState, { tone: StatusTone; icon: LucideIcon; bar: string }> = {
  Paid: { tone: 'success', icon: CheckCircle2, bar: 'bg-success' },
  Partial: { tone: 'warning', icon: Clock, bar: 'bg-success' },
  None: { tone: 'warning', icon: CircleDashed, bar: 'bg-warning-foreground' },
  Refunded: { tone: 'info', icon: RotateCcw, bar: 'bg-info-foreground' },
};

/** The money of the stay at a glance, beside the guest: the total and how much of it came in. The figures and their sources are in Pagamento. */
export function BookingPaymentGlance({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const paymentParams = new URLSearchParams(params);
  paymentParams.set('tab', 'payment');
  const money = (value: number) => formatCurrency(value, booking.currency);
  const state = booking.paymentState;
  const look = state ? STATE_LOOK[state] : undefined;
  const collected = typeof booking.paidAmount === 'number' && Number.isFinite(booking.paidAmount) && booking.paidAmount >= 0 ? booking.paidAmount : null;
  const share = collected !== null && booking.totalPrice > 0 ? Math.min(1, collected / booking.totalPrice) : null;
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const workspaceMoney = useBookingMoney(booking.id, flags.bookingWorkspace && hasPermission('short-rent', 'payment.read')).data;

  return (
    <InfoCard divided
      icon={Wallet}
      title={t('booking.detailPage.tabs.payment')}
      action={{ label: t('booking.detailPage.paymentDetails'), href: `?${paymentParams}`, testId: 'booking-payment-glance-link' }}
      data-testid="booking-payment-glance"
    >
      {state && look ? (
        <div className="min-w-0 space-y-2.5">
          {share !== null ? (
            <div aria-hidden="true" className={cn('h-2 overflow-hidden rounded-full bg-muted', workspaceMoney && 'max-md:hidden')}>
              <div className={cn('h-full rounded-full', look.bar)} style={{ width: `${Math.round(share * 100)}%` }} />
            </div>
          ) : null}
          <div className={cn('flex flex-wrap items-center justify-between gap-2', workspaceMoney && state !== 'Refunded' && 'sr-only')}>
            <StatusPill tone={look.tone} icon={look.icon}>
              {state === 'Paid' ? t('booking.detailPage.stayPaid') : t(`booking.list.payment.${state}`)}
            </StatusPill>
            {collected !== null && !workspaceMoney ? (
              <span className="text-sm tabular-nums text-foreground/70">{t('booking.detailPage.collectedOf', { paid: money(collected), total: money(booking.totalPrice) })}</span>
            ) : null}
          </div>
        </div>
      ) : null}
      {workspaceMoney ? <MoneyRows money={workspaceMoney} /> : (
        <div className="min-w-0 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm text-foreground/75">{t('booking.detailPage.total')}</p>
          <p className="break-words text-xl font-semibold tabular-nums tracking-tight">{money(booking.totalPrice)}</p>
        </div>
      )}
    </InfoCard>
  );
}

function MoneyRows({ money }: { money: BookingMoney }) {
  const { t } = useTranslation();
  const amount = (value: number) => formatCurrency(value, money.currency);
  const due = money.toCollect > 0;
  const tax = touristTaxOf(money);
  return (
    <div className="min-w-0 space-y-2 text-sm" data-testid="booking-payment-glance-money">
      <dl className="space-y-2">
        <MoneyRow label={t('booking.detailPage.total')}>{amount(money.total)}</MoneyRow>
        {tax > 0 ? <MoneyRow part label={t('bookingWorkspace.payments.ofWhichTax')}>{amount(tax)}</MoneyRow> : null}
        <MoneyRow label={t('bookingWorkspace.payments.collected')}>{amount(money.collected)}</MoneyRow>
      </dl>
      <dl className={cn('space-y-2 max-md:space-y-1.5', due && 'max-md:rounded-md max-md:border max-md:border-warning-border max-md:bg-warning-soft max-md:px-2.5 max-md:py-2')}>
        <MoneyRow strong label={t('bookingWorkspace.toCollect')}>{amount(money.toCollect)}</MoneyRow>
        {due && money.toCollectFromGuest > 0 ? <MoneyRow part label={t('bookingWorkspace.split.fromGuest')}>{amount(money.toCollectFromGuest)}</MoneyRow> : null}
        {due && money.toCollectFromChannel > 0 ? <MoneyRow part label={t('bookingWorkspace.split.fromChannel')}>{amount(money.toCollectFromChannel)}</MoneyRow> : null}
      </dl>
    </div>
  );
}

function MoneyRow({ label, strong, part, children }: { label: string; strong?: boolean; part?: boolean; children: string }) {
  return (
    <div className={cn('flex min-w-0 items-baseline justify-between gap-3', part && 'max-md:text-[0.8125rem]')}>
      <dt className={cn('min-w-0 break-words', strong ? 'font-semibold' : 'text-foreground/75', part && 'md:ps-3')}>{label}</dt>
      <dd className={cn('shrink-0 text-end tabular-nums', strong && 'font-bold')}>{children}</dd>
    </div>
  );
}
