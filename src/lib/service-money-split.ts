import type { TFunction } from 'i18next';
import type { MoneySplitPart } from '@/components/shared/money-split';

export interface HeldServicePayment {
  status: string;
  amountCents: number;
  guaranteeCents: number;
  refundedCents: number;
}

export type MoneySplitViewer = 'host' | 'supplier' | 'staff';

const HELD = new Set(['Held', 'Disputed', 'TransferFailed']);
const PAID_OUT = new Set(['Released', 'Paid']);
const GIVEN_BACK = new Set(['PartiallyRefunded', 'Refunded']);

/**
 * Where every cent of a payment held by CasaZen is now. The parts always add up to what the customer paid; `null` for a payment that has
 * not reached the card yet. Only money CasaZen holds has this story: a direct charge goes straight to the supplier.
 */
export function heldMoneyParts(payment: HeldServicePayment, viewer: MoneySplitViewer, t: TFunction): MoneySplitPart[] | null {
  const label = (key: string) => t(`moneySplit.${viewer}.${key}`);
  const refunded = Math.min(Math.max(payment.refundedCents, 0), payment.amountCents);
  const left = payment.amountCents - refunded;

  if (payment.status === 'Authorized') return [{ tone: 'blocked', label: label('blocked'), cents: payment.amountCents }];
  if (HELD.has(payment.status)) {
    return [
      ...(refunded > 0 ? [{ tone: 'refunded' as const, label: label('refunded'), cents: refunded }] : []),
      { tone: 'held', label: label('held'), cents: left },
    ];
  }
  if (!PAID_OUT.has(payment.status) && !GIVEN_BACK.has(payment.status)) return null;

  const guarantee = Math.min(payment.guaranteeCents, left);
  return [
    ...(refunded > 0 ? [{ tone: 'refunded' as const, label: label('refunded'), cents: refunded }] : []),
    { tone: 'supplier', label: label('supplier'), cents: left - guarantee },
    { tone: 'guarantee', label: label('guarantee'), cents: guarantee },
  ];
}
