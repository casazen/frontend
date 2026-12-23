import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { saveBlobAs } from '@/lib/file-download';
import { CommissionAddressForm } from '@/features/supplier/payments/commission-address';
import { SupplierPlatformInvoices } from './platform-fiscal-page';

vi.mock('@/queries/supplier/use-profile', () => ({ useSupplierProfile: () => ({ data: { orgId: 'supplier' } }) }));
vi.mock('@/lib/file-download', () => ({ saveBlobAs: vi.fn() }));
vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), getBlob: vi.fn(), put: vi.fn() } }));

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});
afterEach(cleanup);

it('reads and downloads commission invoices from the linked supplier without sending tenant or revision IDs', async () => {
  const file = new Blob(['<test/>']);
  vi.mocked(ApiClient.get).mockResolvedValue({
    items: [{ id: 'invoice-1', kind: 'commission', number: 'CZ/2026/42', origin: '2026-10', status: 'delivered', automated: true, total: 25, currency: 'EUR' }],
    total: 1,
  });
  vi.mocked(ApiClient.getBlob).mockResolvedValue(file);
  render(<QueryClientProvider client={new QueryClient()}><SupplierPlatformInvoices /></QueryClientProvider>);
  fireEvent.click(await screen.findByText(i18n.t('platformFiscal.xml')));
  expect(ApiClient.get).toHaveBeenCalledWith('/supplier/commission-invoices', { page: 1 });
  await waitFor(() => expect(saveBlobAs).toHaveBeenCalledWith(file, 'fattura-invoice-1.xml'));
  expect(ApiClient.getBlob).toHaveBeenCalledWith('/supplier/commission-invoices/invoice-1/xml');
  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([i18n.t('platformFiscal.xml')]);
});

it('saves the supplier tax address separately from the subscription profile and payout account', async () => {
  vi.mocked(ApiClient.get).mockResolvedValue({ street: 'Via Test', city: 'Roma', country: 'IT', postalCode: '00100' });
  render(<QueryClientProvider client={new QueryClient()}><CommissionAddressForm orgId="supplier" /></QueryClientProvider>);
  fireEvent.click(screen.getByText(i18n.t('platformFiscal.address')));
  fireEvent.change(await screen.findByLabelText(i18n.t('accountBilling.data.sdi')), { target: { value: 'ABC1234' } });
  fireEvent.click(screen.getByText(i18n.t('billing.profile.save')));
  await screen.findByText(i18n.t('platformFiscal.saved'));
  expect(ApiClient.put).toHaveBeenCalledWith('/supplier/commission-invoices/address', expect.objectContaining({ country: 'IT', recipientCode: 'ABC1234' }));
});
