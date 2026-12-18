import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import type { Booking } from '@/types';
import { BOOKINGS_PATH } from '../lib/booking-list-query';
import { bookingOriginName } from '../lib/ota-stay';

/**
 * «Sposta» asks first and says what the channel does: a booking of a channel is changed on the channel, and the change made here
 * must match it. Dragging in the planner stays off (`plannerDragMove`).
 */
export function MoveBookingDialog({ booking, open, onOpenChange }: { booking: Booking; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const channel = booking.changeOptions?.channel ? bookingOriginName(booking, t) : null;
  return (
    <ConfirmationDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('bookingWorkspace.move.title')}
      description={t('bookingWorkspace.move.description')}
      consequences={channel ? [t('bookingWorkspace.move.channelWarning', { channel })] : [t('bookingWorkspace.move.guestNotice')]}
      confirmLabel={t('bookingWorkspace.move.confirm')}
      onConfirm={() => navigate(`${BOOKINGS_PATH}/${booking.id}/edit`)}
    />
  );
}
