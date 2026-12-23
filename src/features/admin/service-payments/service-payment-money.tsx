import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, CircleCheck, CircleX, Clock, type LucideIcon } from 'lucide-react';
import type { AdminServicePaymentDetail } from '@/api/admin-service-payments.api';
import { CopyButton } from '@/components/shared/copy-button';
import { MoneySplit } from '@/components/shared/money-split';
import { StatusPill } from '@/components/shared/status/status-pill';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { heldMoneyParts } from '@/lib/service-money-split';
import type { StatusTone } from '@/lib/status-dictionary';
import { formatRomeDateTime } from '@/lib/stay-dates';

const REFUND_TONE: Record<string, StatusTone> = { Succeeded: 'success', Failed: 'danger', Canceled: 'neutral' };

const TONE_ICON: Record<StatusTone, LucideIcon> = { success: CircleCheck, danger: CircleX, warning: Clock, info: Clock, neutral: Ban };

function StripeId({ id }: { id: string | null | undefined }) {
  const { t } = useTranslation();
  if (!id) return null;
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <code className="break-all text-xs">{id}</code>
      <CopyButton value={id} label={t('admin.servicePayments.copy', { id })} />
    </span>
  );
}

function Movement({ title, when, amount, state, tone, children }: { title: string; when: string | null; amount: string; state: string; tone: StatusTone; children: ReactNode }) {
  return (
    <li className="space-y-1 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2 font-medium">
        <span>{title}</span>
        <span className="whitespace-nowrap tabular-nums">{amount}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted-foreground">{when}</span>
        <StatusPill tone={tone} icon={TONE_ICON[tone]}>{state}</StatusPill>
      </div>
      <div className="flex flex-wrap gap-x-3">{children}</div>
    </li>
  );
}

/** Where the money of a payment is and every movement behind it, with the ids to look up in Stripe. */
export function ServicePaymentMoney({ detail }: { detail: AdminServicePaymentDetail }) {
  const { t, i18n } = useTranslation();
  const { payment, refunds } = detail;
  const money = (cents: number) => formatMoney(cents, i18n.language, payment.currency);
  const when = (instant: string | null) => (instant ? formatRomeDateTime(instant, i18n.language) : null);
  const held = payment.fundsModel === 'PlatformHeld';
  const parts = held
    ? heldMoneyParts({ status: payment.status, amountCents: payment.amountCents, guaranteeCents: payment.amountCents - payment.netCents, refundedCents: payment.refundedCents }, 'staff', t)
    : null;
  const charged = payment.capturedAt ?? payment.paidAt;
  const paidOut = Math.max(0, payment.netCents - Math.min(payment.refundedCents, payment.netCents));

  return (
    <div className="space-y-5 text-sm" data-testid="service-payment-money">
      {parts ? <MoneySplit title={t('moneySplit.title', { amount: money(payment.amountCents) })} totalLabel={t('moneySplit.total')} parts={parts} money={money} /> : null}
      <section className="space-y-2">
        <h3 className="font-semibold">{t('admin.servicePayments.movements')}</h3>
        <ul role="list" className="divide-y divide-border rounded-xl border border-border" data-testid="service-payment-movements">
          {payment.status === 'Authorized' ? (
            <Movement title={t('admin.servicePayments.move.blocked')} when={when(payment.createdAt)} amount={money(payment.amountCents)} state={t('admin.servicePayments.state.authorized')} tone="info">
              <StripeId id={payment.stripePaymentIntentId} />
            </Movement>
          ) : null}
          {charged ? (
            <Movement title={t('admin.servicePayments.move.charge')} when={when(charged)} amount={money(payment.amountCents)} state={t('admin.servicePayments.state.done')} tone="success">
              <StripeId id={payment.stripePaymentIntentId} />
              <StripeId id={payment.stripeChargeId} />
            </Movement>
          ) : null}
          {payment.cardDisputeId ? (
            <Movement title={t('admin.servicePayments.move.cardDispute')} when={when(payment.cardDisputeAt)} amount={money(payment.amountCents)} state={payment.cardDisputeStatus ?? '—'} tone="danger">
              <StripeId id={payment.cardDisputeId} />
            </Movement>
          ) : null}
          {refunds.map((refund) => (
            <Movement
              key={refund.id}
              title={t('admin.servicePayments.move.refund')}
              when={when(refund.completedAt ?? refund.createdAt)}
              amount={money(refund.amountCents)}
              state={t(`admin.servicePayments.state.${refund.status === 'Succeeded' ? 'done' : refund.status === 'Failed' ? 'failed' : refund.status === 'Canceled' ? 'canceled' : 'pending'}`)}
              tone={REFUND_TONE[refund.status] ?? 'warning'}
            >
              <StripeId id={refund.stripeRefundId} />
              {refund.failureCode ? <code className="text-xs text-destructive">{refund.failureCode}</code> : null}
            </Movement>
          ))}
          {payment.stripeTransferId ? (
            <Movement title={t('admin.servicePayments.move.transfer')} when={when(payment.releasedAt)} amount={money(paidOut)} state={t('admin.servicePayments.state.done')} tone="success">
              <StripeId id={payment.stripeTransferId} />
              <StripeId id={payment.connectedAccountId} />
            </Movement>
          ) : payment.status === 'TransferFailed' ? (
            <Movement title={t('admin.servicePayments.move.transfer')} when={when(payment.transferNextAttemptAt)} amount={money(paidOut)} state={t('admin.servicePayments.state.waiting')} tone="warning">
              {payment.transferFailureCode ? <code className="text-xs text-destructive">{payment.transferFailureCode}</code> : null}
            </Movement>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
