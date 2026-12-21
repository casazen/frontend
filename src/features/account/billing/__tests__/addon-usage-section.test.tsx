import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiClient } from '@/api/client';
import { redirectToStripe } from '@/features/billing/billing-utils';
import i18n from '@/i18n/config';
import { ADDON_USAGE_QUERY_KEY } from '@/queries/use-billing';
import { AddonUsageSection } from '../addon-usage-section';
import type { AddonUsage, SdiQuotaUsage } from '@/types';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/features/billing/billing-utils', () => ({ redirectToStripe: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const returnPath = '/app/account/billing';
const quota: SdiQuotaUsage = {
  vatNumber: '01234567890', period: '2027-01-01', sent: 38, received: 12, included: 50,
  topUpDocuments: 0, remaining: 0, topUpAvailable: true, topUpSize: 50, topUpEurCents: 1290,
};

function show(data?: AddonUsage) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  if (data) client.setQueryData(ADDON_USAGE_QUERY_KEY, data);
  return render(<QueryClientProvider client={client}><AddonUsageSection returnPath={returnPath} /></QueryClientProvider>);
}

describe('AddonUsageSection', () => {
  afterEach(cleanup);
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.resetAllMocks();
    vi.mocked(ApiClient.post).mockResolvedValue({ checkoutUrl: 'https://checkout.stripe.com/test' });
  });

  it('stays hidden when no usage-based add-on applies', () => {
    const { container } = show({ ai: null, sdi: null });
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the Base AI price and top-up size before opening checkout', async () => {
    show({
      ai: { period: '2027-01-01', includedTokens: 2_000_000, topUpTokens: 0, usedTokens: 0, remainingTokens: 2_000_000, topUpSize: 1_000_000, topUpAvailable: true, topUpEurCents: 300 },
      sdi: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /1\.000\.000 token a 3,00\s*€ \+ IVA/ }));
    await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://checkout.stripe.com/test'));
    expect(ApiClient.post).toHaveBeenCalledExactlyOnceWith('/billing/ai-credit/top-up', { returnPath });
  });

  it('shows the AI credit left, says it does not carry over, and buys a top-up', async () => {
    show({
      ai: { period: '2027-01-01', includedTokens: 2_000_000, topUpTokens: 1_000_000, usedTokens: 3_000_000, remainingTokens: 0, topUpSize: 1_000_000, topUpAvailable: true },
      sdi: null,
    });
    expect(screen.getByText(i18n.t('addonUsage.ai.exhausted'))).toBeVisible();
    expect(screen.getByText(i18n.t('addonUsage.ai.renewal'))).toBeVisible();
    expect(screen.getByRole('meter', { name: i18n.t('addonUsage.ai.title') })).toHaveAttribute('aria-valuenow', '3000000');
    fireEvent.click(screen.getByTestId('ai-credit-top-up'));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/billing/ai-credit/top-up', { returnPath }));
  });

  it('counts the SDI sends beyond the included ones', () => {
    show({ ai: null, sdi: { period: '2027-01-01', sent: 1_012, included: 1_000, excess: 12 }, sdiQuotas: null });
    expect(screen.getByText(i18n.t('addonUsage.sdi.excess', { excess: '12' }))).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('combines sent and received invoices per VAT number and checks out for the selected number only', async () => {
    const second = { ...quota, vatNumber: '01234567891', topUpDocuments: 50, remaining: 50 };
    vi.mocked(ApiClient.get).mockResolvedValue({ ai: null, sdi: null, sdiQuotas: [quota, second] });
    show();
    const firstRow = within(await screen.findByRole('region', { name: /01234567890/ }));
    const secondRow = within(screen.getByRole('region', { name: /01234567891/ }));
    expect(ApiClient.get).toHaveBeenCalledWith('/billing/addon-usage');
    expect(firstRow.getByRole('meter')).toHaveAttribute('aria-valuenow', '50');
    expect(firstRow.getByRole('meter')).toHaveAttribute('aria-valuemax', '50');
    expect(firstRow.getByRole('status')).toHaveTextContent(i18n.t('addonUsage.sdiQuotas.exhausted'));
    expect(secondRow.getByRole('meter')).toHaveAttribute('aria-valuemax', '100');
    expect(secondRow.getByText(/50 su 100/)).toBeVisible();
    expect(secondRow.queryByRole('status')).toBeNull();
    fireEvent.click(secondRow.getByRole('button', { name: /50 fatture a 12,90\s*€.*01234567891/ }));
    await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://checkout.stripe.com/test'));
    expect(ApiClient.post).toHaveBeenCalledExactlyOnceWith('/billing/sdi-credit/top-up', { vatNumber: second.vatNumber, returnPath });
    expect(secondRow.getByText(/50 su 100/)).toBeVisible();
  });

  it('shows the empty month without offering a top-up for an unassigned VAT number', () => {
    show({ ai: null, sdi: null, sdiQuotas: [] });
    expect(screen.getByText(i18n.t('addonUsage.sdiQuotas.empty'))).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps inbound invoices visible after exhaustion even when top-ups are disabled', async () => {
    await i18n.changeLanguage('en');
    show({ ai: null, sdi: null, sdiQuotas: [{ ...quota, received: 14, topUpAvailable: false }] });
    expect(screen.getByText(/Received 14/)).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(i18n.t('addonUsage.sdiQuotas.exhausted'));
    expect(screen.getByText(i18n.t('addonUsage.sdiQuotas.unavailable'))).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps the existing quota when checkout cannot start', async () => {
    vi.mocked(ApiClient.post).mockRejectedValue(new Error('Unavailable'));
    show({ ai: null, sdi: null, sdiQuotas: [quota] });
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(i18n.t('addonUsage.sdiQuotas.unavailable')));
    expect(redirectToStripe).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(i18n.t('addonUsage.sdiQuotas.exhausted'));
  });
});
