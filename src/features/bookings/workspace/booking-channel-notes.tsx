import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { StatusPill } from '@/components/shared/status/status-pill';
import { formatDate } from '@/lib/utils';
import type { Booking } from '@/types';
import { bookingSourceName } from '../lib/ota-stay';

/** What the channel wrote, read-only: the notes of the team live in «Note e documenti», per audience. */
export function BookingChannelNotes({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  if (!booking.channelNotes) return null;
  const channel = bookingSourceName(booking, t);
  return (
    <InfoCard divided icon={Lock} tone="muted" title={t('bookingWorkspace.channelNotes.title')} data-testid="booking-channel-notes"
      status={<StatusPill tone="neutral">{t('bookingWorkspace.channelNotes.readOnly')}</StatusPill>}>
      <p className="whitespace-pre-line break-words text-sm">{booking.channelNotes}</p>
      <p className="text-[0.8125rem] text-muted-foreground">
        {channel ? t('bookingWorkspace.channelNotes.from', { channel, date: formatDate(booking.createdAt) }) : t('bookingWorkspace.channelNotes.fromGuest')}{' '}
        <Trans i18nKey="bookingWorkspace.channelNotes.teamNotes" components={{ notes: <Link to="?tab=notes" className="font-medium text-primary-text underline underline-offset-2 hover:no-underline" /> }} />
      </p>
    </InfoCard>
  );
}

export function BookingReceivedNotes({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const { channelNotes, specialRequests } = booking;
  if (!channelNotes && !specialRequests) return null;
  const notes = [
    { from: t('bookingWorkspace.channelNotes.by', { channel: bookingSourceName(booking, t) }), text: channelNotes },
    { from: t('bookingWorkspace.channelNotes.fromGuest'), text: specialRequests },
  ].filter((note) => note.text);
  return (
    <InfoCard divided title={t(channelNotes ? 'bookingWorkspace.channelNotes.receivedTitle' : 'booking.detail.specialRequests')} data-testid="booking-received-notes">
      <p className="text-xs text-muted-foreground">{t(channelNotes ? 'bookingWorkspace.channelNotes.receivedHint' : 'bookingWorkspace.channelNotes.guestHint')}</p>
      <ul className="divide-y divide-[var(--stone-100)] text-sm">
        {notes.map(({ from, text }) => (
          <li key={from} className="py-3 first:pt-0 last:pb-0">
            <p className="font-semibold">{from}</p>
            <p className="mt-0.5 whitespace-pre-line break-words text-[0.8125rem] text-foreground/75">«{text}»</p>
          </li>
        ))}
      </ul>
    </InfoCard>
  );
}
