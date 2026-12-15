import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { redirectToStripe } from '@/features/billing/billing-utils';
import { SupplierAiPage, SupplierAiWorkspace } from './supplier-ai-page';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/features/billing/billing-utils', () => ({ redirectToStripe: vi.fn() }));
vi.mock('../components/service-page-header', () => ({ ServicePageHeader: () => null }));

function show(remainingTokens: number) {
  vi.mocked(ApiClient.get).mockResolvedValue({
    balance: { includedTokens: 2000000, usedTokens: 2000000 - remainingTokens, topUpTokens: 0, remainingTokens },
    canTopUp: true, services: [{ id: 'one', name: 'Tour' }], requests: [],
  });
  render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><SupplierAiWorkspace /></QueryClientProvider></MemoryRouter>);
}

describe('Supplier AI drafts', () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    await i18n.changeLanguage('it');
  });

  it('redirects direct links without an AI plan before requesting drafts or credits', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue({ ai: false });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/app/supplier/ai']}>
          <Routes>
            <Route path="/app/supplier/ai" element={<SupplierAiPage />} />
            <Route path="/app/supplier/settings" element={<div data-testid="settings" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByTestId('settings')).toBeInTheDocument();
    expect(ApiClient.get).toHaveBeenCalledExactlyOnceWith('/supplier/plan');
    expect(ApiClient.post).not.toHaveBeenCalled();
  });

  it('only enables copying after review, including after edits', async () => {
    vi.mocked(ApiClient.post).mockResolvedValue({ draft: 'Tour 20 €' });
    show(10000);
    fireEvent.change(await screen.findByLabelText('Testo o indicazioni'), { target: { value: '20 €' } });
    fireEvent.change(screen.getByLabelText('Servizio o richiesta facoltativi'), { target: { value: 's:one' } });
    fireEvent.click(screen.getByText('Genera bozza'));
    const output = await screen.findByDisplayValue('Tour 20 €');
    expect(ApiClient.post).toHaveBeenCalledWith('/supplier/ai/draft', expect.objectContaining({ text: '20 €', serviceId: 'one' }), expect.anything());
    const copy = screen.getByText('Copia testo approvato').closest('button');
    expect(copy).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(copy).toBeEnabled();
    fireEvent.change(output, { target: { value: 'Tour 22 €' } });
    expect(copy).toBeDisabled();
    expect(ApiClient.post).toHaveBeenCalledTimes(1);
  });

  it('leaves manual drafting available at zero credit and waits for Stripe', async () => {
    vi.mocked(ApiClient.post).mockResolvedValue({ url: 'https://checkout.stripe.com/example' });
    show(0);
    expect(await screen.findByLabelText('Bozza da verificare')).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Genera bozza' })).toBeDisabled();
    fireEvent.click(screen.getByText(/Ricarica 1 milione/));
    expect(ApiClient.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Prosegui su Stripe'));
    await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://checkout.stripe.com/example'));
    expect(ApiClient.post).toHaveBeenCalledWith('/supplier/ai/top-up');
    expect(screen.getByText('0 token disponibili')).toBeVisible();
  });
});
