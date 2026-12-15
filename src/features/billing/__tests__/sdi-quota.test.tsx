import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import type { SdiQuota } from '@/types/billing.types';
import { redirectToStripe } from '../billing-utils';
import { SdiQuotaPanel } from '../components/sdi-quota';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../billing-utils', () => ({ redirectToStripe: vi.fn() }));

const quota: SdiQuota = {
  period: '2027-01-01', sent: 40, received: 10, included: 50, topUpCredits: 0, remaining: 0,
  excess: 0, topUpCents: 1290, topUpSize: 50, includesVat: false, active: true, canTopUp: true, priceMonthly: 16.9,
};

function show(supplier: boolean) {
  render(<QueryClientProvider client={new QueryClient()}><SdiQuotaPanel supplier={supplier} /></QueryClientProvider>);
}

describe('SDI credits per VAT number', () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    await i18n.changeLanguage('it');
    vi.mocked(ApiClient.get).mockResolvedValue(quota);
    vi.mocked(ApiClient.post).mockResolvedValue({ url: 'https://checkout.stripe.com/example' });
  });

  it.each([true, false])('confirms the quoted price before Stripe and does not infer a balance (supplier=%s)', async supplier => {
    const path = (supplier ? '/supplier' : '') + '/billing/fiscal-addon/quota';
    show(supplier);
    const buy = await screen.findByRole('button', { name: /Ricarica 50 fatture per 12,90.*IVA esclusa/ });
    expect(ApiClient.get).toHaveBeenCalledWith(path);
    expect(screen.getByText(/16,90.*al mese per partita IVA/)).toBeVisible();
    expect(screen.getByText(/40 emesse · 10 ricevute/)).toBeVisible();
    fireEvent.click(buy);
    expect(ApiClient.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Conferma acquisto' }));
    await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://checkout.stripe.com/example'));
    expect(ApiClient.post).toHaveBeenCalledWith(path + '/top-up', { period: quota.period, requestId: expect.any(String) });
    expect(screen.getByText('0 fatture disponibili')).toBeVisible();
  });

  it('includes 20 invoices with Business without a separate monthly fee', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue({ ...quota, included: 20, priceMonthly: 0 });
    show(true);
    expect(await screen.findByText('20 fatture al mese incluse nel piano')).toBeVisible();
    expect(screen.queryByText(/al mese per partita IVA/)).toBeNull();
  });

  it('does not sell credits if the backend disables top-ups', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue({ ...quota, canTopUp: false });
    show(true);
    expect(await screen.findByText('Ricarica online non disponibile.')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Ricarica/ })).toBeNull();
  });

  it('rejects a checkout URL outside Stripe', async () => {
    vi.mocked(ApiClient.post).mockResolvedValue({ url: 'https://example.test/other' });
    show(true);
    fireEvent.click(await screen.findByRole('button', { name: /Ricarica/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferma acquisto' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('sdiQuota.failed'));
    expect(redirectToStripe).not.toHaveBeenCalled();
  });
});
