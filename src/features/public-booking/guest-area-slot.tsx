import { Fragment, type ReactNode } from 'react';
import type { GuestBookingDetails, GuestSession } from '@/types';
import { GuestAccessCodeSection } from './guest-access-code-section';
import { GuestCancellationSection } from './guest-cancellation-section';
import { GuestMarketingSection } from './guest-marketing-section';
import { GuestMessagesSection } from './guest-messages-section';

interface GuestAreaContext {
  session: GuestSession;
  booking: GuestBookingDetails;
}

interface GuestAreaSection {
  id: string;
  place: 'main' | 'side';
  render: (context: GuestAreaContext) => ReactNode;
}

const guestAreaSections: readonly GuestAreaSection[] = [
  { id: 'access-code', place: 'main', render: ({ session, booking }) => booking.checkIn.status === 'Completed'
    ? <GuestAccessCodeSection key={booking.bookingCode} session={session} bookingCode={booking.bookingCode} />
    : null },
  { id: 'messages', place: 'main', render: ({ session, booking }) => <GuestMessagesSection session={session} booking={booking} /> },
  { id: 'marketing', place: 'main', render: ({ session, booking }) => <GuestMarketingSection session={session} booking={booking} /> },
  { id: 'cancellation', place: 'side', render: ({ session, booking }) => <GuestCancellationSection session={session} booking={booking} /> },
];

export function GuestAreaSlot({ session, booking, place }: GuestAreaContext & Pick<GuestAreaSection, 'place'>) {
  return (
    <>
      {guestAreaSections.filter((section) => section.place === place).map((section) => (
        <Fragment key={section.id}>{section.render({ session, booking })}</Fragment>
      ))}
    </>
  );
}
