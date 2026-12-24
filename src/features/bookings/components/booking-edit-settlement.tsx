import { Check, CreditCard, RefreshCw, Send, TrendingDown, TrendingUp, Wallet, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { RefundOutcomeMessage } from '@/features/payments/components/refund-outcome';
import { formatCurrency } from '@/lib/utils';
import type { BookingEditQuote, BookingEditSettlement as SavedSettlement } from '@/types';

interface BookingEditSettlementProps {
  quote: BookingEditQuote;
}

const ACTION_ICON: Record<BookingEditQuote['action'], LucideIcon> = { paymentLink: Send, chargeSavedCard: CreditCard, refund: RefreshCw, none: Check };

function Line({ icon: Icon, children, ...props }: { icon: LucideIcon; children: ReactNode; 'data-testid'?: string; 'data-action'?: string }) {
  return (
    <p className="flex items-start gap-1.5" {...props}>
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 wrap-break-word">{children}</span>
    </p>
  );
}

export function BookingEditSettlement({ quote }: BookingEditSettlementProps) {
  const { t } = useTranslation();
  const money = (value: number) => formatCurrency(value, quote.currency);
  const priceChanges = quote.newTotal !== quote.previousTotal;
  const amount = money(quote.amount);

  const actionText =
    quote.action === 'paymentLink'
      ? t('booking.edit.settlement.preview.paymentLink', { amount })
      : quote.action === 'chargeSavedCard'
        ? t('booking.edit.settlement.preview.chargeSavedCard', { amount })
        : quote.action === 'refund'
          ? t('booking.edit.settlement.preview.refund', { amount })
          : t('booking.edit.settlement.preview.noMoney');

  return (
    <InfoCard divided title={t('booking.edit.review.payments')} titleAs="h3" bodyClassName="gap-2.5 text-[13px]" data-testid="booking-edit-settlement">
      <Line icon={!priceChanges ? Check : quote.newTotal < quote.previousTotal ? TrendingDown : TrendingUp} data-testid="booking-edit-settlement-price">
        {priceChanges
          ? t('booking.edit.settlement.preview.priceChanges', { from: money(quote.previousTotal), to: money(quote.newTotal) })
          : t('booking.edit.settlement.preview.priceSame')}
      </Line>
      {(quote.action !== 'none' || priceChanges) && (
        <Line icon={ACTION_ICON[quote.action]} data-testid="booking-edit-settlement-action" data-action={quote.action}>
          {actionText}
        </Line>
      )}
      {quote.offlineRefundDue > 0 && (
        <Line icon={Wallet} data-testid="booking-edit-settlement-offline">
          {t('booking.edit.settlement.preview.offlineRefundDue', { amount: money(quote.offlineRefundDue) })}
        </Line>
      )}
    </InfoCard>
  );
}

interface BookingEditSettlementResultProps {
  settlement: SavedSettlement;
}

/**
 * What the money of a saved edit stands at (`settlement` of the answer of `PUT /bookings/:id`): a refund with the words of the refunds of a cancellation (confirmed by
 * Stripe, or waiting for it), a charge of the saved card, the link that was sent. A charge or a link that is not confirmed is said as not confirmed: a payment that did not
 * happen is never shown as done. Nothing for an edit that moved no money.
 */
export function BookingEditSettlementResult({ settlement }: BookingEditSettlementResultProps) {
  const { t } = useTranslation();
  const money = (value: number) => formatCurrency(value, settlement.currency);
  const done = settlement.state === 'done';
  const amount = money(settlement.amount);
  const tone = done ? 'text-sm text-green-700' : 'text-sm text-yellow-700';

  return (
    <div className="space-y-2" data-testid="booking-edit-settlement-result" data-action={settlement.action} data-state={settlement.state}>
      {settlement.action === 'refund' && (
        <RefundOutcomeMessage refund={{ amount: settlement.amount, status: done ? 'Succeeded' : 'Pending' }} currency={settlement.currency} />
      )}
      {settlement.action === 'chargeSavedCard' && (
        <p role="status" className={tone}>
          {done
            ? t('booking.edit.settlement.result.chargeSavedCard.done', { amount })
            : t('booking.edit.settlement.result.chargeSavedCard.pending', { amount })}
        </p>
      )}
      {settlement.action === 'paymentLink' && (
        <p role="status" className={tone}>
          {done
            ? t('booking.edit.settlement.result.paymentLink.done', { amount })
            : t('booking.edit.settlement.result.paymentLink.pending', { amount })}
        </p>
      )}
      {settlement.offlineRefundDue > 0 && (
        <p role="status" className="text-sm" data-testid="booking-edit-settlement-offline">
          {t('booking.edit.settlement.result.offlineRefundDue', { amount: money(settlement.offlineRefundDue) })}
        </p>
      )}
    </div>
  );
}
