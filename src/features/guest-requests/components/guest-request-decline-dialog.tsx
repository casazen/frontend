import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { guestRequestFailure, useDeclineGuestExtraRequest } from '@/queries/use-guest-extra-requests';
import { GUEST_EXTRA_DECLINE_REASONS, type GuestExtraDeclineReason, type GuestExtraRequest } from '@/types/guest-extra-request.types';
import { priceOf, titleOf } from '../guest-request-model';

export const DECLINE_MESSAGE_MAX_LENGTH = 500;

const REASON_TEXTS: Record<GuestExtraDeclineReason, { labelKey: string }> = {
  Date: { labelKey: 'guestRequests.decline.reasons.Date' },
  NotReady: { labelKey: 'guestRequests.decline.reasons.NotReady' },
  Other: { labelKey: 'guestRequests.decline.reasons.Other' },
};

interface GuestRequestDeclineDialogProps {
  request: GuestExtraRequest | null;
  onClose: () => void;
}

export function GuestRequestDeclineDialog({ request, onClose }: GuestRequestDeclineDialogProps) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      {request ? <DeclineBody key={request.id} request={request} onClose={onClose} /> : null}
    </Dialog>
  );
}

function DeclineBody({ request, onClose }: { request: GuestExtraRequest; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const decline = useDeclineGuestExtraRequest();
  const [reason, setReason] = useState<GuestExtraDeclineReason>('Date');
  const [message, setMessage] = useState('');
  const messageId = useId();
  const name = request.guestFirstName || request.guestName;

  const confirm = () => {
    const text = message.trim();
    decline.mutate(
      { id: request.id, bookingId: request.bookingId, reason, message: text || undefined },
      {
        onSuccess: onClose,
        onError: (error) => {
          if (guestRequestFailure(error) === 'unavailable') onClose();
        },
      },
    );
  };

  return (
    <DialogContent data-testid="guest-request-decline-dialog" className="max-w-[460px] gap-3.5 bg-card text-sm sm:rounded-[14px]">
      <DialogHeader>
        <DialogTitle className="font-display text-[22px] font-semibold">{t('guestRequests.decline.title', { name })}</DialogTitle>
        <DialogDescription className="text-sm leading-normal text-foreground/75">
          {t('guestRequests.decline.description', { what: `${titleOf(request, t)} · ${priceOf(request, i18n.language, t)}` })}
        </DialogDescription>
      </DialogHeader>
      <fieldset className="m-0 grid gap-2 border-0 p-0" disabled={decline.isPending}>
        <legend className="mb-1.5 font-bold">{t('guestRequests.decline.reasonLegend')}</legend>
        {GUEST_EXTRA_DECLINE_REASONS.map((value) => (
          <label
            key={value}
            className={cn(
              'flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-lg border bg-card px-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
              reason === value ? 'min-h-11 border-2 border-[var(--ink-700)] bg-[var(--salvia-100)]' : 'border-border',
            )}
          >
            <input
              type="radio"
              name={`${messageId}-reason`}
              value={value}
              checked={reason === value}
              onChange={() => setReason(value)}
              className="size-4 accent-[var(--ink-700)]"
            />
            {t(REASON_TEXTS[value].labelKey)}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-1.5">
        <label htmlFor={messageId} className="flex flex-col font-semibold">
          {t('guestRequests.decline.messageLabel')}
          <span className="font-normal text-muted-foreground">{t('guestRequests.decline.optional')}</span>
        </label>
        <Textarea
          id={messageId}
          rows={3}
          value={message}
          maxLength={DECLINE_MESSAGE_MAX_LENGTH}
          placeholder={t('guestRequests.decline.messagePlaceholder')}
          disabled={decline.isPending}
          onChange={(event) => setMessage(event.target.value)}
          className="resize-y text-sm"
        />
      </div>
      <DialogFooter className="flex-wrap gap-2.5 sm:gap-2.5">
        <Button type="button" variant="outline" className="min-h-11 px-[18px] font-semibold" onClick={onClose} disabled={decline.isPending}>
          {t('guestRequests.decline.cancel')}
        </Button>
        <Button type="button" variant="destructive" className="min-h-11 px-[18px] font-bold" onClick={confirm} loading={decline.isPending} data-testid="guest-request-decline-confirm">
          {t('guestRequests.decline.confirm')}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
