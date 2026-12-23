import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { platformFiscalApi as api, type PlatformBill } from '@/api/platform-fiscal.api';
import i18n from '@/i18n/config';
import { PlatformFiscalPage } from './platform-fiscal-page';

vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock('@/api/platform-fiscal.api', () => ({ platformFiscalApi: { list: vi.fn(), detail: vi.fn(), action: vi.fn(), closeMonth: vi.fn() } }));

const bill: PlatformBill = {
  id: 'example', kind: 'subscription', party: 'TEST Agenzia', origin: 'in_example', number: 'CZ/2026/000001',
  createdAt: '2026-11-02T11:30:00Z', issueDate: '2026-11-02', currency: 'EUR', net: 100, vat: 22, total: 122,
  commissionAmount: null, status: 'rejected', problem: '00311', assigned: false, automated: true,
};

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><PlatformFiscalPage /></QueryClientProvider>);
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(api.list).mockResolvedValue({ items: [bill], total: 1 });
});
afterEach(cleanup);

it('filters the rejection queue and reserves correction for the operator who claimed the invoice', async () => {
  vi.mocked(api.detail).mockResolvedValue({ invoice: bill, attempts: [], movements: [], assignedToMe: false });
  show();
  fireEvent.click(screen.getAllByText(i18n.t('platformFiscal.rejections'))[0]);
  await waitFor(() => expect(api.list).toHaveBeenCalledWith('staff', 1, { origin: undefined, state: 'rejected' }));
  fireEvent.click((await screen.findAllByRole('button', { name: bill.number! }))[0]);
  const [claim] = await screen.findAllByRole('button', { name: i18n.t('platformFiscal.claim') });
  expect(screen.queryByLabelText(i18n.t('platformFiscal.code'))).toBeNull();
  vi.mocked(api.detail).mockResolvedValue({ invoice: { ...bill, assigned: true }, attempts: [], movements: [], assignedToMe: true });
  fireEvent.click(claim);
  const code = await screen.findByLabelText(i18n.t('platformFiscal.code'));
  fireEvent.change(code, { target: { value: 'abc1234' } });
  fireEvent.click(screen.getByText(i18n.t('platformFiscal.resend')));
  await waitFor(() => expect(api.action).toHaveBeenCalledWith(bill.id, 'correct', 'ABC1234', '', ''));
});

it('closes the selected completed month and shows the number of invoices created', async () => {
  vi.mocked(api.closeMonth).mockResolvedValue({ created: 2 });
  show();
  fireEvent.change(screen.getByLabelText(i18n.t('platformFiscal.period')), { target: { value: '2025-11' } });
  fireEvent.click(screen.getByText(i18n.t('platformFiscal.runClose')));
  expect(api.closeMonth).not.toHaveBeenCalled();
  const confirmation = within(await screen.findByRole('dialog', { name: 'Elabori novembre 2025?' }));
  fireEvent.click(confirmation.getByRole('button', { name: i18n.t('platformFiscal.runClose') }));
  expect(await screen.findByText(i18n.t('platformFiscal.created', { count: 2 }))).toBeInTheDocument();
  expect(api.closeMonth).toHaveBeenCalledWith('2025-11');
});

it('shows confirmed preservation in the staff registry', async () => {
  const invoice = { ...bill, status: 'delivered', problem: null, sdiPreservedAt: '2026-12-13T10:00:00Z', sdiPreservationReceipt: 'test-receipt' };
  vi.mocked(api.list).mockResolvedValue({ items: [invoice], total: 1 });
  vi.mocked(api.detail).mockResolvedValue({ invoice, attempts: [], movements: [], assignedToMe: false });
  show();
  fireEvent.click((await screen.findAllByRole('button', { name: bill.number! }))[0]);
  expect(await screen.findByText(/test-receipt/)).toBeInTheDocument();
});
