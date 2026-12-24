import { isAxiosError } from 'axios';
import { BellRing, Loader2, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { getHttpStatus, getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { copyTextToClipboard } from '@/lib/utils';
import { useRemindPayment } from '@/queries/use-booking-workspace';
import { useCreatePaymentLink } from '@/queries/use-bookings';

interface ReceivableActionProps {
  bookingId: string;
  guestName: string;
  onDone?: () => void;
}

export function RemindPaymentButton({ bookingId, guestName, onDone }: ReceivableActionProps) {
  const { t } = useTranslation();
  const remind = useRemindPayment(bookingId);
  const send = async () => {
    try {
      await remind.mutateAsync();
      toast.success(t('stayJourney.panel.payment.reminded'));
      onDone?.();
    } catch (failure) {
      const code = isAxiosError(failure) ? getProblemCode(failure.response?.data) : undefined;
      if (getHttpStatus(failure) === 429 && (code === undefined || code === 'payment_reminder_too_soon')) toast.warning(t('apiErrors.codes.paymentReminderTooSoon'));
      else toast.error(getProblemMessage(failure, t) ?? t('stayJourney.panel.payment.remindFailed'));
    }
  };
  return (
    <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" disabled={remind.isPending} onClick={() => void send()}
      aria-label={t('payment.receivables.actions.remindFor', { name: guestName })} data-testid={`receivable-remind-${bookingId}`}>
      {remind.isPending ? <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <BellRing aria-hidden="true" />}
      {t('payment.receivables.actions.remind')}
    </Button>
  );
}

export function SendPaymentLinkButton({ bookingId, guestName, onDone }: ReceivableActionProps) {
  const { t } = useTranslation();
  const link = useCreatePaymentLink();
  const send = () =>
    link.mutate(bookingId, {
      onSuccess: (made) => {
        onDone?.();
        if (made.emailSent) {
          toast.success(t('booking.create.done.paymentLink.sent'));
          return;
        }
        // The link is a credential given this once: the host copies it from the notice, nothing keeps it.
        toast.warning(t('booking.create.done.paymentLink.notEmailed'), {
          action: { label: t('booking.create.done.paymentLink.copy'), onClick: () => void copyTextToClipboard(made.paymentLinkUrl).catch(() => toast.error(t('booking.create.done.paymentLink.copyFailed'))) },
        });
      },
      onError: (failure) => toast.error(getProblemMessage(failure, t) ?? t('booking.create.done.paymentLink.sendFailed')),
    });
  return (
    <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" disabled={link.isPending} onClick={send}
      aria-label={t('payment.receivables.actions.sendLinkFor', { name: guestName })} data-testid={`receivable-send-link-${bookingId}`}>
      {link.isPending ? <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Send aria-hidden="true" />}
      {t('payment.receivables.actions.sendLink')}
    </Button>
  );
}
