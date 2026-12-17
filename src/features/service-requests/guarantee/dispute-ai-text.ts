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
