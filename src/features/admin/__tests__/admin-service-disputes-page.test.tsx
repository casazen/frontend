import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { AdminServiceDisputesApi, type AdminServiceDispute, type AdminServiceDisputeDetail } from '@/api/admin-service-disputes.api';
import { fetchSupplierAudit } from '@/services/supplier-api';
import { AdminServiceDisputesPage } from '../admin-service-disputes-page';

vi.mock('@/services/supplier-api', () => ({ fetchSupplierAudit: vi.fn() }));
vi.mock('@/api/admin-service-disputes.api', () => ({ AdminServiceDisputesApi: { list: vi.fn(), get: vi.fn(), resolve: vi.fn() } }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const summary: AdminServiceDispute = {
  id: 'd1',
  serviceRequestId: 'r1',
  paymentId: 'p1',
  supplierOrgId: 's1',
  supplierName: 'TEST Pulizie',
  status: 'AwaitingDecision',
  reason: 'poor_quality',
  openedBy: 'host',
  noShow: false,
  openedAt: '2026-12-03T10:00:00Z',
  supplierReplyDueAt: '2026-12-04T10:00:00Z',
  supplierRepliedAt: '2026-12-03T18:00:00Z',
  decisionDueAt: '2026-12-06T10:00:00Z',
  overdue: false,
  resolvedAt: null,
  amountCents: 11000,
  netCents: 10000,
  refundedCents: 0,
  refundableCents: 10000,
  decidedRefundCents: null,
  settled: false,
  guaranteed: true,
};

const detail: AdminServiceDisputeDetail = {
  ...summary,
  paymentStatus: 'Disputed',
  commissionCents: 1000,
  serviceName: 'Pulizia di fine soggiorno',
  requestStatus: 'Completato',
  scheduledEndUtc: '2026-12-03T09:00:00Z',
  customerText: 'Il bagno non è stato pulito.',
  supplierReply: 'Il bagno era chiuso a chiave.',
  adminNote: null,
  resolvedByUserId: null,
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(AdminServiceDisputesPage)));
}

async function openDispute() {
  renderPage();
  fireEvent.click(await screen.findByTestId('service-disputes-open'));
  return screen.findByTestId('service-dispute-resolve');
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(AdminServiceDisputesApi.list).mockResolvedValue({ items: [summary], totalCount: 1, page: 1, pageSize: 20 });
  vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue(detail);
  vi.mocked(AdminServiceDisputesApi.resolve).mockResolvedValue({ ...detail, status: 'ResolvedForCustomer', decidedRefundCents: 4000 });
});

afterEach(() => {
  cleanup();
});

describe('«Contestazioni» of the staff console (guarantee, decision of 2026-12-04)', () => {
  it('AdminServiceDisputes_OpensOnTheDisputesToDecide_WithWhatCanStillBeRefunded', async () => {
    renderPage();

    const rows = await screen.findAllByTestId('service-disputes-row');
    expect(AdminServiceDisputesApi.list).toHaveBeenCalledWith({ openOnly: true, page: 1, pageSize: 20 });
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText('TEST Pulizie')).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent(i18n.t('supplierSite.request.dispute.reasons.poor_quality'));
    expect(rows[0]).toHaveTextContent(i18n.t('admin.serviceDisputes.status.AwaitingDecision'));
    expect(rows[0]).toHaveTextContent(/100/);
  });

  it('AdminServiceDisputes_Row_ShowsTheSupplierInitialsAndEachStateWithAnIconAndItsWords', async () => {
    vi.mocked(AdminServiceDisputesApi.list).mockResolvedValue({ items: [{ ...summary, overdue: true }], totalCount: 1, page: 1, pageSize: 20 });
    renderPage();

    const [row] = await screen.findAllByTestId('service-disputes-row');
    const initials = row.querySelector('[data-monogram]');
    expect(initials).toHaveTextContent('TP');
    expect(initials).toHaveAttribute('aria-hidden', 'true');
    const state = within(row).getByText(i18n.t('admin.serviceDisputes.status.AwaitingDecision')).parentElement;
    expect(state?.querySelector('svg.lucide-scale')).not.toBeNull();
    const overdue = within(row).getByText(i18n.t('admin.serviceDisputes.overdue')).parentElement;
    expect(overdue?.querySelector('svg')).not.toBeNull();
  });

  it('AdminServiceDisputes_AllShowsTheDecidedOnesToo', async () => {
    renderPage();
    await screen.findAllByTestId('service-disputes-row');

    fireEvent.click(screen.getByTestId('service-disputes-filter-all'));

    await waitFor(() => expect(AdminServiceDisputesApi.list).toHaveBeenLastCalledWith({ openOnly: false, page: 1, pageSize: 20 }));
  });

  it('AdminServiceDisputes_Detail_ShowsBothPartiesAndTheGuaranteeCasaZenKeeps', async () => {
    const form = await openDispute();

    expect(screen.getByTestId('service-dispute-customer-text')).toHaveTextContent('Il bagno non è stato pulito.');
    expect(screen.getByTestId('service-dispute-supplier-reply')).toHaveTextContent('Il bagno era chiuso a chiave.');
    expect(screen.getByText(i18n.t('admin.serviceDisputes.detail.guarantee'))).toBeInTheDocument();

    fireEvent.click(within(form).getByTestId('service-dispute-outcome-for_customer'));
    expect(within(form).getByTestId('service-dispute-amount')).toHaveValue('100');
    expect(form).toHaveTextContent(/la garanzia resta a CasaZen/);
  });

  it('AdminServiceDisputes_ForTheCustomer_NeverMoreThanTheSupplierPrice', async () => {
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-outcome-for_customer'));
    fireEvent.change(within(form).getByTestId('service-dispute-amount'), { target: { value: '110' } });

    fireEvent.click(within(form).getByTestId('service-dispute-send'));

    expect(await within(form).findByRole('alert')).toBeInTheDocument();
    expect(AdminServiceDisputesApi.resolve).not.toHaveBeenCalled();
  });

  it('AdminServiceDisputes_ForTheCustomer_SendsThePartialRefundInCentsAndTheNote', async () => {
    const decided: AdminServiceDisputeDetail = { ...detail, status: 'ResolvedForCustomer', decidedRefundCents: 4000 };
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValueOnce(detail).mockResolvedValue(decided);
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-outcome-for_customer'));
    fireEvent.change(within(form).getByTestId('service-dispute-amount'), { target: { value: '40' } });
    fireEvent.change(within(form).getByTestId('service-dispute-note'), { target: { value: '  Foto del cliente chiare.  ' } });

    fireEvent.click(within(form).getByTestId('service-dispute-send'));

    await waitFor(() =>
      expect(AdminServiceDisputesApi.resolve).toHaveBeenCalledWith('d1', { outcome: 'for_customer', refundCents: 4000, note: 'Foto del cliente chiare.' }),
    );
    expect(await screen.findByTestId('service-dispute-outcome')).toHaveTextContent(/40/);
  });

  it('AdminServiceDisputes_ForTheSupplier_SendsNoRefund', async () => {
    vi.mocked(AdminServiceDisputesApi.resolve).mockResolvedValue({ ...detail, status: 'ResolvedForSupplier' });
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-outcome-for_supplier'));

    fireEvent.click(within(form).getByTestId('service-dispute-send'));

    await waitFor(() => expect(AdminServiceDisputesApi.resolve).toHaveBeenCalledWith('d1', { outcome: 'for_supplier', refundCents: null, note: null }));
  });

  it('AdminServiceDisputes_WhileTheSupplierHasTime_NothingCanBeDecided', async () => {
    vi.mocked(AdminServiceDisputesApi.list).mockResolvedValue({ items: [{ ...summary, status: 'AwaitingSupplier' }], totalCount: 1, page: 1, pageSize: 20 });
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue({ ...detail, status: 'AwaitingSupplier', supplierReply: null, supplierRepliedAt: null });
    renderPage();

    fireEvent.click(await screen.findByTestId('service-disputes-open'));

    expect(await screen.findByTestId('service-dispute-detail')).toHaveAttribute('data-status', 'AwaitingSupplier');
    expect(screen.queryByTestId('service-dispute-resolve')).not.toBeInTheDocument();
    expect(screen.getByTestId('service-dispute-supplier-reply')).toHaveTextContent(/prima di allora non si decide/);
  });
});

it('fetches the audit only on demand for the supplier in the dispute without deciding', async () => {
  vi.mocked(fetchSupplierAudit).mockResolvedValue([]);
  await openDispute();
  expect(fetchSupplierAudit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: i18n.t('admin.suppliers.audit.title', { name: 'TEST Pulizie' }) }));
  expect(await screen.findByTestId('supplier-audit-empty')).toBeVisible();
  expect(fetchSupplierAudit).toHaveBeenCalledWith('s1');
  expect(AdminServiceDisputesApi.resolve).not.toHaveBeenCalled();
});
