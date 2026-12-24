import { useTranslation } from 'react-i18next';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/shared/error-state';
import { StayGuestsEdit } from '@/features/alloggiati/components/stay-guests-edit-dialog';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useAlloggiatiGuestSummary } from '@/queries/use-alloggiati';
import type { CheckInInvite } from './use-checkin-invite';

interface GuestFormPanelProps {
  bookingId: string;
  position: number;
  heading: string;
  invite: CheckInInvite;
  onClose: () => void;
}

/** The record of one guest, under the list of the stay; on a phone it takes the whole screen. */
export function GuestFormPanel({ bookingId, position, heading, invite, onClose }: GuestFormPanelProps) {
  const { t } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  // The documents of the guests: read when the form opens, let go when it closes.
  const summary = useAlloggiatiGuestSummary(bookingId, { gcTime: 0 });
  const form = summary.isError ? (
    <ErrorState title={t('alloggiati.guestSummary.error')} error={summary.error} onRetry={() => void summary.refetch()} />
  ) : !summary.data ? <Skeleton className="h-48 w-full" /> : (
    <StayGuestsEdit key={position} bookingId={bookingId} summary={summary.data} onDone={onClose} focus={{
      position,
      heading: phone ? t('bookingWorkspace.guestSlots.typeBelow') : heading,
      actions: invite.remind && (
        <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11 max-md:grow" disabled={invite.busy} onClick={invite.remind} data-testid="booking-guest-form-ask">
          <Send aria-hidden="true" className="size-4" />{t('bookingWorkspace.guestSlots.askGuest')}
        </Button>
      ),
    }} />
  );

  if (phone) {
    return (
      <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
        <DialogContent className="top-0 left-0 flex h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-4 overflow-y-auto rounded-none" data-testid="booking-guest-form">
          <DialogHeader>
            <DialogTitle>{heading}</DialogTitle>
            <DialogDescription className="sr-only">{t('alloggiati.editGuests.description')}</DialogDescription>
          </DialogHeader>
          {form}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <section aria-label={heading} className="rounded-lg border border-s-4 border-s-warning bg-card px-5 py-4" data-testid="booking-guest-form">
      {form}
    </section>
  );
}
