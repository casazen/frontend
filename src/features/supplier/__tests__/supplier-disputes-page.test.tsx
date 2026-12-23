import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { fetchSupplierInbox, fetchSupplierInboxCounts } from '@/services/supplier-api';
import type { SupplierServiceRequest } from '@/types/service-request';
import { SupplierDisputesPage } from '../disputes/supplier-disputes-page';

vi.mock('@/services/supplier-api', () => ({ fetchSupplierInbox: vi.fn(), fetchSupplierInboxCounts: vi.fn() }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));

const request = (id: string, status: string, refunded: number): SupplierServiceRequest => ({
  id, rentalContext: 'ShortRent', status: 'Completato', category: 'cleaning', urgency: 'Normal', createdAt: '2026-12-17T08:00:00Z', updatedAt: '2026-12-17T08:00:00Z', city: 'Livigno', contactDisclosed: true,
  serviceName: `Pulizie ${id}`, clientName: 'Agenzia Demo', paymentMode: 'Online', price: { currency: 'EUR' },
  dispute: { status, replyDueAt: '2026-12-19T19:10:00Z', redoAnswer: 'none', aiAppliesAt: null, reason: 'incomplete' },
  payment: { status: 'Disputed', amountCents: 17600, netCents: 16000, serviceRefundedCents: refunded },
});

beforeEach(async () => {
  await i18n.changeLanguage('it');
  vi.mocked(fetchSupplierInbox).mockResolvedValue({
    items: [request('a', 'AwaitingSupplier', 0), request('b', 'ResolvedForCustomer', 6000), request('c', 'ResolvedForCustomer', 16000), request('d', 'ResolvedForSupplier', 0)], total: 4, page: 1, pageSize: 20,
  });
  vi.mocked(fetchSupplierInboxCounts).mockResolvedValue({ toAnswer: 0, awaitingCustomer: 0, scheduled: 0, toCollect: 0, archive: 0, paymentsLate: 0, disputesToAnswer: 1, disputesInReview: 0, disputesClosed: 3 });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('«Contestazioni» of the supplier portal', () => {
  it('says for each complaint what to do and what the supplier is paid, and asks the server for the chosen ones', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: ['/app/supplier/disputes'] }, createElement(SupplierDisputesPage))));
    const page = await screen.findByTestId('supplier-disputes-page');
    await waitFor(() => expect(page).toHaveTextContent('Pulizie a'));
    expect(fetchSupplierInbox).toHaveBeenCalledWith({ dispute: 'tutte', page: 1, pageSize: 20 });
    for (const text of ['Fermi 160 €', 'Pagata in parte', '100 €', 'invece di 160 €', 'Non pagata', 'Pagata']) expect(page.textContent?.replace(/\u00a0/g, ' ')).toContain(text);
    expect(screen.getAllByTestId('dispute-a')[0]).toHaveAttribute('href', '/app/supplier/inbox/a?section=dispute');

    fireEvent.click(screen.getByRole('button', { name: /Da rispondere/ }));
    await waitFor(() => expect(fetchSupplierInbox).toHaveBeenCalledWith({ dispute: 'da-rispondere', page: 1, pageSize: 20 }));
  });
});
