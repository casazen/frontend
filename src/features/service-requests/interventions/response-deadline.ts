import type { TFunction } from 'i18next';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { ServiceRequest } from '@/types/service-request';

export function responseDeadline(request: Pick<ServiceRequest, 'status' | 'respondBy' | 'quote' | 'proposal' | 'group'>, locale: string, t: TFunction) {
  if (request.status !== 'Richiesto' || request.proposal) return null;
  const time = request.quote ? request.quote.answerBy : request.group ? null : request.respondBy;
  const date = time && formatRomeDateTime(time, locale);
  if (request.quote) return date ? t('workQueue.customerDeadline', { date }) : t('workQueue.quoteWaiting');
  return date ? t('workQueue.supplierDeadline', { date }) : null;
}
