import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CreditCard, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getProblemMessage } from '@/lib/api-errors';
import { formatCurrency } from '@/lib/utils';
import { usePaymentRecovery, useRecoverPayment } from '@/queries/use-payments';
import type { Payment, PaymentRecoveryRequest, RecoveryAction } from '@/types/payment.types';

interface Confirmation {
  action: RecoveryAction;
  description: string;
  label: string;
  request: PaymentRecoveryRequest;
}

export function PaymentRecovery({ payment }: { payment: Payment }) {
  const { t, i18n } = useTranslation();
  const options = usePaymentRecovery(payment.id);
  const mutation = useRecoverPayment(payment.id);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const data = options.data;
  const card = data?.card;
  const cardLabel = card ? `${card.brand.toUpperCase()} •••• ${card.last4}` : '';

  function open(action: RecoveryAction) {
    if (!data) return;
    const amount = formatCurrency(payment.amount, data.currency, i18n.language);
    const description = action === 'charge'
      ? t('payment.recovery.confirmCharge', { amount, card: cardLabel })
      : t(data.reminder === 'link' ? 'payment.recovery.confirmLink' : 'payment.recovery.confirmOffline',
          { amount, email: data.recipient });
    mutation.reset();
    setConfirmation({
      action, description,
      label: action === 'charge' ? t('payment.recovery.chargeAmount', { amount }) : t('payment.recovery.remind'),
      request: { amount: payment.amount, currency: data.currency, requestId: crypto.randomUUID(),
        lastReminderQueuedAt: data.lastReminderQueuedAt,
        ...(action === 'charge' ? { cardReference: card?.reference } : { recipient: data.recipient ?? undefined }) },
    });
  }

  function submit() {
    if (!confirmation || mutation.isPending) return;
    mutation.mutate(confirmation, {
      onSuccess: ({ outcome }) => {
        setConfirmation(null);
        const message = t(`payment.recovery.outcomes.${outcome}`);
        if (outcome === 'guestRequired' || outcome === 'canceled') toast.warning(message);
        else toast.success(message);
      },
    });
  }

  const reminderText = !data?.reminder ? 'unavailableReminder' : !data.recipient ? 'missingEmail'
    : data.reminder === 'link' ? 'linkHint' : 'offlineHint';
  return (
    <section className="mt-6 border-t pt-5" aria-labelledby="recovery-title">
      <h2 id="recovery-title" className="text-xl font-semibold tracking-tight">{t('payment.recovery.title')}</h2>
      {options.isLoading && <p role="status" className="mt-4 text-sm text-muted-foreground">{t('payment.recovery.loading')}</p>}
      {options.isError && <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        {t('payment.recovery.loadError')}
        <Button variant="outline" onClick={() => options.refetch()}>{t('payment.recovery.retry')}</Button>
      </div>}
      {data && !options.isError && <div className="mt-2 divide-y">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
          <Mail aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1 basis-52">
            <h3 className="font-semibold">{t('payment.recovery.reminderTitle')}</h3>
            <p className="text-sm text-muted-foreground">{t(`payment.recovery.${reminderText}`)}</p>
          </div>
          <Button className="min-h-11 max-sm:w-full" disabled={!data.reminder || !data.recipient} onClick={() => open('reminder')}>
            {t('payment.recovery.remind')}
          </Button>
        </div>
        {(payment.method === 'CreditCard' || card || data.cardCheckFailed) && <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pt-4">
          <CreditCard aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1 basis-52">
            <h3 className="font-semibold">{t('payment.recovery.cardTitle')}</h3>
            <p className="text-sm text-muted-foreground">{cardLabel || t(data.cardCheckFailed ? 'payment.recovery.cardCheckFailed' : 'payment.recovery.noCard')}</p>
          </div>
          {data.cardCheckFailed ? <Button variant="outline" onClick={() => options.refetch()}>{t('payment.recovery.retry')}</Button>
            : <Button variant="outline" className="min-h-11 max-sm:w-full" disabled={!card} onClick={() => open('charge')}>
                {t('payment.recovery.charge')}
              </Button>}
        </div>}
      </div>}
      <Dialog open={confirmation !== null} onOpenChange={open => { if (!open && !mutation.isPending) setConfirmation(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t(confirmation?.action === 'charge' ? 'payment.recovery.charge' : 'payment.recovery.reminderTitle')}</DialogTitle>
            <DialogDescription className="break-words">{confirmation?.description}</DialogDescription>
          </DialogHeader>
          {mutation.isError && <p role="alert" className="text-sm text-destructive">
            {getProblemMessage(mutation.error, t) ?? t('payment.recovery.actionError')}
          </p>}
          <DialogFooter>
            <Button className="min-h-11" variant="outline" disabled={mutation.isPending} onClick={() => setConfirmation(null)}>
              {t('common.cancel')}
            </Button>
            <Button className="min-h-11" loading={mutation.isPending} onClick={submit}>{confirmation?.label}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
