import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import { usePayments, usePaymentRecovery, useRecoverPayment } from '@/queries/use-payments';
import type { PaymentListItem, RecoveryAction, RecoveryOutcome } from '@/types/payment.types';
import { usePanelAction } from '../panel-context';
import { PanelFrame, type PanelButton } from '../panel-frame';
import { PanelAmount, PanelFacts, PanelNote } from '../panel-parts';
import BalancePanel from './balance-panel';

export default function FailedPaymentPanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const [recording, setRecording] = useState(false);
  const query = usePayments({ bookingId: item.bookingId ?? '' });
  if (!query.data) return <PanelFrame loading={query.isLoading} failed={query.isError && { onRetry: () => void query.refetch() }} />;
  if (recording) return <BalancePanel item={item} />;
  const failed = query.data.filter((payment) => payment.status === 'Failed').sort((a, b) => attemptOf(b).localeCompare(attemptOf(a)));
  return failed.length > 0
    ? <FailedPayment item={item} payment={failed[0]} attempts={failed.length} onRecord={() => setRecording(true)} />
    : <PanelFrame><PanelNote>{t('panels.failedPayment.none')}</PanelNote></PanelFrame>;
}

const attemptOf = (payment: PaymentListItem) => payment.processedAt ?? payment.createdAt;

function FailedPayment({ item, payment, attempts, onRecord }: { item: WorkItem; payment: PaymentListItem; attempts: number; onRecord: () => void }) {
  const { t, i18n } = useTranslation();
  const action = usePanelAction();
  const options = usePaymentRecovery(payment.id);
  const recover = useRecoverPayment(payment.id);
  // One id for each way to collect: a second press after a lost answer is the same request for the server.
  const [requestIds, setRequestIds] = useState<Partial<Record<RecoveryAction, string>>>({});
  const data = options.data;
  const amount = formatCurrency(payment.amount, payment.currency, i18n.language);
  const card = data?.card ? `${data.card.brand.toUpperCase()} •••• ${data.card.last4}` : '';
  const canRemind = Boolean(data?.reminder && data.recipient);

  const send = (kind: RecoveryAction) => void action.run(async () => {
    if (!data) return;
    const requestId = requestIds[kind] ?? crypto.randomUUID();
    setRequestIds((current) => ({ ...current, [kind]: requestId }));
    const { outcome } = await recover.mutateAsync({
      action: kind,
      request: {
        amount: payment.amount, currency: data.currency, requestId, lastReminderQueuedAt: data.lastReminderQueuedAt,
        ...(kind === 'charge' ? { cardReference: data.card?.reference } : { recipient: data.recipient ?? undefined }),
      },
    });
    setRequestIds((current) => ({ ...current, [kind]: undefined }));
    if (outcome === 'guestRequired' || outcome === 'canceled') {
      action.setError(t(`payment.recovery.outcomes.${outcome}`));
      return;
    }
    return { title: t(TITLES[outcome], { amount }), body: t(`payment.recovery.outcomes.${outcome}`) };
  }, { key: kind === 'charge' ? 'charge' : undefined, fallback: t('payment.recovery.actionError') });

  const others: PanelButton[] = [];
  if (data?.card) others.push({ key: 'charge', label: t('panels.failedPayment.charge', { amount, card }), onClick: () => send('charge') });
  others.push({ label: t('panels.failedPayment.record'), onClick: onRecord });

  return (
    <PanelFrame
      action={action}
      loading={options.isLoading}
      failed={options.isError && { error: t('payment.recovery.loadError'), onRetry: () => void options.refetch() }}
      title={t('panels.failedPayment.title', { name: item.stay?.guestName ?? payment.guestName })}
      submitLabel={t(data?.reminder === 'link' ? 'panels.failedPayment.sendLink' : 'payment.recovery.remind')}
      onSubmit={canRemind ? () => send('reminder') : undefined}
      others={others}
    >
      <PanelAmount>{amount}</PanelAmount>
      <PanelNote tone="warn">{t('panels.failedPayment.why', { count: attempts, when: formatRomeDateTime(attemptOf(payment), i18n.language) })}</PanelNote>
      <PanelFacts facts={[
        canRemind && { label: t('panels.failedPayment.to'), value: data?.recipient },
        Boolean(data?.lastReminderQueuedAt) && { label: t('payment.recovery.lastReminder'), value: formatRomeDateTime(data?.lastReminderQueuedAt ?? '', i18n.language) },
      ]} />
      {canRemind ? null : <PanelNote>{t(data?.reminder ? 'payment.recovery.missingEmail' : 'payment.recovery.unavailableReminder')}</PanelNote>}
      {data?.cardCheckFailed ? <PanelNote>{t('payment.recovery.cardCheckFailed')}</PanelNote> : null}
      {card ? <PanelNote>{t('panels.failedPayment.chargeHint', { card })}</PanelNote> : null}
    </PanelFrame>
  );
}

const TITLES: Readonly<Record<Exclude<RecoveryOutcome, 'guestRequired' | 'canceled'>, string>> = {
  queued: 'panels.failedPayment.queued', collected: 'panels.failedPayment.collected', processing: 'panels.failedPayment.processing',
};
