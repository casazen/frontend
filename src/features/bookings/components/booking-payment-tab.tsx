import { useId, useState } from 'react';
import { BedDouble, BrushCleaning, CheckCircle2, CircleDashed, Clock, HandCoins, Hourglass, Landmark, Plus, ReceiptText, RotateCcw, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { InfoCard, type CalmTone } from '@/components/shared/calm';
import { isFeatureEnabled } from '@/config/feature-flags';
import { RecordPaymentDialog } from '@/features/payments/components/record-payment-dialog';
import { balanceOf, canRecordPayment } from '@/features/payments/lib/record-payment';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn, formatCurrency } from '@/lib/utils';
import { BOOKING_AMOUNT_SOURCES, type Booking, type BookingAmountSources } from '@/types';
import { bookingPriceBreakdown } from '../lib/booking-price';
import { Amount, AmountSourceLine, AmountSourceTag } from './booking-facts';
import { BookingFiscalDocumentCard } from './booking-fiscal-document-card';
import { BookingInvoiceDataSection } from './booking-invoice-data-section';
import { BookingLedgerSection } from './booking-ledger-section';
import { BookingOtaAmounts } from './booking-ota-amounts';

const PAYMENT_LOOK: Record<NonNullable<Booking['paymentState']>, { tone: CalmTone; icon: LucideIcon; bar: string; panel: string }> = {
  Paid: { tone: 'success', icon: CheckCircle2, bar: 'bg-success-foreground', panel: 'bg-success-soft' },
  Partial: { tone: 'warning', icon: Clock, bar: 'bg-warning-foreground', panel: 'bg-warning-soft' },
  None: { tone: 'warning', icon: CircleDashed, bar: 'bg-warning-foreground', panel: 'bg-warning-soft' },
  Refunded: { tone: 'info', icon: RotateCcw, bar: 'bg-info-foreground', panel: 'bg-info-soft' },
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
 * tourist tax and cleaning excluded, A2-30), cleaning fee, tourist tax, total; and next to it what came in (SR-05c): the state of the
 * payment and, for who may read payments, the amount collected. The detail of the booking carries both; the booking an action
 * answers with does not (the page reads the detail again at once), and whoever may not read payments gets the state without the amount.
 *
 * Each of those figures says where it comes from when the API says it (`amountSources`, NF-77): Stripe for a booking made on the
 * site, the host's own entry for a payment recorded by hand. A channel booking has its own section under this one, "Importi del
 * canale", where every figure carries its source, so the summary does not tag the same numbers twice.
 *
 * Every block takes the whole width, so no card is left shorter than its neighbour. Under the amounts come the fiscal documents of the booking with the data of
 * who they are made out to (E12/F02/US01/T01, FIS-01): each document opens its own page. Then "Incassi" (FIS-05, NF-85), the ledger of the booking, without the
 * document column, which would repeat the same document on every line.
 */
export function BookingPaymentTab({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const statusTitleId = useId();
  const breakdown = bookingPriceBreakdown(booking);
  const money = (value: number) => formatCurrency(value, booking.currency);
  const sources: BookingAmountSources = booking.otaAmounts ? {} : (booking.amountSources ?? {});
  const collected = typeof booking.paidAmount === 'number' && Number.isFinite(booking.paidAmount) && booking.paidAmount >= 0 ? booking.paidAmount : null;
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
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
  const documentsOn = hasPermission('short-rent', 'payment.read') && isFeatureEnabled(flags, 'fiscalDocumentIssuance');
  const guestName = `${booking.guest?.firstName ?? ''} ${booking.guest?.lastName ?? ''}`.trim() || t('compliance.checkout.guestFallback');

  const look = booking.paymentState ? PAYMENT_LOOK[booking.paymentState] : undefined;
  const share = collected !== null && booking.totalPrice > 0 ? Math.min(1, collected / booking.totalPrice) : null;
  const recipient = (
    <BookingInvoiceDataSection
      bookingId={booking.id}
      variant={documentsOn ? 'panel' : 'card'}
      editing={editingRecipient}
      onEditingChange={setEditingRecipient}
    />
  );

  return (
    <div className="@container min-w-0 space-y-4">
      <InfoCard icon={ReceiptText} title={t('booking.detailPage.paymentSummaryTitle')} data-testid="booking-payment-summary">
        <div className={cn('grid min-w-0 gap-4', look && '@3xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]')}>
          <div className="flex min-w-0 flex-col gap-3">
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

            <dl className="mt-auto flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl bg-gradient-to-br from-primary-soft to-warning-soft px-4 py-3">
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
          </div>

          {booking.paymentState && look ? (
            <section aria-labelledby={statusTitleId} className={cn('flex min-w-0 flex-col gap-3 rounded-xl p-4', look.panel)} data-testid="booking-payment-status-card">
              <h3 id={statusTitleId} className="flex items-center gap-2 text-sm font-semibold">
                <look.icon aria-hidden="true" className={cn('size-4 shrink-0', TONE_TEXT[look.tone])} />
                {t('booking.detailPage.paymentState')}
              </h3>
              <p className={cn('text-xl font-semibold', TONE_TEXT[look.tone])} data-testid="booking-payment-state" data-state={booking.paymentState}>
                {booking.paymentState === 'Paid' ? t('booking.detailPage.stayPaid') : t(`booking.list.payment.${booking.paymentState}`)}
              </p>
              {share !== null ? (
                <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-background">
                  <div className={cn('h-full rounded-full', look.bar)} style={{ width: `${Math.round(share * 100)}%` }} />
                </div>
              ) : null}
              {collected !== null || displayBalance ? (
                <dl className="mt-auto space-y-2">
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
                <div className={collected !== null || displayBalance ? undefined : 'mt-auto'}>
                  <Button type="button" onClick={() => setRecordOpen(true)} data-testid="booking-record-payment">
                    <Plus aria-hidden="true" className="size-4" />
                    {t('booking.detailPage.recordPayment')}
                  </Button>
                  <RecordPaymentDialog bookingId={booking.id} balance={balance} currency={booking.currency} open={recordOpen} onOpenChange={setRecordOpen} />
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      </InfoCard>

      {documentsOn ? (
        <BookingFiscalDocumentCard
          key={booking.id}
          bookingId={booking.id}
          bookingLabel={guestName}
          onEditRecipient={() => setEditingRecipient(true)}
          aside={recipient}
        />
      ) : (
        recipient
      )}

      <BookingLedgerSection bookingId={booking.id} channel={booking.source} showDocuments={!documentsOn} />

      <BookingOtaAmounts booking={booking} />
    </div>
  );
}
