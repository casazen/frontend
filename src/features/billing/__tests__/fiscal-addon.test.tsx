import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import axios from '@/lib/axios';
import { allowsExtras } from '@/features/onboarding/commercial-model';
import { redirectToStripe } from '../billing-utils';
import { FiscalAddon } from '../components/fiscal-addon';

vi.mock('@/lib/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../billing-utils', () => ({ redirectToStripe: vi.fn() }));

describe('Paid electronic invoicing', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
  });

  it('only unlocks the fiscal add-on for Starter', () => {
    expect(allowsExtras('Starter', 'fiscal')).toBe(true);
    expect(allowsExtras('Starter', 'sdi')).toBe(true);
    expect(allowsExtras('Starter', 'operations')).toBe(false);
  });

  it('requires explicit supplier purchase and waits for confirmation', async () => {
    const path = '/supplier/billing/fiscal-addon';
    const onActivated = vi.fn();
    vi.mocked(axios.get).mockResolvedValue({ data: { offer: { priceMonthly: 9, includesVat: true, perUnit: false, version: 'v1' } } });
    vi.mocked(axios.post).mockResolvedValue({ data: { url: 'https://checkout.stripe.com/example' } });
    render(<QueryClientProvider client={new QueryClient()}><I18nextProvider i18n={i18n}>
      <FiscalAddon onActivated={onActivated} />
    </I18nextProvider></QueryClientProvider>);
    const buy = await screen.findByRole('button', { name: 'Attiva la fatturazione elettronica' });
    expect(axios.get).toHaveBeenCalledWith(path);
    expect(screen.getByText(/9,00.*IVA inclusa/)).toBeVisible();
    fireEvent.click(buy);
    expect(axios.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Conferma acquisto' }));
    await waitFor(() => expect(axios.post).toHaveBeenCalledWith(path, { version: 'v1' }));
    await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://checkout.stripe.com/example'));
    expect(onActivated).not.toHaveBeenCalled();
  });
});

it('quotes the VAT-number package in the host administration before charging', async () => {
  await i18n.changeLanguage('it');
  vi.clearAllMocks();
  vi.mocked(axios.get).mockResolvedValue({ data: { offer: { priceMonthly: 16.9, includesVat: false, perUnit: false, version: 'v3' } } });
  vi.mocked(axios.post).mockResolvedValue({ data: { url: null } });
  render(<QueryClientProvider client={new QueryClient()}><I18nextProvider i18n={i18n}>
    <FiscalAddon supplier={false} onActivated={vi.fn()} />
  </I18nextProvider></QueryClientProvider>);
  fireEvent.click(await screen.findByRole('button', { name: i18n.t('fiscalAddon.buy') }));
  expect(screen.getByText(/16,90.*partita IVA.*50 fatture incluse/)).toBeVisible();
  expect(screen.getByText(/Ricarica facoltativa di 50 fatture a 12,90/)).toBeVisible();
  expect(screen.getByText(i18n.t('fiscalAddon.charge'))).toBeVisible();
  expect(axios.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: i18n.t('fiscalAddon.confirm') }));
  expect(await screen.findByText(i18n.t('fiscalAddon.waiting'))).toBeVisible();
  expect(axios.post).toHaveBeenCalledWith('/billing/fiscal-addon', { version: 'v3' });
});
