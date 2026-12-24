import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useScrollIntoView } from '@/hooks/use-scroll-into-view';
import type { Booking } from '@/types';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { GuestStayChangePanel } from '../components/guest-stay-change-panel';
import { StayOrdersCard } from '../components/stay-orders-card';

/** What the guest asked for from the portal: a change of the stay to decide and the extras bought. The catalogue of the house stays in the settings. */
export function BookingGuestExtras({ booking, focused, onStayChanged }: { booking: Booking; focused: boolean; onStayChanged: () => void }) {
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const ref = useScrollIntoView(focused);
  const canManage = hasPermission('short-rent', 'guestportal.manage');
  const settings = flags.unifiedNavigation ? `${SETTINGS_ROOT}/guests/extras` : '/app/short-rent/settings/guest-portal';
  const configureTo = canManage && hasPermission('short-rent', 'property.read') ? `${settings}?propertyId=${encodeURIComponent(booking.propertyId)}` : null;
  return (
    <div ref={ref} tabIndex={-1} className="@container min-w-0 scroll-mt-20 space-y-5 outline-none empty:hidden">
      <GuestStayChangePanel booking={booking} onApproved={onStayChanged} />
      {canManage && <StayOrdersCard booking={booking} configureTo={configureTo} />}
    </div>
  );
}
