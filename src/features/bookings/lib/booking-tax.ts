import type { TFunction } from 'i18next';
import { Landmark } from 'lucide-react';
import type { TimelineEvent } from '@/components/shared/timeline/timeline';
import { formatTaxMoney, moneyLocaleOf } from '@/features/checkin/lib/tourist-tax-model';
import type { StayTouristTax } from '@/types/checkin-wizard.types';

export function taxRecord(tax: StayTouristTax, t: TFunction, language: string, channel: string) {
  const c = tax.collection;
  const money = (value: number) => formatTaxMoney(value, c?.currency ?? tax.currency, moneyLocaleOf(language));
  const calculated = tax.total != null && !tax.stale && !tax.missingRate && tax.status === 'Calculated'
    ? t('booking.taxLedger.assessment', { amount: money(tax.total) }) : null;
  const channelLabel = channel ? t('booking.taxLedger.channel', { channel }) : t('checkin.wizard.tax.collection.state.collectedByChannel');
  const status = (() => {
    if (c?.status === 'PaidAtProperty') return t('checkin.wizard.tax.collection.state.paidAtProperty');
    if (c?.status === 'CollectedByChannel' || (!c && tax.collector === 'Channel')) return channelLabel;
    if (tax.collectorNeeded || c?.reason === 'CollectorUnknown') return t('booking.taxReminder.verify');
    if (!c || tax.stale || c.reason === 'NotComputable' || c.reason === 'AwaitingConfirmation') return t('booking.taxLedger.unverified');
    if (c.status === 'PaidOnline') return t('checkin.wizard.tax.collection.state.paidOnlineNoDate');
    if (c.status === 'IncludedInBookingPayment') return t('checkin.wizard.tax.collection.state.includedInBooking');
    if (c.status === 'NotDue') return t('checkin.wizard.tax.collection.state.notDue');
    return c.toCollect > 0 ? t('checkin.wizard.tax.collection.state.toCollect') : t('booking.taxLedger.unverified');
  })();
  const details = [
    calculated,
    c && c.includedInBooking > 0 && t('booking.taxLedger.included', { amount: money(c.includedInBooking) }),
    c && c.collectedAmount > 0 && t('booking.taxLedger.online', { amount: money(c.collectedAmount) }),
    c && c.refundedAmount > 0 && t('checkin.wizard.tax.collection.refunded', { amount: money(c.refundedAmount) }),
    c && c.refundDue > 0 && t('booking.taxLedger.refund', { amount: money(c.refundDue) }),
    c && c.toCollect > 0 && !tax.stale && !tax.collectorNeeded && tax.collector === 'Host'
      && t('booking.taxLedger.balance', { amount: money(c.toCollect) }),
  ].filter(Boolean).join(' · ');
  const recorded = c?.status === 'PaidAtProperty' || !!c?.collectedAmount;
  const at = recorded ? c?.collectedAt : null;
  const event: TimelineEvent | null = recorded || c?.status === 'CollectedByChannel' || c?.status === 'IncludedInBookingPayment'
    || (!c && tax.collector === 'Channel') || !!c?.includedInBooking
    ? {
      id: 'stay-tax', icon: Landmark, topic: 'compliance', at,
      title: t('booking.taxLedger.entry', { status: c?.status === 'ToCollect' && c.collectedAmount > 0
        ? t('checkin.wizard.tax.collection.state.paidOnlinePartly') : status }),
      description: details,
    } : null;
  return { status, details, at, event };
}
