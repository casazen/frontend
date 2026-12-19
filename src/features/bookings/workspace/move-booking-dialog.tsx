import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { addDays, isStayDate, nightsBetween } from '@/lib/stay-dates';
import type { Booking } from '@/types';
import { stayDateOf } from '../lib/booking-price';
import { BOOKINGS_PATH } from '../lib/booking-list-query';
import { bookingOriginName } from '../lib/ota-stay';

function moveEditPath(bookingId: string, checkIn: string, checkOut: string): string {
  return `${BOOKINGS_PATH}/${bookingId}/edit?${new URLSearchParams({ checkIn, checkOut })}`;
}

/**
 * The new dates are only proposed here: the edit of the booking shows what they do to the price and to the money already collected before anything is saved.
 * Moving to another unit waits for the API (`plannerDragMove`), so the unit is shown and not chosen.
 */
export function MoveBookingDialog({ booking, open, onOpenChange }: { booking: Booking; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const channel = booking.changeOptions?.channel ? bookingOriginName(booking, t) : null;
  const originalIn = stayDateOf(booking.checkInDate);
  const originalOut = stayDateOf(booking.checkOutDate);
  const nights = Math.max(1, nightsBetween(originalIn, originalOut));
  const [checkIn, setCheckIn] = useState(originalIn);
  const [checkOut, setCheckOut] = useState(originalOut);
  const datesValid = isStayDate(checkIn) && isStayDate(checkOut) && checkOut > checkIn;
  const unit = [booking.propertyShortCode, booking.propertyName].filter(Boolean).join(' ');

  const changeOpen = (next: boolean) => {
    if (next) {
      setCheckIn(originalIn);
      setCheckOut(originalOut);
    }
    onOpenChange(next);
  };
  const moveArrival = (value: string) => {
    setCheckIn(value);
    if (isStayDate(value)) setCheckOut(addDays(value, nights));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!datesValid) return;
    navigate(moveEditPath(booking.id, checkIn, checkOut));
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent data-testid="move-booking-dialog">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t('bookingWorkspace.move.title')}</DialogTitle>
            <DialogDescription>{t('bookingWorkspace.move.description')}</DialogDescription>
          </DialogHeader>
          {unit ? <p className="text-sm"><span className="text-muted-foreground">{t('bookingWorkspace.move.unit')}</span> <strong className="font-semibold">{unit}</strong></p> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('booking.detail.checkIn')}>
              <Input type="date" value={checkIn} onChange={(event) => moveArrival(event.target.value)} data-testid="move-booking-check-in" />
            </Field>
            <Field label={t('booking.detail.checkOut')} error={isStayDate(checkIn) && isStayDate(checkOut) && checkOut <= checkIn ? t('booking.validation.checkOutDate.afterCheckIn') : undefined}>
              <Input type="date" value={checkOut} min={isStayDate(checkIn) ? addDays(checkIn, 1) : undefined} onChange={(event) => setCheckOut(event.target.value)} data-testid="move-booking-check-out" />
            </Field>
          </div>
          <p className="text-sm text-muted-foreground">{channel ? t('bookingWorkspace.move.channelWarning', { channel }) : t('bookingWorkspace.move.guestNotice')}</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => changeOpen(false)}>{t('common.cancel')}</Button>
            <Button type="submit" disabled={!datesValid} data-testid="move-booking-confirm">{t('bookingWorkspace.move.confirm')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
