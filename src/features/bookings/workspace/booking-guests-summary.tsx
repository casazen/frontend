import { useTranslation } from 'react-i18next';
import { Clock, Copy, Send } from 'lucide-react';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { getAlloggiatiStatusLabel } from '@/lib/i18n-labels';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAlloggiatiStatus } from '@/queries/use-alloggiati';
import { useBookingGuestSlots } from '@/queries/use-booking-workspace';
import type { Booking } from '@/types';
import { SummaryCard } from '../components/summary-card';
import { bookingGuestsText } from '../lib/booking-guests';
import { bookingSourceName } from '../lib/ota-stay';
import { useCheckInInvite } from './guests/use-checkin-invite';

interface BookingGuestsSummaryProps {
  booking: Booking;
  slotsOn: boolean;
  canInvite: boolean;
  onOpenCheckIn?: () => void;
  onOpenAlloggiati?: () => void;
}

/** Where the guests of the stay stand, before the row of each of them: the online check-in, the communication to the police and who is expected. */
export function BookingGuestsSummary({ booking, slotsOn, canInvite, onOpenCheckIn, onOpenAlloggiati }: BookingGuestsSummaryProps) {
  const { t, i18n } = useTranslation();
  const compliance = useCommercialModule('compliance');
  const slots = useBookingGuestSlots(booking.id, slotsOn).data;
  const alloggiati = useAlloggiatiStatus(booking.id, compliance && Boolean(onOpenAlloggiati)).data;
  const invite = useCheckInInvite(booking.id, canInvite && slotsOn);
  const italian = alloggiati && (alloggiati.guestNotification ?? 'Alloggiati') === 'Alloggiati';
  const channel = bookingSourceName(booking, t);
  const expected = slots?.slots.length ?? 0;
  const pending = italian && (alloggiati.status === 'DaInviare' || alloggiati.status === 'DaInviareManualmente');
  const waiting = slots ? expected - slots.complete : 0;
  const moment = (instant: string) => formatRomeDateTime(instant, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', '').replace(/ alle(?: ore)? /, ', ');
  const toSendBy = pending && alloggiati.deadlineAt ? moment(alloggiati.deadlineAt) : null;

  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 gap-4 @2xl:grid-cols-2 @4xl:auto-cols-fr @4xl:grid-flow-col @4xl:grid-cols-none">
        {slots && expected > 0 && (
          <SummaryCard title={t('booking.detailPage.checkInOnline')} testId="booking-guests-checkin"
            value={t('bookingWorkspace.guests.checkInDone', { complete: slots.complete, count: expected })}>
            <div aria-hidden="true" className="mt-1 h-2 max-sm:hidden overflow-hidden rounded-full bg-muted">
              <div className={slots.complete === expected ? 'h-full bg-success' : 'h-full bg-warning'} style={{ width: `${Math.round((slots.complete / expected) * 100)}%` }} />
            </div>
            {waiting > 0 && (invite.remind || invite.copyLink) ? (
              <div className="mt-1 flex flex-wrap gap-2">
                {invite.remind && <Button type="button" size="sm" className="pointer-coarse:min-h-11 max-sm:min-h-11 max-sm:grow max-sm:border max-sm:border-[color:var(--stone-400)] max-sm:bg-background max-sm:text-foreground max-sm:hover:bg-accent" loading={invite.busy} onClick={invite.remind} data-testid="booking-guests-remind"><Send aria-hidden="true" className="size-4 sm:hidden" />{t('bookingWorkspace.guests.remind')}</Button>}
                {invite.copyLink && <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11 max-sm:min-h-11 max-sm:grow" onClick={invite.copyLink} data-testid="booking-guests-copy-link"><Copy aria-hidden="true" className="size-4" />{t('checkin.copyLink')}</Button>}
              </div>
            ) : onOpenCheckIn && <JumpButton onClick={onOpenCheckIn}>{t('bookingWorkspace.guests.openCheckInLink')}</JumpButton>}
          </SummaryCard>
        )}
        {italian && onOpenAlloggiati && (
          <SummaryCard title={t('booking.detailPage.alloggiatiWeb')} testId="booking-guests-alloggiati"
            value={toSendBy ? (
              <>
                <span className={alloggiati.isOverdue ? 'text-danger-foreground max-sm:hidden' : 'max-sm:hidden'}>{t('bookingWorkspace.guests.alloggiatiToSend', { date: toSendBy })}</span>
                <StatusPill tone={alloggiati.isOverdue ? 'danger' : 'warning'} icon={Clock} className="sm:hidden">{t('bookingWorkspace.guests.toSend')}</StatusPill>
              </>
            ) : getAlloggiatiStatusLabel(alloggiati.status, t)}>
            <p className="text-[0.8125rem] text-foreground/70">
              {toSendBy && <strong className="font-semibold text-foreground sm:hidden">{t('bookingWorkspace.guests.sendBy', { date: toSendBy })} </strong>}
              {pending && slots && [
                slots.complete > 0 ? t('bookingWorkspace.guests.recordsReady', { count: slots.complete }) : '',
                waiting > 0 ? t(slots.complete > 0 ? 'bookingWorkspace.guests.recordsWaiting' : 'bookingWorkspace.guests.recordsAllWaiting', { count: waiting }) : '',
              ].filter(Boolean).join(', ').concat('. ')}
              {pending && alloggiati.directSubmission && `${t('bookingWorkspace.guests.alloggiatiAutomatic')} `}
              <button type="button" onClick={onOpenAlloggiati} className="rounded-sm font-medium text-primary-text underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:py-2">{t('bookingWorkspace.guests.openAlloggiati')}</button>
            </p>
          </SummaryCard>
        )}
        <SummaryCard title={t('bookingWorkspace.guests.expected')} testId="booking-guests-summary" value={bookingGuestsText(booking, t)}>
          <p className="text-[0.8125rem] text-foreground/70">{[channel && t('bookingWorkspace.guests.from', { channel }), t('bookingWorkspace.guests.slotsFollow')].filter(Boolean).join(' ')}</p>
        </SummaryCard>
      </div>
    </div>
  );
}

function JumpButton({ onClick, children }: { onClick: () => void; children: string }) {
  return <Button type="button" size="sm" variant="outline" className="mt-1 w-fit pointer-coarse:min-h-11" onClick={onClick}>{children}</Button>;
}
