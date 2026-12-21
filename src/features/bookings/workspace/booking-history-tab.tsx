import { useTranslation } from 'react-i18next';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useWorkspace } from '@/hooks/use-workspace';
import { useBookingTimeline } from '@/queries/use-bookings';
import type { Booking } from '@/types';
import { BookingTimelineSection } from '../components/booking-timeline-section';

export function BookingHistoryTab({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const operations = useCommercialModule('operations');
  const timeline = useBookingTimeline(booking.id);
  return (
    <section className="space-y-3" data-testid="booking-history-tab">
      <h2 className="text-base font-semibold">{t('bookingWorkspace.tabs.history')}</h2>
      <BookingTimelineSection booking={booking} timeline={timeline} currency={booking.currency} canOpenInterventions={operations && hasPermission('short-rent', 'property.read')} />
    </section>
  );
}
