import { useBookingAgentEvents } from '@/features/agents/places/use-booking-agent-events';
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
import { useNowDate } from '@/hooks/use-now';
import { timelineEventsOf } from '../lib/booking-timeline';

const LATEST_COUNT = 3;

interface BookingTimelineSectionProps {
  booking: Booking;
  timeline: ReturnType<typeof useBookingTimeline>;
  currency: string;
  canOpenInterventions: boolean;
  /** `history`: every event, newest first; `latest`: the last few; without it, every event in the order of the server. */
  view?: 'history' | 'latest';
}

export function BookingTimelineSection({ booking, timeline, currency, canOpenInterventions, view }: BookingTimelineSectionProps) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const readTax = useCommercialModule('compliance') && hasPermission('short-rent', 'payment.read');
  const tax = useStayTouristTax(booking.id, readTax);
  const now = useNowDate();
  const byAgents = useBookingAgentEvents(booking.id);
  const { data, isError, error, refetch } = timeline;

  if (isError) {
    return <ErrorState bare testId="booking-timeline-error" title={t('booking.timeline.loadError')} error={error} onRetry={() => void refetch()} />;
  }
  if (!data) return <SkeletonLine lines={4} />;

  const stay = {
    channel: bookingSourceName(booking, t),
    guest: { name: `${booking.guest.firstName} ${booking.guest.lastName}`.trim(), email: booking.guest.email },
  };
  const events = timelineEventsOf(data.events, stay, t, i18n, currency, canOpenInterventions, view === 'latest');
  const entry = readTax && tax.isSuccess && taxRecord(tax.data, t, i18n.language, bookingSourceName(booking, t)).event;
  if (entry) {
    // Preserve the server's order for scheduled and undated events.
    const time = entry.at ? Date.parse(entry.at) : Infinity;
    const index = events.findIndex((event) => event.at && Date.parse(event.at) > time);
    events.splice(index < 0 ? events.length : index, 0, entry);
  }
  for (const event of byAgents) {
    const time = Date.parse(event.at ?? '');
    const index = events.findIndex((other) => other.at && Date.parse(other.at) > time);
    events.splice(index < 0 ? events.length : index, 0, event);
  }
  const newestFirst = [...events].reverse();
  const latest = newestFirst.filter((event) => event.at && Date.parse(event.at) <= now.getTime());
  return (
    <Timeline
      events={view === 'latest' ? latest.slice(0, LATEST_COUNT) : view === 'history' ? newestFirst : events}
      layout={view === 'latest' ? 'tiles' : view === 'history' ? 'rows' : 'line'}
      order="given"
      limit={Infinity}
      label={t('booking.timeline.label')}
      testId="booking-timeline"
    />
  );
}
