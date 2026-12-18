import type { TFunction } from 'i18next';
import { SERVICE_DISPUTE_AI_READ, type ServiceDisputeAi } from '@/types/service-dispute';

const NOT_READ = ['photos', 'payment_data'] as const;

// Only the codes this version knows are named: an unknown one is left out rather than shown as a code.
export function aiReadText(ai: Pick<ServiceDisputeAi, 'read' | 'notRead'>, t: TFunction): string {
  const read = ai.read.filter((code) => (SERVICE_DISPUTE_AI_READ as readonly string[]).includes(code)).map((code) => t(`serviceDispute.ai.read.${code}`));
  const notRead = (ai.notRead.length > 0 ? ai.notRead : [...NOT_READ])
    .filter((code) => (NOT_READ as readonly string[]).includes(code))
    .map((code) => t(`serviceDispute.ai.notRead.${code}`));
  return [
    read.length > 0 ? t('serviceDispute.ai.readLine', { items: read.join(', ') }) : null,
    t('serviceDispute.ai.notReadLine', { items: notRead.join(', ') }),
  ]
    .filter(Boolean)
    .join(' ');
}

// The model writes its reasons in both languages; an answer without the English ones keeps the Italian.
export function aiReasons(ai: Pick<ServiceDisputeAi, 'reasons' | 'reasonsEn'>, language: string): string[] {
  return language.startsWith('en') && ai.reasonsEn && ai.reasonsEn.length > 0 ? ai.reasonsEn : ai.reasons;
}

// Once a review is asked, a person has until `reviewDueAt`; then the AI's decision applies or, when it made none, the payer gets it all back.
export function aiReviewDueText(ai: Pick<ServiceDisputeAi, 'reviewDueAt' | 'outcome'>, perspective: 'payer' | 'supplier', t: TFunction, when: (instant: string) => string): string | null {
  if (!ai.reviewDueAt) return null;
  const then = ai.outcome ? t('serviceDispute.ai.reviewDue.thenAi') : t(`serviceDispute.ai.reviewDue.thenRefund.${perspective}`);
  return `${t('serviceDispute.ai.reviewDue.by', { time: when(ai.reviewDueAt) })} ${then}`;
}
