import { useQuery } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { fetchServicePaymentTerms, type ServicePaymentTerms } from '@/api/service-payment-terms.api';

// What the texts say while the terms are read, or when the server cannot be asked: the defaults of the backend.
const FALLBACK_TERMS: ServicePaymentTerms = {
  authorizationValidityHours: 48,
  guaranteeWindowHours: 24,
  disputeSupplierReplyHours: 6,
  disputeAiReviewHours: 4,
  disputeDecisionTargetHours: 12,
  disputeCloseHours: 24,
};

export function servicePaymentTermsOf(read: Partial<ServicePaymentTerms> | null | undefined): ServicePaymentTerms {
  const terms = { ...FALLBACK_TERMS };
  for (const key of Object.keys(FALLBACK_TERMS) as (keyof ServicePaymentTerms)[]) {
    const value = read?.[key];
    if (typeof value === 'number' && Number.isInteger(value) && value > 0) terms[key] = value;
  }
  return terms;
}

// Whole days read better past two days ("7 giorni" rather than "168 ore"); "24 ore" and "48 ore" stay in hours, as people say them.
export function termDuration(hours: number, t: TFunction): string {
  return hours > 48 && hours % 24 === 0 ? t('serviceTerms.days', { count: hours / 24 }) : t('serviceTerms.hours', { count: hours });
}

export interface ServicePaymentTermTexts {
  authorization: string;
  guarantee: string;
  supplierReply: string;
  aiReview: string;
  decision: string;
  close: string;
}

export function useServicePaymentTerms(): ServicePaymentTermTexts {
  const { t } = useTranslation();
  const read = useQuery({
    queryKey: ['public', 'service-payment-terms'],
    queryFn: fetchServicePaymentTerms,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const terms = servicePaymentTermsOf(read.data);
  return {
    authorization: termDuration(terms.authorizationValidityHours, t),
    guarantee: termDuration(terms.guaranteeWindowHours, t),
    supplierReply: termDuration(terms.disputeSupplierReplyHours, t),
    aiReview: termDuration(terms.disputeAiReviewHours, t),
    decision: termDuration(terms.disputeDecisionTargetHours, t),
    close: termDuration(terms.disputeCloseHours, t),
  };
}
