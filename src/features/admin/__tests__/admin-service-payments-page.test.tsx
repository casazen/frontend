import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@/config/detail-kinds';
import i18n from '@/i18n/config';
import { AdminServicePaymentsApi, type AdminServicePayment, type AdminServicePaymentRefund } from '@/api/admin-service-payments.api';
import { DetailDrawerHost } from '@/components/shared/detail-drawer/detail-drawer-host';
import { STAFF_DRAWER_KINDS } from '../service-payments/paths';
import { AdminServicePaymentsPage } from '../service-payments/admin-service-payments-page';

vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const payment: AdminServicePayment = {
  id: 'p1', serviceRequestId: 'r1', supplierName: 'Pulizie Lario Test', payerName: 'Agenzia Demo', serviceName: 'Pulizie dopo la partenza', category: 'cleaning',
  status: 'Released', paidVia: 'Stripe', amountCents: 17600, currency: 'EUR', commissionCents: 1600, netCents: 16000, refundedCents: 6000,
  paidAt: '2026-12-17T08:40:00Z', createdAt: '2026-12-17T08:12:00Z', fundsModel: 'PlatformHeld', capturedAt: '2026-12-17T08:40:00Z', releaseAt: null, releasedAt: '2026-12-19T17:35:00Z',
  stripePaymentIntentId: 'pi_TEST_204', stripeChargeId: 'ch_TEST_204', stripeTransferId: 'tr_TEST_204', transferGroup: 'service-request-TEST204', connectedAccountId: 'acct_TEST_LARIO',
  transferFailureCode: null, transferNextAttemptAt: null, cardDisputeId: null, cardDisputeStatus: null, cardDisputeAt: null, refundFailed: false,
};
const refund: AdminServicePaymentRefund = {
  id: 'f1', sequence: 1, amountCents: 6000, status: 'Succeeded', stripeRefundId: 're_TEST_204_1', failureCode: null, createdAt: '2026-12-19T17:21:00Z', completedAt: '2026-12-19T17:21:00Z',
};

function open(value: AdminServicePayment, refunds: AdminServicePaymentRefund[]) {
  vi.spyOn(AdminServicePaymentsApi, 'list').mockResolvedValue({ items: [value], totalCount: 1, page: 1, pageSize: 20 });
  vi.spyOn(AdminServicePaymentsApi, 'counts').mockResolvedValue({ all: 6, review: 2, held: 1, paid: 1, refunded: 2 });
  vi.spyOn(AdminServicePaymentsApi, 'get').mockResolvedValue({ payment: value, refunds });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: ['/app/admin/suppliers/payments'] }, createElement(AdminServicePaymentsPage), createElement(DetailDrawerHost, { kinds: STAFF_DRAWER_KINDS }))));
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('«Fornitori › Pagamenti» of the staff console', () => {
  it('shows for each payment where the money is, and the ids of every movement', async () => {
    open(payment, [refund]);
    const row = await screen.findByRole('row', { name: /Pulizie Lario Test/ });
    for (const text of ['176,00 €', '60,00 €', '100,00 €']) expect(row).toHaveTextContent(text);
    expect(screen.getByTestId('list-chip-Review')).toHaveTextContent('2');

    fireEvent.click(within(row).getByTestId('service-payments-open'));
    const movements = await screen.findByTestId('service-payment-movements', undefined, { timeout: 5000 });
    for (const id of ['pi_TEST_204', 'ch_TEST_204', 're_TEST_204_1', 'tr_TEST_204']) expect(movements).toHaveTextContent(id);
    expect(screen.getByTestId('service-payment-split')).toHaveTextContent('100,00 €');
    expect(screen.getByTestId('service-payment-split')).toHaveTextContent('16,00 €');
    expect(screen.queryByTestId('service-payment-retry')).not.toBeInTheDocument();
  });

  it('sends a refused refund again only after a confirmation, and never the guarantee', async () => {
    const send = vi.spyOn(AdminServicePaymentsApi, 'refund').mockResolvedValue({ ...refund, sequence: 2 });
    open({ ...payment, status: 'Disputed', refundedCents: 0, releasedAt: null, stripeTransferId: null, refundFailed: true }, [{ ...refund, status: 'Failed', stripeRefundId: null, failureCode: 'insufficient_funds' }]);
    fireEvent.click((await screen.findAllByTestId('service-payments-open'))[0]);
    expect(await screen.findByTestId('service-payment-next', undefined, { timeout: 5000 })).toHaveTextContent('60,00 €');
    fireEvent.click(screen.getByTestId('service-payment-retry'));
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Sì, invia il rimborso' }));
    await waitFor(() => expect(send).toHaveBeenCalledWith('p1', { amountCents: 6000, reason: 'Nuovo invio dopo un rimborso non riuscito', keepCommission: true }));
  });

  it('gives money back up to the price of the supplier: the guarantee stays with CasaZen', async () => {
    const send = vi.spyOn(AdminServicePaymentsApi, 'refund').mockResolvedValue(refund);
    open({ ...payment, status: 'Held', refundedCents: 0, releasedAt: null, stripeTransferId: null }, []);
    fireEvent.click((await screen.findAllByTestId('service-payments-open'))[0]);
    fireEvent.click(await screen.findByTestId('service-payment-refund', undefined, { timeout: 5000 }));
    const amount = await screen.findByTestId('service-refund-amount');
    expect(amount).toHaveValue('160');
    fireEvent.change(amount, { target: { value: '176' } });
    fireEvent.click(screen.getByTestId('service-refund-continue'));
    expect(screen.queryByTestId('service-refund-send')).not.toBeInTheDocument();
    fireEvent.change(amount, { target: { value: '160' } });
    fireEvent.click(screen.getByTestId('service-refund-continue'));
    fireEvent.click(await screen.findByTestId('service-refund-send'));
    await waitFor(() => expect(send).toHaveBeenCalledWith('p1', { amountCents: 16000, reason: null, keepCommission: true }));
  });
});
