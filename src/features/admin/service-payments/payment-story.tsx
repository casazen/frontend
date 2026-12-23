import type { TFunction } from 'i18next';
import type { AdminServicePayment, AdminServicePaymentDetail } from '@/api/admin-service-payments.api';
import type { DeskMovement } from '@/components/shared/desk/desk';
import type { MoneySplitPart } from '@/components/shared/money-split';
import { refundState } from '@/features/service-requests/guarantee/refund-state';
import { deskMoment } from '@/lib/desk-when';
import { exactMoney } from '@/lib/exact-money';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { heldMoneyParts } from '@/lib/service-money-split';

export const serviceNameOf = (item: { serviceName?: string | null; category?: string | null }, t: TFunction) =>
  item.serviceName?.trim() || (item.category ? getServiceCategoryLabel(item.category, t) : t('admin.servicePayments.payment'));

export function paymentParts(payment: AdminServicePayment, t: TFunction): MoneySplitPart[] | null {
  if (payment.fundsModel !== 'PlatformHeld') return null;
  return heldMoneyParts({ status: payment.status, amountCents: payment.amountCents, guaranteeCents: payment.amountCents - payment.netCents, refundedCents: payment.refundedCents }, 'staff', t);
}

/** Every step the money of a payment made, in order, with the ids to look up in Stripe. */
export function paymentMovements({ payment, refunds }: AdminServicePaymentDetail, t: TFunction, language: string): DeskMovement[] {
  const key = 'admin.servicePayments';
  const money = (cents: number) => exactMoney(cents, language, payment.currency);
  const when = (iso: string | null | undefined) => (iso ? deskMoment(iso, language) : null);
  const done = { state: t('desk.movement.done'), tone: 'success' as const };
  const charged = payment.capturedAt ?? payment.paidAt;
  const authorizedAt = payment.authorizedAt ?? (payment.status === 'Authorized' ? payment.createdAt : null);
  const failure = (code: string | null) => (code ? <code className="text-xs text-danger-foreground">{code}</code> : null);
  const rows: DeskMovement[] = [];

  if (authorizedAt) rows.push({ key: 'authorized', title: t(`${key}.move.blocked`), at: when(authorizedAt), amount: money(payment.amountCents), state: t('desk.movement.authorized'), tone: 'info', ids: [payment.stripePaymentIntentId] });
  if (charged) rows.push({ key: 'charge', title: t(`${key}.move.charge`), at: when(charged), amount: money(payment.amountCents), ...done, ids: [payment.stripePaymentIntentId, payment.stripeChargeId] });
  if (payment.cardDisputeId) {
    const open = !payment.cardDisputeStatus || payment.cardDisputeStatus.endsWith('needs_response');
    rows.push({ key: 'card-dispute', title: t(`${key}.move.cardDispute`), at: when(payment.cardDisputeAt), amount: money(payment.amountCents), state: open ? t('desk.movement.toAnswer') : (payment.cardDisputeStatus ?? ''), tone: 'danger', ids: [payment.cardDisputeId] });
  }
  for (const refund of refunds) {
    const { state, tone } = refundState(refund.status);
    rows.push({ key: `refund-${refund.sequence}`, title: t(`${key}.move.refund`), at: when(refund.completedAt ?? refund.createdAt), amount: money(refund.amountCents), state: t(`desk.movement.${state}`), tone, ids: [refund.stripeRefundId], extra: failure(refund.failureCode) });
  }
  const owed = money(Math.max(0, payment.netCents - Math.min(payment.refundedCents, payment.netCents)));
  if (payment.stripeTransferId) rows.push({ key: 'transfer', title: t(`${key}.move.transfer`), at: when(payment.releasedAt), amount: owed, ...done, ids: [payment.stripeTransferId, payment.connectedAccountId] });
  else if (payment.status === 'TransferFailed') {
    rows.push({ key: 'transfer', title: t(`${key}.move.transfer`), at: payment.transferAttempts ? t(`${key}.attempts`, { count: payment.transferAttempts }) : null, amount: owed, state: t('desk.movement.waiting'), tone: 'warning', ids: [payment.connectedAccountId], extra: failure(payment.transferFailureCode) });
  }
  return rows;
}
