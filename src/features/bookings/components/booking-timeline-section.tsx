import { useCommercialModule } from '@/hooks/use-commercial-profile';
import type { Booking } from '@/types';
import { useWorkspace } from '@/hooks/use-workspace';
import { useStayTouristTax } from '@/queries/use-checkin-wizard';
import { bookingSourceName } from '../lib/ota-stay';
import { taxRecord } from '../lib/booking-tax';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { Timeline } from '@/components/shared/timeline/timeline';
import { SkeletonLine } from '@/components/ui/skeleton';
import type { useBookingTimeline } from '@/queries/use-bookings';
import { timelineEventsOf } from '../lib/booking-timeline';

interface BookingTimelineSectionProps {
  booking: Booking;
  timeline: ReturnType<typeof useBookingTimeline>;
  currency: string;
  canOpenInterventions: boolean;
}

export function BookingTimelineSection({ booking, timeline, currency, canOpenInterventions }: BookingTimelineSectionProps) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const readTax = useCommercialModule('compliance') && hasPermission('short-rent', 'payment.read');
  const tax = useStayTouristTax(booking.id, readTax);
  const { data, isError, error, refetch } = timeline;

  if (isError) {
    return <ErrorState testId="booking-timeline-error" title={t('booking.timeline.loadError')} error={error} onRetry={() => void refetch()} />;
  }
  if (!data) return <SkeletonLine lines={4} />;

  const events = timelineEventsOf(data.events, t, i18n, currency, canOpenInterventions);
  const entry = readTax && tax.isSuccess && taxRecord(tax.data, t, i18n.language, bookingSourceName(booking, t)).event;
  if (entry) {
    // Preserve the server's order for scheduled and undated events.
    const time = entry.at ? Date.parse(entry.at) : Infinity;
    const index = events.findIndex((event) => event.at && Date.parse(event.at) > time);
    events.splice(index < 0 ? events.length : index, 0, entry);
  }
  return (
    <Timeline
      events={events}
      order="given"
      limit={Infinity}
      label={t('booking.timeline.label')}
      testId="booking-timeline"
    />
  );
}
