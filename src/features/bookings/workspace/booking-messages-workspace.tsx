import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Clock, UserRound } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { FROM_DESKTOP_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useScheduledMessages } from '@/queries/use-scheduled-messages';
import type { Booking } from '@/types';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { formatPhone } from '@/lib/phone-format';
import { FACT_LINK } from '../components/booking-facts';
import { DetailRow, DetailRows } from '../components/detail-rows';
import { BookingScheduledMessages } from '../components/booking-scheduled-messages';
import { useGuestPortalLink } from '../lib/use-guest-portal-link';
import { BookingConversation } from './booking-conversation';

interface BookingMessagesWorkspaceProps {
  booking: Booking;
  canWrite: boolean;
  withScheduled: boolean;
}

/** The conversation with, beside it, what the routines will send: on a computer a column, on a smaller screen a panel from the bottom. */
export function BookingMessagesWorkspace({ booking, canWrite, withScheduled }: BookingMessagesWorkspaceProps) {
  const { t } = useTranslation();
  const desktop = useMediaQuery(FROM_DESKTOP_QUERY);
  const [params] = useSearchParams();
  const [open, setOpen] = useState(() => params.get('focus') === 'scheduled');
  const scheduled = useScheduledMessages(booking.id, withScheduled && !desktop);
  const count = scheduled.data?.length;

  return (
    <div className="flex min-w-0 flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row lg:gap-6">
      <BookingConversation booking={booking} canWrite={canWrite}
        aside={desktop || !withScheduled ? null : (
          <Button variant="outline" size="sm" className="max-md:min-h-11" onClick={() => setOpen(true)} data-testid="booking-scheduled-open">
            <Clock aria-hidden="true" className="size-4" />
            {count === undefined ? t('bookingWorkspace.messages.scheduledShort') : t('bookingWorkspace.messages.scheduled', { count })}
          </Button>
        )} />
      {desktop ? (
        <aside className="min-w-0 space-y-5 lg:w-[26.375rem] lg:shrink-0 lg:overflow-y-auto" aria-label={t('booking.scheduledMessages.title')} data-testid="booking-scheduled-aside" data-guide="scheduled-messages">
          {withScheduled ? <BookingScheduledMessages booking={booking} canWrite={canWrite} /> : null}
          <GuestContactCard booking={booking} />
        </aside>
      ) : withScheduled ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" data-testid="booking-scheduled-sheet" data-guide="scheduled-messages">
            <SheetTitle className="border-b px-4 pb-3 pe-14 text-xs uppercase tracking-wide text-foreground/70">{t('bookingWorkspace.messages.scheduledAndGuest')}</SheetTitle>
            <SheetDescription className="sr-only">{t('bookingWorkspace.messages.scheduledHint')}</SheetDescription>
            <div className="min-h-0 space-y-4 overflow-y-auto p-4">
              <BookingScheduledMessages booking={booking} canWrite={canWrite} />
              <GuestContactCard booking={booking} />
            </div>
            <div className="border-t px-4 py-2.5">
              <SheetClose asChild><Button variant="outline" className="h-12 w-full">{t('shared.close')}</Button></SheetClose>
            </div>
          </SheetContent>
        </Sheet>
      ) : null}
    </div>
  );
}

function languageName(language: string, locale: string): string {
  try {
    const name = new Intl.DisplayNames([locale], { type: 'language' }).of(language) ?? language;
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  } catch {
    return language;
  }
}

function GuestContactCard({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const { guest, guestLanguage } = booking;
  if (!guest?.email && !guest?.phone && !guestLanguage) return null;
  return (
    <InfoCard divided icon={UserRound} title={t('bookingWorkspace.messages.guest')} data-testid="booking-messages-guest">
      <DetailRows>
        {guestLanguage ? <DetailRow label={t('bookingWorkspace.messages.language')}>{languageName(guestLanguage.language, i18n.language)}</DetailRow> : null}
        {guest?.email ? <DetailRow label={t('bookingWorkspace.messages.email')}><a href={`mailto:${guest.email}`} className={FACT_LINK}>{guest.email}</a></DetailRow> : null}
        {guest?.phone ? <DetailRow label={t('bookingWorkspace.messages.phone')}><a href={`tel:${guest.phone}`}>{formatPhone(guest.phone)}</a></DetailRow> : null}
        {flags.guestPortal ? <PortalPreviewRow bookingId={booking.id} /> : null}
      </DetailRows>
    </InfoCard>
  );
}

function PortalPreviewRow({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const { link } = useGuestPortalLink(bookingId);
  if (!link.data?.url) return null;
  return (
    <DetailRow label={t('bookingWorkspace.messages.portal')}>
      <a href={new URL(link.data.url, window.location.origin).href} target="_blank" rel="noreferrer" className={FACT_LINK}>{t('guestPortal.host.preview')}</a>
    </DetailRow>
  );
}
