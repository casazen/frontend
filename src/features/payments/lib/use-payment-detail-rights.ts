import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import type { Payment } from '@/types';
import { documentLinkOf } from './payment-ledger';

export function usePaymentDetailRights(payment: Payment) {
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'payment.write');
  return {
    canWrite,
    canRefund: Boolean(canWrite && payment.stripePaymentIntentId && ['Completed', 'PartiallyRefunded'].includes(payment.status)),
    documentsPath: payment.bookingId ? documentLinkOf(hasPermission, flags) : null,
    canSeeBooking: Boolean(payment.bookingId) && hasPermission('short-rent', 'booking.read'),
  };
}
