import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fiscalApi, type FiscalTaxProfile } from '@/api/fiscal.api';
import { MARKETING_SENDER_KEY } from '@/queries/marketing-sender';
import { useUpdateFiscalTaxProfile } from '../use-fiscal';

describe('useUpdateFiscalTaxProfile', () => {
  it('SavingThePartitaIva_RefreshesTheSenderAndThePreviewOfThePromotionalEmail', async () => {
    vi.spyOn(fiscalApi, 'putTaxProfile').mockResolvedValue({} as FiscalTaxProfile);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(MARKETING_SENDER_KEY, { complete: true });
    client.setQueryData(['marketing-email-preview', 'asset-1', '{}'], { html: '<p>old</p>' });
    const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
    const { result } = renderHook(() => useUpdateFiscalTaxProfile(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ hasPartitaIva: true, partitaIvaNumber: '01234567890' });
    });

    expect(client.getQueryState(MARKETING_SENDER_KEY)?.isInvalidated).toBe(true);
    expect(client.getQueryState(['marketing-email-preview', 'asset-1', '{}'])?.isInvalidated).toBe(true);
  });
});
