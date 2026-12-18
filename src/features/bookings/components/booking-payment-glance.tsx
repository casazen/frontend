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

type PaymentState = NonNullable<Booking['paymentState']>;

const STATE_LOOK: Record<PaymentState, { tone: StatusTone; icon: LucideIcon; bar: string }> = {
  Paid: { tone: 'success', icon: CheckCircle2, bar: 'bg-success-foreground' },
  Partial: { tone: 'warning', icon: Clock, bar: 'bg-warning-foreground' },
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
    <InfoCard
      icon={Wallet}
      title={t('booking.detailPage.tabs.payment')}
      action={{ label: t('booking.detailPage.paymentDetails'), href: `?${paymentParams}`, testId: 'booking-payment-glance-link' }}
      data-testid="booking-payment-glance"
    >
      {workspaceMoney ? <MoneyRows money={workspaceMoney} /> : (
        <div className="min-w-0 flex flex-wrap items-baseline justify-between gap-2 border-b pb-2">
          <p className="text-sm text-foreground/75">{t('booking.detailPage.total')}</p>
          <p className="break-words text-xl font-semibold tabular-nums tracking-tight">{money(booking.totalPrice)}</p>
        </div>
      )}
      {state && look ? (
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusPill tone={look.tone} icon={look.icon}>
              {state === 'Paid' ? t('booking.detailPage.stayPaid') : t(`booking.list.payment.${state}`)}
            </StatusPill>
            {collected !== null && !workspaceMoney ? (
              <span className="text-sm tabular-nums text-foreground/70">{t('booking.detailPage.collectedOf', { paid: money(collected), total: money(booking.totalPrice) })}</span>
            ) : null}
          </div>
          {share !== null ? (
            <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
              <div className={cn('h-full rounded-full', look.bar)} style={{ width: `${Math.round(share * 100)}%` }} />
            </div>
          ) : null}
        </div>
      ) : null}
    </InfoCard>
  );
}

function MoneyRows({ money }: { money: BookingMoney }) {
  const { t } = useTranslation();
  const amount = (value: number) => formatCurrency(value, money.currency);
  return (
    <dl className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b pb-2 text-sm" data-testid="booking-payment-glance-money">
      <dt className="text-foreground/75">{t('booking.detailPage.total')}</dt>
      <dd className="text-end font-semibold tabular-nums">{amount(money.total)}</dd>
      <dt className="text-foreground/75">{t('bookingWorkspace.payments.collected')}</dt>
      <dd className="text-end tabular-nums">{amount(money.collected)}</dd>
      <dt className="font-semibold">{t('bookingWorkspace.toCollect')}</dt>
      <dd className="text-end font-bold tabular-nums">{amount(money.toCollect)}</dd>
      {money.toCollect > 0 && money.toCollectFromGuest > 0 ? (
        <>
          <dt className="ps-3 text-foreground/70">{t('bookingWorkspace.split.fromGuest')}</dt>
          <dd className="text-end tabular-nums text-foreground/70">{amount(money.toCollectFromGuest)}</dd>
        </>
      ) : null}
      {money.toCollect > 0 && money.toCollectFromChannel > 0 ? (
        <>
          <dt className="ps-3 text-foreground/70">{t('bookingWorkspace.split.fromChannel')}</dt>
          <dd className="text-end tabular-nums text-foreground/70">{amount(money.toCollectFromChannel)}</dd>
        </>
      ) : null}
    </dl>
  );
}
