import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminServicePaymentDetail, AdminServicePaymentRefund } from '@/api/admin-service-payments.api';
import { Badge } from '@/components/ui/badge';
import { exactMoney } from '@/lib/exact-money';
import type { StatusTone } from '@/lib/status-dictionary';
import { STATUS_TONE_CLASSES } from '@/components/shared/status/status-view';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { cardDisputeToAnswer, supplierShare, type MoneySplit } from '../lib/service-payment';
import { CopyId } from './copy-id';

export function TonePill({ tone, children, testId }: { tone: StatusTone; children: ReactNode; testId?: string }) {
  return <Badge variant="outline" data-testid={testId} className={cn('whitespace-normal rounded-full border-0 font-semibold ring-1 ring-inset', STATUS_TONE_CLASSES[tone])}>{children}</Badge>;
}

/** Who has the money, one line each, over the total: the lines always add up to what was paid. `held` says that CasaZen has it only for now. */
export function MoneySplitList({ split, currency, held, testId }: { split: MoneySplit; currency: string | undefined; held: boolean; testId?: string }) {
  const { t, i18n } = useTranslation();
  const money = (cents: number) => exactMoney(cents, i18n.language, currency);
  const lines = [
    { key: 'refunded', cents: split.refunded },
    { key: 'supplier', cents: split.supplier },
    { key: held ? 'onAccount' : 'casazen', cents: split.casazen },
  ].filter((line) => line.cents > 0);
  return (
    <dl className="text-sm" data-testid={testId}>
      {lines.map((line) => (
        <div key={line.key} className="flex items-baseline justify-between gap-4 border-b py-2">
          <dt>{t(`admin.servicePayments.split.${line.key}`)}</dt>
          <dd className="shrink-0 tabular-nums">{money(line.cents)}</dd>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-4 pt-2 font-semibold">
        <dt>{t('admin.servicePayments.split.total')}</dt>
        <dd className="shrink-0 tabular-nums">{money(split.paid)}</dd>
      </div>
    </dl>
  );
}

const REFUND_TONE: Record<AdminServicePaymentRefund['status'], StatusTone> = { Succeeded: 'success', Pending: 'info', RequiresAction: 'warning', Failed: 'danger', Canceled: 'neutral' };
const CARD_DISPUTE_CLOSED: Readonly<Record<string, StatusTone>> = { won: 'success', lost: 'danger' };

interface Movement {
  id: string;
  title: string;
  cents: number;
  when: string | null;
  tone: StatusTone;
  state: string;
  ids: readonly (readonly [string, string | null])[];
  note?: string | null;
}

/** Every movement Stripe knows of, with its identifiers, in the order it happened. */
export function PaymentMovements({ detail: { payment, refunds } }: { detail: AdminServicePaymentDetail }) {
  const { t, i18n } = useTranslation();
  const at = (instant: string | null) => (instant ? formatRomeDateTime(instant, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null);
  const paymentId = ['paymentId', payment.stripePaymentIntentId] as const;
  const charged = payment.capturedAt ?? payment.paidAt;
  const movements: Movement[] = [];

  const authorizedAt = payment.authorizedAt ?? (payment.status === 'Authorized' ? payment.createdAt : null);
  if (authorizedAt) {
    movements.push({ id: 'authorized', title: t('admin.servicePayments.movements.authorized'), cents: payment.amountCents, when: at(authorizedAt), tone: 'info', state: t('admin.servicePayments.movements.state.authorized'), ids: [paymentId] });
  }
  if (charged) {
    movements.push({ id: 'charged', title: t(`admin.servicePayments.movements.${payment.paidVia === 'Offline' ? 'offline' : 'charged'}`), cents: payment.amountCents, when: at(charged), tone: 'success', state: t('admin.servicePayments.movements.state.done'), ids: [paymentId, ['chargeId', payment.stripeChargeId]] });
  }
  for (const refund of [...refunds].sort((a, b) => a.sequence - b.sequence)) {
    movements.push({
      id: refund.id, title: t('admin.servicePayments.movements.refund'), cents: refund.amountCents, when: at(refund.completedAt ?? refund.createdAt), tone: REFUND_TONE[refund.status] ?? 'neutral',
      state: t(`admin.servicePayments.movements.refundState.${refund.status}`), ids: [['refundId', refund.stripeRefundId]], note: refund.failureCode ?? refund.reason,
    });
  }
  if (payment.cardDisputeId) {
    const status = payment.cardDisputeStatus ?? '';
    const known = cardDisputeToAnswer(payment) ? 'toAnswer' : status.endsWith('under_review') ? 'underReview' : status === 'won' || status === 'lost' ? status : 'closed';
    movements.push({
      id: 'card-dispute', title: t('admin.servicePayments.movements.cardDispute'), cents: payment.amountCents, when: at(payment.cardDisputeAt), tone: known === 'toAnswer' ? 'danger' : (CARD_DISPUTE_CLOSED[status] ?? 'neutral'),
      state: t(`admin.servicePayments.movements.cardDisputeState.${known}`), ids: [['disputeId', payment.cardDisputeId]],
    });
  }
  if (payment.fundsModel === 'PlatformHeld' && (payment.stripeTransferId || payment.status === 'TransferFailed' || payment.status === 'Held')) {
    const done = Boolean(payment.stripeTransferId);
    const waiting = payment.status === 'TransferFailed';
    movements.push({
      id: 'transfer', title: t('admin.servicePayments.movements.transfer'), cents: supplierShare(payment),
      when: done ? at(payment.releasedAt) : waiting ? t('admin.servicePayments.movements.attempts', { count: payment.transferAttempts }) : payment.releaseAt ? t('admin.servicePayments.movements.from', { when: at(payment.releaseAt) }) : null,
      tone: done ? 'success' : waiting ? 'warning' : 'neutral', state: t(`admin.servicePayments.movements.${done ? 'state.done' : waiting ? 'state.waiting' : 'state.planned'}`),
      ids: [['transferId', payment.stripeTransferId], ['account', payment.connectedAccountId]],
      note: waiting && payment.transferFailureCode !== 'account_not_ready' ? payment.transferFailureCode : null,
    });
  }

  if (movements.length === 0) return <p className="text-sm text-muted-foreground">{t('admin.servicePayments.movements.none')}</p>;
  return (
    <ul role="list" className="divide-y text-sm" data-testid="payment-movements">
      {movements.map((movement) => (
        <li key={movement.id} className="space-y-0.5 py-3 first:pt-0 last:pb-0" data-movement={movement.id}>
          <div className="flex items-baseline justify-between gap-4 font-semibold">
            <span>{movement.title}</span>
            <span className="shrink-0 tabular-nums">{exactMoney(movement.cents, i18n.language, payment.currency)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted-foreground">
            <span>{movement.when ?? ''}</span>
            <TonePill tone={movement.tone}>{movement.state}</TonePill>
          </div>
          {movement.note ? <p className="text-[13px] text-muted-foreground [overflow-wrap:anywhere]">{movement.note}</p> : null}
          <div className="flex flex-col items-start">
            {movement.ids.map(([key, id]) => (id ? <CopyId key={key} id={id} label={t(`admin.servicePayments.ids.${key}`)} /> : null))}
          </div>
        </li>
      ))}
    </ul>
  );
}
