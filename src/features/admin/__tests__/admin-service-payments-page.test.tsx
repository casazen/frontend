import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { ApiClient } from '@/api/client';
import type { AdminServicePayment, AdminServicePaymentRefund } from '@/api/admin-service-payments.api';
import { AdminServicePaymentsPage } from '../admin-service-payments-page';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), getBlob: vi.fn() } }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const base: AdminServicePayment = {
  id: 'p1', serviceRequestId: '3f2a90b1-0001', supplierOrgId: 's1', supplierName: 'TEST Pulizie', payerOrgId: 'o1', payerName: 'TEST Agenzia', status: 'Held', paidVia: 'Stripe',
  amountCents: 11000, currency: 'EUR', commissionPercent: 10, commissionCents: 1000, netCents: 10000, refundedCents: 0, commissionRefundedCents: 0,
  requestedAt: '2026-12-14T09:00:00Z', lateAt: null, paidAt: '2026-12-15T09:00:00Z', failureCode: null, stripePaymentIntentId: 'pi_TEST1', connectedAccountId: 'acct_TEST1',
  createdAt: '2026-12-14T09:00:00Z', fundsModel: 'PlatformHeld', capturedAt: '2026-12-15T09:00:00Z', releaseAt: '2026-12-24T09:00:00Z', releasedAt: null, stripeTransferId: null,
  transferAttempts: 0, transferFailureCode: null, transferNextAttemptAt: null, cardDisputeId: null, cardDisputeStatus: null, cardDisputeAt: null,
};
const refund: AdminServicePaymentRefund = {
  id: 'f1', sequence: 1, amountCents: 4000, status: 'Failed', origin: 'Admin', stripeRefundId: 're_TEST1', failureCode: 'expired_or_canceled_card', reason: null,
  commissionRefundedCents: 0, createdAt: '2026-12-16T09:00:00Z', completedAt: null,
};
let refunds: AdminServicePaymentRefund[] = [];
const COUNTS: Record<string, number> = { NeedsReview: 1, TransferFailed: 2, Disputed: 3, Held: 4 };

const listCalls = () => vi.mocked(ApiClient.get).mock.calls.filter(([url]) => url === '/admin/supplier-payments').map(([, params]) => params as Record<string, unknown>).filter((params) => params.pageSize !== 1);

async function openPayment() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><AdminServicePaymentsPage /></MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click((await screen.findAllByTestId('service-payment-open-p1'))[0]);
  return screen.findByTestId('service-payment-panel');
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  refunds = [];
  vi.mocked(ApiClient.get).mockImplementation(async (url, params) => {
    if (url === '/admin/service-payments/p1') return { payment: base, refunds };
    const { status, pageSize } = params as { status?: string; pageSize: number };
    return { items: pageSize === 1 || (status && status !== base.status) ? [] : [base], totalCount: status ? (COUNTS[status] ?? 0) : 20, page: 1, pageSize };
  });
});
afterEach(cleanup);

describe('«Pagamenti» of the staff console', () => {
  it('counts each group with the statuses of the server and asks for one status at a time', async () => {
    await openPayment();
    await waitFor(() => expect(screen.getByTestId('list-chip-check')).toHaveTextContent('6'));
    expect(screen.getByTestId('list-chip-held')).toHaveTextContent('7');

    fireEvent.click(screen.getByTestId('list-chip-held'));

    await waitFor(() => expect(listCalls().map((params) => params.status)).toEqual([undefined, 'Held', 'Disputed']));
  });

  it('says where the money is', async () => {
    const panel = await openPayment();
    expect(within(panel).getByTestId('service-payment-split')).toHaveTextContent(/Sul conto Stripe di CasaZen110\s?€Totale pagato110\s?€/);
    expect(within(panel).getByText('pi_TEST1')).toBeInTheDocument();
  });

  it('refunds only after the amount is confirmed, and never says it is done while Stripe is working', async () => {
    vi.mocked(ApiClient.post).mockResolvedValue({ ...refund, status: 'Pending' });
    await openPayment();
    fireEvent.click(await screen.findByTestId('service-payment-refund'));
    expect(screen.getByTestId('service-refund-amount')).toHaveValue('100');
    fireEvent.change(screen.getByTestId('service-refund-amount'), { target: { value: '100,01' } });
    fireEvent.click(screen.getByTestId('service-refund-continue'));
    expect(screen.queryByTestId('service-refund-send')).not.toBeInTheDocument();

    fireEvent.change(screen.getByTestId('service-refund-amount'), { target: { value: '40' } });
    fireEvent.click(screen.getByTestId('service-refund-continue'));
    expect(ApiClient.post).not.toHaveBeenCalled();
    expect(screen.getByTestId('service-refund-dialog')).toHaveTextContent(/TEST Agenzia riceve 40\s?€/);
    fireEvent.click(screen.getByTestId('service-refund-send'));

    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/admin/service-payments/p1/refund', { amountCents: 4000, reason: null, keepCommission: true }));
    await waitFor(() => expect(toast.info).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('does not offer to send again when the answer was lost', async () => {
    vi.mocked(ApiClient.post).mockRejectedValue(new Error('network'));
    await openPayment();
    fireEvent.click(await screen.findByTestId('service-payment-refund'));
    fireEvent.click(screen.getByTestId('service-refund-continue'));
    fireEvent.click(screen.getByTestId('service-refund-send'));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(i18n.t('admin.servicePayments.refund.unknown')));
    expect(screen.queryByTestId('service-refund-dialog')).not.toBeInTheDocument();
  });

  it('sends a refused refund again with the same amount', async () => {
    refunds = [refund];
    vi.mocked(ApiClient.post).mockResolvedValue({ ...refund, id: 'f2', status: 'Succeeded' });
    const panel = await openPayment();
    expect(within(panel).getByTestId('service-payment-notice')).toHaveAttribute('data-notice', 'refundFailed');
    fireEvent.click(await screen.findByTestId('service-payment-refund-again'));
    expect(screen.getByTestId('service-refund-send')).toHaveTextContent(/40\s?€/);
    fireEvent.click(screen.getByTestId('service-refund-send'));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/admin/service-payments/p1/refund', { amountCents: 4000, reason: null, keepCommission: true }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });
});
