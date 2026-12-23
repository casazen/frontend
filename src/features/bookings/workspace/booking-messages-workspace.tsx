import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { PlainSection } from '@/components/shared/calm';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { FROM_DESKTOP_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useScheduledMessages } from '@/queries/use-scheduled-messages';
import type { Booking } from '@/types';
import { BookingMessagesSection } from '../components/booking-messages-section';
import { BookingScheduledMessages } from '../components/booking-scheduled-messages';

interface BookingMessagesWorkspaceProps {
  booking: Booking;
  canWrite: boolean;
}

/** The conversation with, beside it, what the routines will send: on a computer a column, on a smaller screen a panel from the bottom. */
export function BookingMessagesWorkspace({ booking, canWrite }: BookingMessagesWorkspaceProps) {
  const { t } = useTranslation();
  const desktop = useMediaQuery(FROM_DESKTOP_QUERY);
  const [params] = useSearchParams();
  const [open, setOpen] = useState(() => params.get('focus') === 'scheduled');
  const scheduled = useScheduledMessages(booking.id, !desktop);
  const count = scheduled.data?.length;
  const conversation = <BookingMessagesSection booking={booking} expanded />;

  return (
    <div className="flex min-w-0 flex-col gap-6 lg:min-h-0 lg:flex-1 lg:flex-row">
      {desktop ? (
        <PlainSection title={t('booking.messages.title')} className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
          {conversation}
        </PlainSection>
      ) : (
        <PlainSection
          title={t('booking.messages.title')}
          actionLabel={count === undefined ? t('bookingWorkspace.messages.scheduledShort') : t('bookingWorkspace.messages.scheduled', { count })}
          onAction={() => setOpen(true)}
          actionTestId="booking-scheduled-open"
        >
          {conversation}
        </PlainSection>
      )}
      {desktop ? (
        <aside className="min-w-0 lg:w-[24rem] lg:shrink-0 lg:overflow-y-auto" aria-label={t('booking.scheduledMessages.title')} data-testid="booking-scheduled-aside" data-guide="scheduled-messages">
          <BookingScheduledMessages booking={booking} canWrite={canWrite} />
        </aside>
      ) : (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto" data-testid="booking-scheduled-sheet" data-guide="scheduled-messages">
            <SheetTitle className="sr-only">{t('booking.scheduledMessages.title')}</SheetTitle>
            <SheetDescription className="sr-only">{t('bookingWorkspace.messages.scheduledHint')}</SheetDescription>
            <BookingScheduledMessages booking={booking} canWrite={canWrite} />
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
