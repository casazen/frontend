import { formatRomeDateTime } from '@/lib/stay-dates';
import type { ServiceDisputeSummary } from '@/types/service-dispute';

// What a dispute asks of the supplier, in the inbox and on the home page alike: an answer by a time, or a decision to wait for.
export function supplierDisputeLabel(dispute: ServiceDisputeSummary | null | undefined, t: (key: string, options?: Record<string, unknown>) => string, locale: string): { text: string; tone: 'danger' | 'info' } | null {
  if (dispute?.status === 'AwaitingSupplier') {
    const time = dispute.replyDueAt ? formatRomeDateTime(dispute.replyDueAt, locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null;
    return { text: time ? t('serviceDispute.badge.supplierReplyBy', { time }) : t('serviceDispute.badge.supplierReply'), tone: 'danger' };
  }
  if (dispute?.status === 'AwaitingDecision') return { text: t('serviceDispute.badge.supplierReview'), tone: 'info' };
  return null;
}
