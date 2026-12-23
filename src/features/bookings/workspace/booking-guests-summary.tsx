import { useTranslation } from 'react-i18next';
import { Mail, Phone, ShieldCheck, Smartphone, UsersRound } from 'lucide-react';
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

interface BookingGuestsSummaryProps {
  booking: Booking;
  guestName: string;
  slotsOn: boolean;
  onOpenCheckIn?: () => void;
  onOpenAlloggiati?: () => void;
}

/** Where the guests of the stay stand, before the row of each of them: the online check-in, the communication to the police, who is expected and how to reach the holder. */
export function BookingGuestsSummary({ booking, guestName, slotsOn, onOpenCheckIn, onOpenAlloggiati }: BookingGuestsSummaryProps) {
  const { t, i18n } = useTranslation();
  const compliance = useCommercialModule('compliance');
  const slots = useBookingGuestSlots(booking.id, slotsOn).data;
  const alloggiati = useAlloggiatiStatus(booking.id, compliance && Boolean(onOpenAlloggiati)).data;
  const italian = alloggiati && (alloggiati.guestNotification ?? 'Alloggiati') === 'Alloggiati';
  const channel = bookingSourceName(booking, t);
  const expected = slots?.slots.length ?? 0;
  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 gap-4 @2xl:grid-cols-2 @4xl:auto-cols-fr @4xl:grid-flow-col @4xl:grid-cols-none">
        {slots && expected > 0 && (
          <SummaryCard icon={Smartphone} title={t('booking.detailPage.checkInOnline')} testId="booking-guests-checkin">
            <p className="text-base font-semibold">{t('bookingWorkspace.guests.checkInDone', { complete: slots.complete, count: expected })}</p>
            <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
              <div className={slots.complete === expected ? 'h-full rounded-full bg-success' : 'h-full rounded-full bg-warning'} style={{ width: `${Math.round((slots.complete / expected) * 100)}%` }} />
            </div>
            {onOpenCheckIn && <JumpButton onClick={onOpenCheckIn}>{t('bookingWorkspace.guests.openCheckInLink')}</JumpButton>}
          </SummaryCard>
        )}
        {italian && onOpenAlloggiati && (
          <SummaryCard icon={ShieldCheck} title={t('booking.detailPage.alloggiatiWeb')} testId="booking-guests-alloggiati">
            <p className="text-base font-semibold">{getAlloggiatiStatusLabel(alloggiati.status, t)}</p>
            {!alloggiati.reportedAt && alloggiati.deadlineAt && (
              <p className={alloggiati.isOverdue ? 'text-danger-foreground' : 'text-muted-foreground'}>{t('bookingWorkspace.guests.alloggiatiDue', { date: formatRomeDateTime(alloggiati.deadlineAt, i18n.language) })}</p>
            )}
            <JumpButton onClick={onOpenAlloggiati}>{t('bookingWorkspace.guests.openAlloggiati')}</JumpButton>
          </SummaryCard>
        )}
        <SummaryCard icon={UsersRound} title={t('bookingWorkspace.guests.expected')} testId="booking-guests-summary">
          <p className="text-base font-semibold">{bookingGuestsText(booking, t)}</p>
          {channel && <p className="text-muted-foreground">{t('bookingWorkspace.guests.from', { channel })}</p>}
          <div className="min-w-0 text-[0.8125rem]">
            <p><span className="text-muted-foreground">{t('bookingWorkspace.guests.holder')}:</span> <span className="font-medium">{guestName}</span></p>
            {booking.guest?.email && <a className="flex min-h-8 items-center gap-1.5 break-all text-primary-text hover:underline pointer-coarse:min-h-11" href={`mailto:${booking.guest.email}`}><Mail aria-hidden="true" className="size-4 shrink-0" />{booking.guest.email}</a>}
            {booking.guest?.phone && <a className="flex min-h-8 items-center gap-1.5 text-primary-text hover:underline pointer-coarse:min-h-11" href={`tel:${booking.guest.phone}`}><Phone aria-hidden="true" className="size-4 shrink-0" />{booking.guest.phone}</a>}
          </div>
        </SummaryCard>
      </div>
    </div>
  );
}

function JumpButton({ onClick, children }: { onClick: () => void; children: string }) {
  return <Button type="button" size="sm" variant="outline" className="mt-auto w-fit pointer-coarse:min-h-11" onClick={onClick}>{children}</Button>;
}
