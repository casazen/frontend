import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { Eye, Lock } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { StatusPill } from '@/components/shared/status/status-pill';
import type { Booking } from '@/types';
import { bookingSourceName } from '../lib/ota-stay';

/** What the channel wrote, read-only: the notes of the team live in «Note e documenti», per audience. */
export function BookingChannelNotes({ booking, inNotesTab = false }: { booking: Booking; inNotesTab?: boolean }) {
  const { t } = useTranslation();
  if (!booking.channelNotes) return null;
  const channel = bookingSourceName(booking, t);
  return (
    <InfoCard divided icon={Lock} title={t('bookingWorkspace.channelNotes.title')} data-testid="booking-channel-notes"
      status={<StatusPill tone="neutral" icon={Eye}>{t('bookingWorkspace.channelNotes.readOnly')}</StatusPill>}>
      <p className="whitespace-pre-line break-words text-sm">{booking.channelNotes}</p>
      <p className="text-[0.8125rem] text-muted-foreground">
        {channel ? t('bookingWorkspace.channelNotes.from', { channel }) : t('bookingWorkspace.channelNotes.fromGuest')}
        {inNotesTab ? null : (
          <>
            {' '}
            <Trans i18nKey="bookingWorkspace.channelNotes.teamNotes" components={{ notes: <Link to="?tab=notes" className="font-medium text-primary-text underline underline-offset-2 hover:no-underline" /> }} />
          </>
        )}
      </p>
    </InfoCard>
  );
}
