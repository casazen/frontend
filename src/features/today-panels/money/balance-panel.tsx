import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ChoiceCard } from '@/components/ui/choice-card';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { linkFailureOf } from '@/features/bookings/workspace/payment-link-failure';
import { stayDates, type WorkItem } from '@/features/dashboard/lib/work-model';
import { AutomationProposal } from '@/features/automation/automation-proposal';
import { canRecordPayment, newIdempotencyKey, RECORDABLE_METHODS } from '@/features/payments/lib/record-payment';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { formatCurrency } from '@/lib/utils';
import { todayInRome } from '@/lib/stay-dates';
import { useBookingMoney, useBookingPaymentLink } from '@/queries/use-booking-workspace';
import { useBooking } from '@/queries/use-bookings';
import { useCreatePayment } from '@/queries/use-payments';
import type { Booking } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelChoices, PanelFacts, PanelNote } from '../panel-parts';

export default function BalancePanel({ item }: { item: WorkItem }) {
  const bookingId = item.bookingId ?? '';
  const booking = useBooking(bookingId, { fresh: true });
  const money = useBookingMoney(bookingId, true, { refetchOnMount: 'always' });
  if (!booking.data || !money.data || !money.isFetchedAfterMount) {
    const failed = booking.isError || money.isError;
    return <PanelFrame loading={!failed} failed={failed && { onRetry: () => { void booking.refetch(); void money.refetch(); } }} />;
  }
  return <Balance item={item} booking={booking.data} money={money.data} />;
}

function Balance({ item, booking, money }: { item: WorkItem; booking: Booking; money: BookingMoney }) {
  const { t, i18n } = useTranslation();
  const { done } = usePanel();
  const action = usePanelAction();
  const directBooking = useCommercialModule('direct-booking');
  const create = useCreatePayment();
  const sendLink = useBookingPaymentLink(booking.id);
  const key = useRef(newIdempotencyKey());
  const today = todayInRome();
  const left = money.toCollectFromGuest;
  const [amountText, setAmountText] = useState(left > 0 ? left.toFixed(2) : '');
  const [method, setMethod] = useState<(typeof RECORDABLE_METHODS)[number] | null>(null);
  const [receivedOn, setReceivedOn] = useState(today);
  const [link, setLink] = useState<string | null>(null);

  const cash = (amount: number) => formatCurrency(amount, money.currency, i18n.language);
  const amount = Number(amountText.replace(',', '.'));
  const amountError = amountText !== '' && (!(amount > 0) || amount > left) ? t('bookingWorkspace.paymentLink.errors.amountMax', { max: cash(left) }) : undefined;
  const amountMissing = amountText.trim() === '' || amountError !== undefined;
  const collectable = left > 0 && canRecordPayment(booking);
  const linkable = collectable && directBooking && !booking.changeOptions?.channel && money.collector !== 'Channel';
  const guest = item.stay?.guestName ?? item.row.subject ?? '';

  const record = () => void action.run(async () => {
    if (method === null) return;
    await create.mutateAsync({ bookingId: booking.id, amount, method, receivedOn, idempotencyKey: key.current });
    key.current = newIdempotencyKey();
    const remaining = Math.max(0, Math.round((left - amount) * 100) / 100);
    return { title: t('panels.balance.done', { amount: cash(amount) }), body: remaining > 0 ? t('panels.balance.stillDue', { amount: cash(remaining) }) : t('panels.balance.settled') };
  }, { fallback: t('payment.create.failed') });

  const send = () => {
    if (amountMissing) {
      action.setError(amountError ?? t('panels.frame.completeFirst'));
      return;
    }
    void action.run(async () => {
      const result = await sendLink.mutateAsync({ amount, description: null });
      if (result.emailSent) return { title: t('panels.balance.linkSent', { amount: cash(amount) }), body: t('panels.balance.linkSentBody') };
      setLink(result.paymentLinkUrl);
    }, { key: 'link', message: (error) => linkFailureOf(error, t) });
  };

  return (
    <PanelFrame
      action={action}
      title={collectable ? t(guest ? 'panels.balance.title' : 'panels.balance.titleNoName', { amount: cash(left), name: guest }) : undefined}
      submitLabel={t('payment.create.create')}
      onSubmit={collectable ? record : undefined}
      others={linkable ? [{ key: 'link', label: t('panels.balance.sendLink'), onClick: send }] : []}
    >
      {left > 0 ? <AutomationProposal kind="balances" subjectId={booking.id} onSent={() => done({ title: t('panels.balance.asked', { name: guest }), body: t('panels.balance.linkSentBody') })} /> : null}
      <PanelFacts facts={[
        { label: t('panels.balance.total'), value: cash(money.total) },
        { label: t('panels.balance.paid'), value: cash(money.collected) },
        item.stay && { label: t('panels.balance.stay'), value: stayDates(item.stay, i18n.language) },
      ]} />
      {collectable ? (
        <>
          <Field label={t('payment.create.amount')} error={amountError}>
            <Input inputMode="decimal" value={amountText} onChange={(event) => setAmountText(event.target.value)} data-panel-needed={amountMissing ? '' : undefined} data-testid="balance-amount" />
          </Field>
          <PanelChoices legend={t('payment.create.paymentMethod')} needed={method === null}>
            {RECORDABLE_METHODS.map((value) => (
              <ChoiceCard key={value} name="balance-method" value={value} checked={method === value} onChange={() => setMethod(value)} title={t(`payment.create.methods.${value}`)} data-testid={`balance-method-${value}`} />
            ))}
          </PanelChoices>
          <Field label={t('payment.create.receivedOn')}>
            <Input type="date" max={today} value={receivedOn} onChange={(event) => setReceivedOn(event.target.value)} data-panel-needed={receivedOn === '' || receivedOn > today ? '' : undefined} />
          </Field>
        </>
      ) : (
        <PanelNote>{t(left > 0 ? 'panels.balance.portal' : 'panels.balance.nothingLeft')}</PanelNote>
      )}
      {link ? (
        <PanelNote testId="balance-link">
          <p>{t('panels.balance.linkReady')}</p>
          <p className="mt-1 font-mono text-xs break-all">{link}</p>
          <Button type="button" variant="outline" size="sm" className="mt-2 min-h-11"
            onClick={() => void navigator.clipboard.writeText(link).then(() => toast.success(t('bookingWorkspace.paymentLink.copied')), () => toast.error(t('bookingWorkspace.copyFailed')))}>
            {t('bookingWorkspace.paymentLink.copy')}
          </Button>
        </PanelNote>
      ) : null}
    </PanelFrame>
  );
}
