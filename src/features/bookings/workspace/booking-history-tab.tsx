import { useTranslation } from 'react-i18next';
import { History } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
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
    <InfoCard divided icon={History} title={t('bookingWorkspace.tabs.history')} data-testid="booking-history-tab">
      <BookingTimelineSection view="history" booking={booking} timeline={timeline} currency={booking.currency} canOpenInterventions={operations && hasPermission('short-rent', 'property.read')} />
    </InfoCard>
  );
}
