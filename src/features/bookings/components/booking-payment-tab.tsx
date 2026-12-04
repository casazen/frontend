import { useState } from 'react';
import { BedDouble, BrushCleaning, CheckCircle2, CircleDashed, Clock, HandCoins, Hourglass, Landmark, Plus, ReceiptText, RotateCcw, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { InfoCard, type CalmTone } from '@/components/shared/calm';
import { RecordPaymentDialog } from '@/features/payments/components/record-payment-dialog';
import { balanceOf, canRecordPayment } from '@/features/payments/lib/record-payment';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn, formatCurrency } from '@/lib/utils';
import { BOOKING_AMOUNT_SOURCES, type Booking, type BookingAmountSources } from '@/types';
import { bookingPriceBreakdown } from '../lib/booking-price';
import { Amount, AmountSourceLine, AmountSourceTag } from './booking-facts';
import { BookingFiscalDocumentCard } from './booking-fiscal-document-card';
import { BookingInvoiceDataSection } from './booking-invoice-data-section';
import { BookingLedgerSection } from './booking-ledger-section';
import { BookingOtaAmounts } from './booking-ota-amounts';

const PAYMENT_LOOK: Record<NonNullable<Booking['paymentState']>, { tone: CalmTone; icon: LucideIcon; bar: string }> = {
  Paid: { tone: 'success', icon: CheckCircle2, bar: 'bg-success-foreground' },
  Partial: { tone: 'warning', icon: Clock, bar: 'bg-warning-foreground' },
  None: { tone: 'warning', icon: CircleDashed, bar: 'bg-warning-foreground' },
  Refunded: { tone: 'info', icon: RotateCcw, bar: 'bg-info-foreground' },
};

const TONE_TEXT: Record<CalmTone, string> = {
  neutral: 'text-foreground',
  info: 'text-info-foreground',
  success: 'text-success-foreground',
  warning: 'text-warning-foreground',
  danger: 'text-danger-foreground',
};

/**
 * The tab Pagamento: the price as the booking recorded it: lodging (per night: base price without cleaning, divided by the nights;
 * tourist tax and cleaning excluded, A2-30), cleaning fee, tourist tax, total; and under it what came in (SR-05c): the state of the
 * payment and, for who may read payments, the amount collected. The detail of the booking carries both; the booking an action
 * answers with does not (the page reads the detail again at once), and whoever may not read payments gets the state without the amount.
 *
 * Each of those figures says where it comes from when the API says it (`amountSources`, NF-77): Stripe for a booking made on the
 * site, the host's own entry for a payment recorded by hand. A channel booking has its own section under this one, "Importi del
 * canale", where every figure carries its source, so the summary does not tag the same numbers twice.
 *
 * Under the amounts there is "Incassi" (FIS-05, NF-85): the ledger of the booking, everything collected for it, card, manual and channel payments, each with its
 * commission, its net, its state and the fiscal document. "Registra incasso" above it marks the payments stale when it succeeds, and the ledger is read again.
 * After the amounts of the channel there is "Dati di fatturazione" (FIS-01, NF-81): who the invoice of the booking is made out to. Both are for who may read payments.
 * Last comes "Documento fiscale" (E12/F02/US01/T01): the documents CasaZen has for the booking, with «Crea bozza» and «Emetti»; it is there only while the issuance of CasaZen is on.
 */
export function BookingPaymentTab({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const breakdown = bookingPriceBreakdown(booking);
  const money = (value: number) => formatCurrency(value, booking.currency);
  const sources: BookingAmountSources = booking.otaAmounts ? {} : (booking.amountSources ?? {});
  const collected = typeof booking.paidAmount === 'number' && Number.isFinite(booking.paidAmount) && booking.paidAmount >= 0 ? booking.paidAmount : null;
  const { hasPermission } = useWorkspace();
  const [recordOpen, setRecordOpen] = useState(false);
  const [editingRecipient, setEditingRecipient] = useState(false);
  const balance = balanceOf(booking);
  const outstanding = booking.paymentState !== 'Paid' && booking.paymentState !== 'Refunded';
  const displayBalance = outstanding && balance !== null && balance > 0;
  const displayedSources = [sources.total];
  if (booking.paymentState && collected !== null) displayedSources.push(sources.paid);
  if (booking.paymentState && displayBalance) displayedSources.push(sources.balance);
  const commonSource = sources.total && BOOKING_AMOUNT_SOURCES.includes(sources.total) && displayedSources.length > 1
    && displayedSources.every(source => source === sources.total) ? sources.total : null;
  const canRecord =
    Boolean(booking.paymentState) && outstanding && canRecordPayment(booking) && (balance === null || balance > 0) && hasPermission('short-rent', 'payment.write');

  const look = booking.paymentState ? PAYMENT_LOOK[booking.paymentState] : undefined;
  const share = collected !== null && booking.totalPrice > 0 ? Math.min(1, collected / booking.totalPrice) : null;

  return (
    <div className="@container min-w-0 space-y-4">
      <div className={cn('grid min-w-0 items-start gap-4', look && '@3xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]')}>
        <InfoCard icon={ReceiptText} title={t('booking.detailPage.paymentSummaryTitle')}>
          {breakdown ? (
            <dl className="space-y-2">
              <Amount icon={BedDouble} label={t('booking.detailPage.lodgingPerNight', { count: breakdown.nights, perNight: money(breakdown.perNight) })} labelTestId="booking-price-per-night">
                {money(breakdown.lodging)}
              </Amount>
              {breakdown.cleaningFee > 0 ? <Amount icon={BrushCleaning} label={t('booking.detailPage.cleaningFee')}>{money(breakdown.cleaningFee)}</Amount> : null}
              {breakdown.touristTax > 0 ? <Amount icon={Landmark} label={t('booking.detailPage.touristTax')}>{money(breakdown.touristTax)}</Amount> : null}
            </dl>
          ) : (
            <p className="text-sm text-foreground/70" data-testid="booking-price-no-breakdown">
              {t('booking.detailPage.noPriceBreakdown')}
            </p>
          )}

          <dl className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl bg-gradient-to-br from-primary-soft to-warning-soft px-4 py-3">
            <dt className="font-semibold">{t('booking.detailPage.total')}</dt>
            <dd className="break-words text-3xl font-bold tabular-nums tracking-tight" data-testid="booking-price-total">
              {money(booking.totalPrice)}
            </dd>
          </dl>
          {!commonSource ? <AmountSourceLine source={sources.total} /> : null}
          {commonSource ? (
            <p className="flex flex-wrap items-center gap-2 text-sm text-foreground/70">
              {t('booking.detailPage.amountsSource')} <AmountSourceTag source={commonSource} />
            </p>
          ) : null}
        </InfoCard>

        {booking.paymentState && look ? (
          <InfoCard icon={look.icon} tone={look.tone} title={t('booking.detailPage.paymentState')} data-testid="booking-payment-status-card">
            <p className={cn('flex items-center gap-2 text-xl font-semibold', TONE_TEXT[look.tone])} data-testid="booking-payment-state" data-state={booking.paymentState}>
              {booking.paymentState === 'Paid' ? t('booking.detailPage.stayPaid') : t(`booking.list.payment.${booking.paymentState}`)}
            </p>
            {share !== null ? (
              <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div className={cn('h-full rounded-full', look.bar)} style={{ width: `${Math.round(share * 100)}%` }} />
              </div>
            ) : null}
            {collected !== null || displayBalance ? (
              <dl className="space-y-2">
                {collected !== null ? (
                  <Amount icon={HandCoins} label={t('booking.detailPage.paidAmount')} source={commonSource ? null : sources.paid}>
                    <span className="font-semibold" data-testid="booking-paid-amount">{money(collected)}</span>
                  </Amount>
                ) : null}
                {displayBalance ? (
                  <Amount icon={Hourglass} label={t('booking.detailPage.balanceDue')} source={commonSource ? null : sources.balance}>
                    <span className="font-semibold" data-testid="booking-balance-due">{money(balance)}</span>
                  </Amount>
                ) : null}
              </dl>
            ) : null}
            {canRecord ? (
              <div>
                <Button type="button" onClick={() => setRecordOpen(true)} data-testid="booking-record-payment">
                  <Plus aria-hidden="true" className="size-4" />
                  {t('booking.detailPage.recordPayment')}
                </Button>
                <RecordPaymentDialog bookingId={booking.id} balance={balance} open={recordOpen} onOpenChange={setRecordOpen} />
              </div>
            ) : null}
          </InfoCard>
        ) : null}
      </div>

      <div className="grid min-w-0 items-start gap-4 empty:hidden @4xl:grid-cols-2">
        <BookingFiscalDocumentCard key={booking.id} bookingId={booking.id} onEditRecipient={() => setEditingRecipient(true)} />
        <BookingInvoiceDataSection bookingId={booking.id} editing={editingRecipient} onEditingChange={setEditingRecipient} />
      </div>
      <BookingLedgerSection bookingId={booking.id} channel={booking.source} />

      <BookingOtaAmounts booking={booking} />

    </div>
  );
}
