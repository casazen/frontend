import { useTranslation } from 'react-i18next';
import { useBookingGuestSlots } from '@/queries/use-booking-workspace';
import type { Booking } from '@/types';
import { SummaryCard } from '../components/summary-card';
import { bookingGuestsText } from '../lib/booking-guests';
import { bookingSourceName } from '../lib/ota-stay';

/** Where the guests of the stay stand, before the row of each of them: how many completed the check-in and who is expected. */
export function BookingGuestsSummary({ booking, slotsOn }: { booking: Booking; slotsOn: boolean }) {
  const { t } = useTranslation();
  const slots = useBookingGuestSlots(booking.id, slotsOn).data;
  const channel = bookingSourceName(booking, t);
  const expected = slots?.slots.length ?? 0;

  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 gap-4 @2xl:auto-cols-fr @2xl:grid-flow-col">
        {slots && expected > 0 && (
          <SummaryCard title={t('booking.detailPage.checkInOnline')} testId="booking-guests-checkin"
            value={t('bookingWorkspace.guests.checkInDone', { complete: slots.complete, count: expected })}>
            <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
              <div className={slots.complete === expected ? 'h-full bg-success' : 'h-full bg-warning'} style={{ width: `${Math.round((slots.complete / expected) * 100)}%` }} />
            </div>
          </SummaryCard>
        )}
        <SummaryCard title={t('bookingWorkspace.guests.expected')} testId="booking-guests-summary" value={bookingGuestsText(booking, t)}>
          <p className="text-[0.8125rem] text-foreground/70">{[channel && t('bookingWorkspace.guests.from', { channel }), t('bookingWorkspace.guests.slotsFollow')].filter(Boolean).join(' ')}</p>
        </SummaryCard>
      </div>
    </div>
  );
}
