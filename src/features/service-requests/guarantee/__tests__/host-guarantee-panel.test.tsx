import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import {
  confirmHostServiceOk,
  fetchHostServicePayment,
  fetchHostServiceProblem,
  reportHostServiceProblem,
  withdrawHostServiceProblem,
  type HostServicePayment,
  type HostServiceProblem,
} from '@/api/service-guarantee.api';
import type { ServiceRequest } from '@/types/service-request';
import { HostGuaranteePanel } from '../host-guarantee-panel';

vi.mock('@/api/service-guarantee.api', () => ({
  fetchHostServicePayment: vi.fn(),
  fetchHostServiceProblem: vi.fn(),
  confirmHostServiceOk: vi.fn(),
  reportHostServiceProblem: vi.fn(),
  withdrawHostServiceProblem: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const request = { id: 'sr-1', status: 'Completato' } as ServiceRequest;

const held: HostServicePayment = {
  status: 'Held',
  heldByCasaZen: true,
  guaranteed: true,
  amountCents: 11000,
  guaranteeCents: 1000,
  refundedCents: 0,
  releaseAt: '2026-12-05T10:00:00Z',
  canConfirmOk: true,
  canReportProblem: true,
};

const problem: HostServiceProblem = {
  id: 'd1',
  status: 'AwaitingSupplier',
  reason: 'incomplete',
  openedBy: 'host',
  noShow: false,
  text: 'Mancano le finestre.',
  openedAt: '2026-12-04T12:00:00Z',
  supplierReplyDueAt: '2026-12-05T12:00:00Z',
  supplierReplied: false,
  resolvedAt: null,
  refundCents: null,
  settled: false,
};

function renderPanel(shown: ServiceRequest = request, canAct = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(HostGuaranteePanel, { context: 'short-rent', request: shown, canAct })));
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(fetchHostServicePayment).mockResolvedValue(held);
  vi.mocked(fetchHostServiceProblem).mockResolvedValue(null);
  vi.mocked(confirmHostServiceOk).mockResolvedValue(request);
  vi.mocked(reportHostServiceProblem).mockResolvedValue(problem);
  vi.mocked(withdrawHostServiceProblem).mockResolvedValue({ ...problem, status: 'Withdrawn' });
});

afterEach(() => {
  cleanup();
});

describe('The guarantee of CasaZen on a marketplace job, as the host sees it (decision of 2026-12-04)', () => {
  it('Panel_BeforeTheJobIsDone_AsksNothing', () => {
    renderPanel({ ...request, status: 'PresoInCarico' });

    expect(fetchHostServicePayment).not.toHaveBeenCalled();
    expect(screen.queryByTestId('host-guarantee-panel')).not.toBeInTheDocument();
  });

  it('Panel_HeldPayment_ShowsTheTotalTheGuaranteeAndUntilWhenCasaZenHoldsTheMoney', async () => {
    renderPanel();

    const panel = await screen.findByTestId('host-guarantee-panel');
    expect(fetchHostServicePayment).toHaveBeenCalledWith('short-rent', 'sr-1');
    expect(panel).toHaveTextContent(/110/);
    expect(panel).toHaveTextContent(i18n.t('serviceGuarantee.guarantee'));
    expect(screen.getByTestId('host-guarantee-text')).toHaveTextContent(i18n.t('serviceGuarantee.refundRule'));
    expect(screen.getByTestId('host-guarantee-confirm-ok')).toBeInTheDocument();
    expect(screen.getByTestId('host-guarantee-report')).toBeInTheDocument();
  });

  it('Panel_PaymentOutsideCasaZen_ShowsNothing', async () => {
    vi.mocked(fetchHostServicePayment).mockResolvedValue(null);
    renderPanel();

    await waitFor(() => expect(fetchHostServicePayment).toHaveBeenCalled());
    expect(screen.queryByTestId('host-guarantee-panel')).not.toBeInTheDocument();
  });

  it('Panel_TuttoAPosto_ReleasesThePaymentAfterTheHostConfirms', async () => {
    renderPanel();
    fireEvent.click(await screen.findByTestId('host-guarantee-confirm-ok'));

    fireEvent.click(within(screen.getByTestId('host-guarantee-confirm-dialog')).getByTestId('host-guarantee-confirm-send'));

    await waitFor(() => expect(confirmHostServiceOk).toHaveBeenCalledWith('short-rent', 'sr-1'));
  });

  it('Panel_ReportProblem_NeedsAReasonAndTheWordsForOther', async () => {
    renderPanel();
    fireEvent.click(await screen.findByTestId('host-guarantee-report'));
    const dialog = screen.getByTestId('host-guarantee-report-dialog');

    fireEvent.click(within(dialog).getByTestId('host-guarantee-report-send'));
    expect(within(dialog).getByText(i18n.t('serviceGuarantee.report.reasonRequired'))).toBeInTheDocument();

    fireEvent.click(within(dialog).getByLabelText(i18n.t('supplierSite.request.dispute.reasons.other')));
    fireEvent.click(within(dialog).getByTestId('host-guarantee-report-send'));
    expect(within(dialog).getByText(i18n.t('serviceGuarantee.report.textRequired'))).toBeInTheDocument();
    expect(reportHostServiceProblem).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByLabelText(i18n.t('supplierSite.request.dispute.reasons.incomplete')));
    fireEvent.change(within(dialog).getByTestId('host-guarantee-report-text'), { target: { value: ' Mancano le finestre. ' } });
    fireEvent.click(within(dialog).getByTestId('host-guarantee-report-send'));

    await waitFor(() => expect(reportHostServiceProblem).toHaveBeenCalledWith('short-rent', 'sr-1', 'incomplete', 'Mancano le finestre.'));
  });

  it('Panel_OpenProblem_ShowsItsStateAndCanBeWithdrawn', async () => {
    vi.mocked(fetchHostServicePayment).mockResolvedValue({ ...held, status: 'Disputed', canConfirmOk: false, canReportProblem: false });
    vi.mocked(fetchHostServiceProblem).mockResolvedValue(problem);
    renderPanel();

    const note = await screen.findByTestId('host-guarantee-problem');
    expect(note).toHaveAttribute('data-status', 'AwaitingSupplier');
    expect(note).toHaveTextContent(i18n.t('supplierSite.request.dispute.reasons.incomplete'));
    expect(screen.queryByTestId('host-guarantee-confirm-ok')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('host-guarantee-withdraw'));

    await waitFor(() => expect(withdrawHostServiceProblem).toHaveBeenCalledWith('short-rent', 'sr-1'));
  });

  it('Panel_WithoutThePermission_ShowsTheGuaranteeButNoAction', async () => {
    renderPanel(request, false);

    await screen.findByTestId('host-guarantee-panel');
    expect(screen.queryByTestId('host-guarantee-confirm-ok')).not.toBeInTheDocument();
    expect(screen.queryByTestId('host-guarantee-report')).not.toBeInTheDocument();
  });
});
