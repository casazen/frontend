import { ApiClient } from './client';

export interface ServicePaymentTerms {
  authorizationValidityHours: number;
  guaranteeWindowHours: number;
  disputeSupplierReplyHours: number;
  disputeAiReviewHours: number;
  disputeDecisionTargetHours: number;
  disputeCloseHours: number;
}

export const fetchServicePaymentTerms = () => ApiClient.get<Partial<ServicePaymentTerms>>('/public/service-payment-terms', undefined, { public: true });
