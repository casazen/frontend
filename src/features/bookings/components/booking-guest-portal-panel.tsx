import type { Booking } from '@/types';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Settings2 } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { GuestPortalLinkPanel } from './guest-portal-link-panel';
import { GuestStayChangePanel } from './guest-stay-change-panel';
import { HostExtrasEditor } from './host-extras-editor';

export function BookingGuestPortalPanel({ booking, canManage, canConfigure, onStayChanged }: {
  booking: Pick<Booking, 'id' | 'propertyId' | 'status'>;
  canManage: boolean;
  canConfigure: boolean;
  onStayChanged: () => void;
}) {
  const { id: bookingId, propertyId } = booking;
  const { t } = useTranslation();
  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 items-start gap-5 @4xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
        <div className="min-w-0 space-y-5">
          <GuestPortalLinkPanel bookingId={bookingId} />
          <GuestStayChangePanel bookingId={bookingId} onApproved={onStayChanged} />
          {canManage && <HostExtrasEditor bookingId={bookingId} bookingStatus={booking.status} propertyId={propertyId} />}
        </div>
        {canConfigure && (
          <InfoCard divided icon={Settings2} title={t('guestPortal.setup.title')} data-testid="booking-portal-configure">
            <p className="text-sm text-muted-foreground">{t('bookingWorkspace.portal.configureHint')}</p>
            <Button asChild size="sm" variant="outline" className="w-fit pointer-coarse:min-h-11">
              <Link to={`/app/short-rent/settings/guest-portal?propertyId=${encodeURIComponent(propertyId)}`}><Settings2 aria-hidden="true" className="size-4" />{t('bookingWorkspace.portal.configure')}</Link>
            </Button>
          </InfoCard>
        )}
      </div>
    </div>
  );
}
