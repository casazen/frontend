import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BedDouble, CalendarCheck, CalendarClock, CalendarDays, ClipboardList, LogIn, Plus, Wrench } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { stayDateOf } from '@/features/bookings/lib/booking-price';
import { ServiceRequestsCard } from '@/features/service-requests/components/service-requests-card';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { formatStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useServiceRequests } from '@/queries/use-service-requests';
import type { PropertyDetailDto } from '@/types';
import { propertyBookingsPath, propertyNewBookingPath, propertyServiceRequestPath } from '../properties-paths';
import { PropertyCleaningCard } from './property-cleaning-card';
import { IconStatTile } from '@/components/shared/icon-stat-tile';
import { PropertyUpcomingStays } from './property-upcoming-stays';

interface PropertyActivityTabProps {
  property: PropertyDetailDto;
  canReadBookings: boolean;
  canCreateBooking: boolean;
  canWrite: boolean;
}

export function PropertyActivityTab({ property, canReadBookings, canCreateBooking, canWrite }: PropertyActivityTabProps) {
  const { t, i18n } = useTranslation();
  // The property's short-rent requests, each linked to its stay (D2): read only when this tab is open.
  const operations = useCommercialModule('operations');
  const serviceRequests = useServiceRequests(operations ? { propertyId: property.id, pageSize: 50 } : undefined);
  const summary = property.bookingsSummary;
  const cleaning = useFeatureFlags().flags.routines && canWrite;

  return (
    <div className="@container min-w-0 space-y-4">
      <InfoCard
        icon={CalendarDays}
        title={t('property.bookings.title')}
        aside={
          canCreateBooking ? (
            <Button asChild size="sm" className="min-h-11">
              <Link to={propertyNewBookingPath(property.id)} data-testid="property-new-booking">
                <Plus aria-hidden="true" className="size-4" />
                {t('property.detail.newBooking')}
              </Link>
            </Button>
          ) : undefined
        }
        action={
          canReadBookings ? { label: t('property.detail.allBookings'), href: propertyBookingsPath(property.id), testId: 'property-bookings-link' } : undefined
        }
      >
        <ul role="list" className="grid min-w-0 grid-cols-2 gap-2 @3xl:grid-cols-4">
          <IconStatTile icon={CalendarCheck} tone="success" label={t('property.bookings.total')}>
            {summary.totalBookings}
          </IconStatTile>
          <IconStatTile icon={LogIn} tone="info" label={t('property.bookings.upcoming')}>
            {summary.upcomingBookings}
          </IconStatTile>
          <IconStatTile icon={BedDouble} label={t('property.bookings.active')}>
            {summary.activeBookings}
          </IconStatTile>
          <IconStatTile icon={CalendarClock} tone="warning" label={t('property.bookings.nextCheckIn')}>
            {summary.nextCheckIn ? formatStayDate(stayDateOf(summary.nextCheckIn), i18n.language, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
          </IconStatTile>
        </ul>
      </InfoCard>

      <div className={cn('grid min-w-0 gap-4', canReadBookings && operations && '@4xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] @4xl:items-start')}>
        {canReadBookings ? <PropertyUpcomingStays propertyId={property.id} /> : null}

        {operations && <div className={cn('grid min-w-0 gap-4', !canReadBookings && cleaning && '@4xl:grid-cols-2 @4xl:items-start')}>
          <ServiceRequestsCard
            icon={ClipboardList}
            query={serviceRequests}
            emptyText={t('serviceRequest.emptyForProperty')}
            showStay
            canManage={canWrite}
            testId="property-service-requests"
            action={
              canReadBookings ? (
                <Button asChild variant="outline" size="sm">
                  <Link to={propertyServiceRequestPath(property.id)} data-testid="property-request-service-btn">
                    <Wrench aria-hidden="true" className="size-4" />
                    {t('property.list.actions.requestService')}
                  </Link>
                </Button>
              ) : undefined
            }
          />
          {cleaning ? <PropertyCleaningCard propertyId={property.id} /> : null}
        </div>}
      </div>
    </div>
  );
}
