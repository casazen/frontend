import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement, type ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { fetchServicePaymentTerms } from '@/api/service-payment-terms.api';
import { servicePaymentTermsOf, termDuration, useServicePaymentTerms } from '../use-service-payment-terms';

vi.mock('@/api/service-payment-terms.api', () => ({ fetchServicePaymentTerms: vi.fn() }));

function wrapper({ children }: { children: ReactNode }) {
  return createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, children);
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});

describe('The terms of a marketplace payment, as the texts say them', () => {
  it('TermsOf_NothingRead_UsesTheDefaultsOfTheBackend', () => {
    expect(servicePaymentTermsOf(undefined)).toEqual({
      authorizationValidityHours: 48,
      guaranteeWindowHours: 24,
      disputeSupplierReplyHours: 6,
      disputeAiReviewHours: 4,
      disputeDecisionTargetHours: 12,
      disputeCloseHours: 24,
    });
  });

  it('TermsOf_AValueThatIsNotAWholePositiveNumber_KeepsItsDefault', () => {
    const terms = servicePaymentTermsOf({ guaranteeWindowHours: 0, disputeSupplierReplyHours: -2, disputeAiReviewHours: 2.5, disputeDecisionTargetHours: 8 });

    expect(terms.guaranteeWindowHours).toBe(24);
    expect(terms.disputeSupplierReplyHours).toBe(6);
    expect(terms.disputeAiReviewHours).toBe(4);
    expect(terms.disputeDecisionTargetHours).toBe(8);
  });

  it('TermDuration_HoursUpToTwoDays_DaysBeyond', () => {
    const t = i18n.t.bind(i18n);

    expect(termDuration(1, t)).toBe('1 ora');
    expect(termDuration(24, t)).toBe('24 ore');
    expect(termDuration(48, t)).toBe('48 ore');
    expect(termDuration(36, t)).toBe('36 ore');
    expect(termDuration(168, t)).toBe('7 giorni');
    expect(termDuration(100, t)).toBe('100 ore');
  });

  it('Hook_ServerAnswers_TheTextsFollowIt', async () => {
    vi.mocked(fetchServicePaymentTerms).mockResolvedValue({
      authorizationValidityHours: 72,
      guaranteeWindowHours: 36,
      disputeSupplierReplyHours: 8,
      disputeAiReviewHours: 4,
      disputeDecisionTargetHours: 12,
      disputeCloseHours: 24,
    });

    const { result } = renderHook(() => useServicePaymentTerms(), { wrapper });

    await waitFor(() => expect(result.current.guarantee).toBe('36 ore'));
    expect(result.current.authorization).toBe('3 giorni');
    expect(result.current.supplierReply).toBe('8 ore');
    expect(i18n.t('serviceGuarantee.report.text', { reply: result.current.supplierReply, close: result.current.close })).toContain('8 ore');
  });

  it('Hook_ServerUnreachable_TheTextsSayTheDefaults', async () => {
    vi.mocked(fetchServicePaymentTerms).mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() => useServicePaymentTerms(), { wrapper });

    await waitFor(() => expect(fetchServicePaymentTerms).toHaveBeenCalled());
    expect(result.current).toEqual({ authorization: '48 ore', guarantee: '24 ore', supplierReply: '6 ore', aiReview: '4 ore', decision: '12 ore', close: '24 ore' });
  });
});
