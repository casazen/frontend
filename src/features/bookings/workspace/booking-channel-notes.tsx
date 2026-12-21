import { useTranslation } from 'react-i18next';
import type { Booking } from '@/types';
import { bookingOriginName } from '../lib/ota-stay';

/** What the channel or the guest wrote, read-only: the notes of the team live in «Note e documenti», per audience. */
export function BookingChannelNotes({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  if (!booking.channelNotes) return null;
  const channel = bookingOriginName(booking, t);
  return (
    <section className="rounded-xl border bg-card p-4 text-sm" data-testid="booking-channel-notes">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">{t('bookingWorkspace.channelNotes.title')}</h2>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{t('bookingWorkspace.channelNotes.readOnly')}</span>
      </div>
      <p className="mt-2 whitespace-pre-line break-words">{booking.channelNotes}</p>
      <p className="mt-2 text-xs text-muted-foreground">
        {channel ? t('bookingWorkspace.channelNotes.from', { channel }) : t('bookingWorkspace.channelNotes.fromGuest')}
      </p>
    </section>
  );
}
