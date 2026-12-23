import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { paymentsApi } from '@/api/payments.api';
import { paymentReceivablesApi } from '@/api/payment-receivables.api';
import { bookingsApi } from '@/api/bookings.api';
import { bookingWorkspaceApi } from '@/api/booking-workspace.api';
import { expectNoAxeViolations } from '@/test/axe';
import type { PaymentListItem } from '@/types';
import type { PaymentReceivable, PaymentReceivablePage } from '@/types/payment-receivables.types';
import { PaymentsPage } from '../payments-page';
import { actionOf, filterOf, groupByCurrency, pageOf, stateOf } from '../receivables/receivables-model';

vi.mock('@/api/payments.api', () => ({ paymentsApi: { getAll: vi.fn() } }));
vi.mock('@/api/payment-receivables.api', () => ({ paymentReceivablesApi: { list: vi.fn() } }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: { createPaymentLink: vi.fn() } }));
vi.mock('@/api/booking-workspace.api', () => ({ bookingWorkspaceApi: { remindPayment: vi.fn() } }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [] }) }));
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }),
  Toaster: () => null,
}));
vi.mock('@/hooks/use-list-views-scope', () => ({ useListViewsScope: () => ({ userId: 'auth0|tester', context: 'short-rent' }) }));
const permissions = vi.hoisted(() => ({ value: new Set(['payment.read', 'payment.write', 'booking.write']) }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: (_area: string, permission: string) => permissions.value.has(permission) }) }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => createElement('h1', null, title),
}));

const NOW = new Date('2026-12-18T10:00:00Z');

function receivable(overrides: Partial<PaymentReceivable>): PaymentReceivable {
  return {
    bookingId: 'b-0',
    bookingCode: 'TEST-24000',
    propertyId: 'prop-1',
    propertyName: 'Villa Ulivo',
    guestName: 'Ospite Test',
    checkInDate: '2026-12-20',
    checkOutDate: '2026-12-23',
    payer: 'guest',
    dueDate: '2026-12-20',
    currency: 'EUR',
    total: 1000,
    collected: 0,
    amount: 1000,
    status: 'due_soon',
    paymentLinkSentAt: null,
    ...overrides,
  };
}

const GRETA = receivable({ bookingId: 'b-greta', bookingCode: 'TEST-24117', guestName: 'Greta Lindqvist', dueDate: '2026-12-18', amount: 15, status: 'due_soon' });
const CHANNEL = receivable({ bookingId: 'b-greta', bookingCode: 'TEST-24117', guestName: 'Greta Lindqvist', payer: 'channel', amount: 960, status: 'from_channel' });
const LUKAS = receivable({ bookingId: 'b-lukas', bookingCode: 'TEST-24098', guestName: 'Lukas Brandt', propertyName: 'Casa Glicine', dueDate: '2026-12-16', amount: 410, status: 'overdue' });
const ANA = receivable({ bookingId: 'b-ana', bookingCode: 'TEST-24131', guestName: 'Ana Ruiz', amount: 1218, status: 'due_soon', paymentLinkSentAt: '2026-12-12T17:02:00Z' });
const HUGO = receivable({ bookingId: 'b-hugo', bookingCode: 'TEST-24135', guestName: 'Hugo Laurent', propertyName: 'Loft Funivia', currency: 'CHF', dueDate: '2026-12-21', amount: 320, status: 'due_soon' });

const PAGE: PaymentReceivablePage = {
  items: [GRETA, CHANNEL, LUKAS, ANA, HUGO],
  totalCount: 5,
  page: 1,
  pageSize: 50,
  totals: [
    { currency: 'EUR', amount: 2603, count: 4, overdueAmount: 410, overdueCount: 1 },
    { currency: 'CHF', amount: 320, count: 1, overdueAmount: 0, overdueCount: 0 },
  ],
};

const WAITING: PaymentListItem = {
  id: 'p-1', bookingId: 'b-lukas', bookingCode: 'TEST-24098', propertyId: 'prop-1', propertyName: 'Casa Glicine', guestName: 'Lukas Brandt',
  amount: 410, amountCents: 41000, refundedAmount: 0, refundedAmountCents: 0, currency: 'EUR', status: 'Pending', method: 'CashOnArrival',
  description: 'Soggiorno', transactionId: '', stripePaymentIntentId: null, processedAt: null, createdAt: '2026-12-01T09:00:00Z',
  bookingCheckIn: '2026-12-16', bookingCheckOut: '2026-12-19',
};

function Where() {
  return createElement('output', { 'data-testid': 'search' }, useLocation().search);
}

function renderPage(flag: boolean, initial = '/app/short-rent/payments?chip=toCollect') {
  vi.mocked(paymentsApi.getAll).mockResolvedValue([WAITING]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    createElement(
      I18nextProvider,
      { i18n },
      createElement(
        FeatureFlagsContext.Provider,
        { value: { flags: { ...DEFAULT_FEATURE_FLAGS, paymentReceivables: flag }, isLoading: false } },
        createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [initial] }, createElement(PaymentsPage), createElement(Where))),
      ),
    ),
  );
}

describe('the list «Da incassare»', { timeout: 20000 }, () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    window.localStorage.clear();
    window.sessionStorage.clear();
    permissions.value = new Set(['payment.read', 'payment.write', 'booking.write']);
    vi.mocked(paymentReceivablesApi.list).mockResolvedValue(PAGE);
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('asks nothing and draws nothing with the flag off', async () => {
    renderPage(false);
    await screen.findByTestId('payments-list');
    expect(screen.queryByTestId('payment-receivables')).not.toBeInTheDocument();
    expect(paymentReceivablesApi.list).not.toHaveBeenCalled();
  });

  it('draws one table per currency with its own total and states, never summing currencies', async () => {
    const { container } = renderPage(true);
    const eur = await screen.findByTestId('receivables-EUR-table');
    const chf = screen.getByTestId('receivables-CHF-table');
    expect(screen.getByRole('heading', { name: 'Da incassare · Euro' })).toBeInTheDocument();
    expect(screen.getByTestId('receivables-EUR-total')).toHaveTextContent(/2\.?603,00\s€/);
    expect(screen.getByTestId('receivables-CHF-total')).toHaveTextContent(/320,00\sCHF/);
    expect(within(eur).getByText('Totale in euro · 4 righe')).toBeInTheDocument();
    expect(screen.getByTestId('receivables-EUR-overdue')).toHaveTextContent(/di cui scaduto 410,00\s€/);
    expect(screen.queryByTestId('receivables-CHF-overdue')).not.toBeInTheDocument();

    const states = (row: string) => within(screen.getByTestId(row)).getByTestId('receivable-state').textContent;
    expect(states('receivable-row-b-greta-guest')).toBe('In scadenza');
    expect(states('receivable-row-b-greta-channel')).toBe('Dal canale');
    expect(states('receivable-row-b-lukas-guest')).toBe('Scaduto');
    expect(states('receivable-row-b-ana-guest')).toBe('Link inviato');
    expect(within(screen.getByTestId('receivable-row-b-greta-guest')).getByText('oggi')).toBeInTheDocument();
    expect(within(chf).getByText('Hugo Laurent')).toBeInTheDocument();
    expect(within(eur).queryByText('Hugo Laurent')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('says «di cui scaduto» under «In attesa di incasso»', async () => {
    vi.mocked(paymentReceivablesApi.list).mockImplementation(async ({ filter }) => (filter === 'overdue' ? { ...PAGE, totals: [PAGE.totals[0]] } : PAGE));
    renderPage(true, '/app/short-rent/payments');
    expect(await screen.findByTestId('payments-summary-waiting')).toHaveTextContent(/di cui scaduto 410,00\s€/);
    expect(paymentReceivablesApi.list).toHaveBeenCalledWith({ filter: 'overdue', page: 1, pageSize: 1 });
    expect(screen.queryByTestId('payment-receivables')).not.toBeInTheDocument();
  });

  it('filters with the pills, keeps the choice in the address and goes back to all', async () => {
    renderPage(true);
    await screen.findByTestId('receivables-EUR-table');
    fireEvent.click(screen.getByRole('button', { name: 'Scaduti' }));
    await waitFor(() => expect(paymentReceivablesApi.list).toHaveBeenCalledWith({ filter: 'overdue', page: 1, pageSize: 50 }));
    expect(screen.getByRole('button', { name: 'Scaduti' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('search').textContent).toContain('rf=overdue');
    fireEvent.click(screen.getByRole('button', { name: 'Scaduti' }));
    await waitFor(() => expect(screen.getByTestId('search').textContent).not.toContain('rf='));
  });

  it('shows the count of each pill when the server sends it, and the pills alone when it does not', async () => {
    vi.mocked(paymentReceivablesApi.list).mockResolvedValue({
      ...PAGE, counts: { all: 5, overdue: 3, due_soon: 2, link_sent: 1, from_guest: 4, from_channel: 1 },
    });
    renderPage(true);
    await screen.findByTestId('receivables-EUR-table');
    expect(screen.getByRole('button', { name: 'Scaduti 3' })).toBeInTheDocument();
    expect(screen.getByTestId('receivables-filter-link_sent-count')).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'Dal canale 1' })).toBeInTheDocument();
    cleanup();

    vi.mocked(paymentReceivablesApi.list).mockResolvedValue(PAGE);
    renderPage(true);
    await screen.findByTestId('receivables-EUR-table');
    expect(screen.getByRole('button', { name: 'Scaduti' })).toBeInTheDocument();
    expect(screen.queryByTestId('receivables-filter-overdue-count')).not.toBeInTheDocument();
  });

  it('pages through the rows', async () => {
    vi.mocked(paymentReceivablesApi.list).mockResolvedValue({ ...PAGE, totalCount: 120 });
    renderPage(true);
    const pages = await screen.findByTestId('receivables-pagination');
    expect(pages).toHaveTextContent('Pagina 1 di 3');
    fireEvent.click(within(pages).getByRole('button', { name: 'Successiva' }));
    await waitFor(() => expect(paymentReceivablesApi.list).toHaveBeenCalledWith({ filter: 'all', page: 2, pageSize: 50 }));
  });

  it('sends the link, reminds and records with the existing endpoints', async () => {
    vi.mocked(bookingsApi.createPaymentLink).mockResolvedValue({ bookingId: 'b-greta', paymentLinkUrl: 'https://example.com/pay', amount: 15, currency: 'EUR', sentAt: NOW.toISOString(), emailSent: true });
    vi.mocked(bookingWorkspaceApi.remindPayment).mockResolvedValue({ remindedAt: NOW.toISOString(), nextAllowedAt: NOW.toISOString(), link: { bookingId: 'b-ana', paymentLinkUrl: 'https://example.com/pay', amount: 1218, currency: 'EUR', sentAt: NOW.toISOString(), emailSent: true } });
    renderPage(true);
    const table = await screen.findByTestId('receivables-EUR-table');
    expect(within(screen.getByTestId('receivable-row-b-greta-channel')).queryByRole('button')).not.toBeInTheDocument();

    fireEvent.click(within(table).getByRole('button', { name: 'Invia link a Greta Lindqvist' }));
    await waitFor(() => expect(bookingsApi.createPaymentLink).toHaveBeenCalledWith('b-greta'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Link inviato all'ospite: potrà pagare il saldo online."));

    fireEvent.click(within(table).getByRole('button', { name: 'Sollecita Ana Ruiz' }));
    await waitFor(() => expect(bookingWorkspaceApi.remindPayment).toHaveBeenCalledWith('b-ana'));

    expect(within(table).getByRole('link', { name: "Registra l'incasso di Lukas Brandt" })).toHaveAttribute('href', '/app/short-rent/payments/create?bookingId=b-lukas');
  });

  it('offers no action to whoever may only read payments', async () => {
    permissions.value = new Set(['payment.read']);
    renderPage(true);
    const table = await screen.findByTestId('receivables-EUR-table');
    expect(within(table).queryAllByRole('button')).toHaveLength(0);
    expect(within(table).queryByRole('link', { name: /Registra/ })).not.toBeInTheDocument();
  });

  it('shows the error with «Riprova» and the empty filter with «Azzera i filtri»', async () => {
    vi.mocked(paymentReceivablesApi.list).mockRejectedValueOnce(new Error('down'));
    renderPage(true);
    expect(await screen.findByTestId('receivables-error')).toHaveTextContent('Impossibile caricare la lista da incassare.');
    cleanup();
    vi.mocked(paymentReceivablesApi.list).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 50, totals: [] });
    renderPage(true, '/app/short-rent/payments?chip=toCollect&rf=from_channel');
    const empty = await screen.findByTestId('receivables-empty');
    expect(empty).toHaveTextContent('Nessuna riga con questo filtro.');
    fireEvent.click(within(empty).getByRole('button', { name: 'Azzera i filtri' }));
    await waitFor(() => expect(screen.getByTestId('search').textContent).not.toContain('rf='));
  });
});

describe('the rules of the list «Da incassare»', () => {
  it('reads the filter and the page from the address', () => {
    expect(filterOf('due_soon')).toBe('due_soon');
    expect(filterOf('nonsense')).toBe('all');
    expect(pageOf('3')).toBe(3);
    expect(pageOf('-1')).toBe(1);
  });

  it('tells the state and the one action of a row', () => {
    expect(stateOf(LUKAS)).toBe('overdue');
    expect(stateOf({ ...LUKAS, paymentLinkSentAt: '2026-12-01T00:00:00Z' })).toBe('overdue');
    expect(stateOf(ANA)).toBe('linkSent');
    expect(stateOf(CHANNEL)).toBe('fromChannel');
    expect(stateOf({ ...GRETA, status: 'upcoming' })).toBe('upcoming');
    expect(actionOf(CHANNEL)).toBeNull();
    expect(actionOf(ANA)).toBe('remind');
    expect(actionOf(LUKAS)).toBe('record');
    expect(actionOf(GRETA)).toBe('sendLink');
  });

  it('groups the rows by currency in the order of the totals', () => {
    expect(groupByCurrency([HUGO, GRETA], ['EUR', 'CHF']).map((group) => group.currency)).toEqual(['EUR', 'CHF']);
    expect(groupByCurrency([HUGO], ['EUR', 'CHF']).map((group) => group.currency)).toEqual(['CHF']);
  });
});
