import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { BellRing, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { getHttpStatus, getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useLastPaymentReminder, useRemindPayment } from '@/queries/use-booking-workspace';

const WHEN = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } as const;

/** «Sollecita»: the guest gets the payment link again by e-mail. The server allows one reminder every few hours, so the button waits for it. */
export function PaymentReminder({ bookingId }: { bookingId: string }) {
  const { t, i18n } = useTranslation();
  const last = useLastPaymentReminder(bookingId).data;
  const remind = useRemindPayment(bookingId);
  const [tooSoon, setTooSoon] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const waitUntil = last ? Date.parse(last.nextAllowedAt) : NaN;
  const waiting = Number.isFinite(waitUntil) && waitUntil > now;

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(waitUntil - now + 500, 2 ** 31 - 1));
    return () => window.clearTimeout(timer);
  }, [waiting, waitUntil, now]);

  const send = async () => {
    setTooSoon(false);
    try {
      await remind.mutateAsync();
      setNow(Date.now());
      toast.success(t('stayJourney.panel.payment.reminded'));
    } catch (failure) {
      const code = isAxiosError(failure) ? getProblemCode(failure.response?.data) : undefined;
      if (getHttpStatus(failure) === 429 && (code === undefined || code === 'payment_reminder_too_soon')) setTooSoon(true);
      else toast.error(getProblemMessage(failure, t) ?? t('stayJourney.panel.payment.remindFailed'));
    }
  };

  return (
    <div className="space-y-1" data-testid="task-payment-reminder">
      <Button type="button" variant="outline" className="min-h-11" disabled={waiting || tooSoon || remind.isPending} onClick={() => void send()} data-testid="task-payment-remind">
        {remind.isPending ? <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <BellRing aria-hidden="true" />}
        {t('stayJourney.panel.payment.remind')}
      </Button>
      {last && (
        <p className="text-xs text-muted-foreground" data-testid="task-payment-reminded-at">
          {t(waiting ? 'stayJourney.panel.payment.remindedWait' : 'stayJourney.panel.payment.remindedAt', {
            when: formatRomeDateTime(last.remindedAt, i18n.language, WHEN), next: formatRomeDateTime(last.nextAllowedAt, i18n.language, WHEN),
          })}
        </p>
      )}
      {tooSoon && <p role="status" className="text-xs text-warning-foreground" data-testid="task-payment-too-soon">{t('apiErrors.codes.paymentReminderTooSoon')}</p>}
    </div>
  );
}
