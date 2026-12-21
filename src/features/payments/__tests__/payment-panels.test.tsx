import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { paymentsApi } from '@/api/payments.api';
import type { PaymentListItem } from '@/types';
import { PaymentCreatePage } from '../payment-create-page';
import { PaymentDetailPage } from '../payment-detail-page';
import { PaymentDrawerContent } from '../payment-drawer';
import { PaymentsPage } from '../payments-page';
import { neighbours, paymentPanelHref, recordPaymentPanelHref } from '../lib/payment-panels';

vi.mock('@/api/payments.api', () => ({ paymentsApi: { getAll: vi.fn(), getById: vi.fn() } }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [] }) }));
vi.mock('@/queries/use-bookings', () => ({ useBookings: () => ({ data: { items: [] }, isLoading: false, isError: false }) }));
vi.mock('@/hooks/use-list-views-scope', () => ({ useListViewsScope: () => ({ userId: 'auth0|tester', context: 'short-rent' }) }));
vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: ReactNode }) => createElement('div', null, children) }));

const api = vi.mocked(paymentsApi);
const PAYMENTS = '/app/short-rent/payments';

function item(id: string, guestName: string, processedAt: string): PaymentListItem {
  return {
    id, bookingId: `b-${id}`, bookingCode: `TEST-${id}`, propertyId: 'p1', propertyName: 'Villa Test', guestName, amount: 30, amountCents: 3000, refundedAmount: 0, refundedAmountCents: 0,
    currency: 'EUR', status: 'Completed', method: 'CreditCard', description: '', stripePaymentIntentId: null, processedAt, createdAt: processedAt, bookingCheckIn: '2026-10-01', bookingCheckOut: '2026-10-03',
  };
}

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}

function wrap(ui: ReactNode, path: string, flags: Partial<FeatureFlags> = { paymentDetailPanels: true }, routePath = '*') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={routePath} element={ui} />
            {routePath === PAYMENTS ? null : <Route path={PAYMENTS} element={<Where />} />}
          </Routes>
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  api.getAll.mockResolvedValue([item('a', 'Anna Test', '2026-10-03T10:00:00Z'), item('b', 'Bruno Test', '2026-10-02T10:00:00Z'), item('c', 'Carla Test', '2026-10-01T10:00:00Z')] as never);
  api.getById.mockImplementation(async (id: string) => ({ ...item(id, '', '2026-10-02T10:00:00Z'), updatedAt: '2026-10-02T10:00:00Z' }) as never);
});
afterEach(cleanup);

describe('the addresses of the payment panels', () => {
  it('builds the panel addresses and keeps the filters of the list', () => {
    expect(paymentPanelHref('p1')).toBe('/app/short-rent/payments?detail=payment:p1');
    expect(recordPaymentPanelHref('b1', '?chip=toCollect')).toBe('/app/short-rent/payments?chip=toCollect&task=record-payment&booking=b1');
    expect(neighbours([{ id: 'a' }, { id: 'b' }, { id: 'c' }], 'b')).toEqual({ index: 1, previous: { id: 'a' }, next: { id: 'c' } });
    expect(neighbours([{ id: 'a' }], 'x').index).toBe(-1);
  });

  it('opens the record panel from the old create address, with the booking', async () => {
    wrap(<PaymentCreatePage />, '/app/short-rent/payments/create?bookingId=b-9', undefined, '/app/short-rent/payments/create');
    expect(await screen.findByTestId('where')).toHaveTextContent('/app/short-rent/payments?task=record-payment&booking=b-9');
  });

  it('opens the detail panel from the old detail address, and the full page with view=page', async () => {
    wrap(<PaymentDetailPage />, '/app/short-rent/payments/p1', undefined, '/app/short-rent/payments/:id');
    expect(await screen.findByTestId('where')).toHaveTextContent('/app/short-rent/payments?detail=payment:p1');
    cleanup();
    wrap(<PaymentDetailPage />, '/app/short-rent/payments/p1?view=page', undefined, '/app/short-rent/payments/:id');
    expect(await screen.findByText('Pagamento #p1')).toBeInTheDocument();
  });

  it('keeps the pages as they were with the flag off', async () => {
    wrap(<PaymentDetailPage />, '/app/short-rent/payments/p1', {}, '/app/short-rent/payments/:id');
    expect(await screen.findByText('Pagamento #p1')).toBeInTheDocument();
    expect(screen.queryByTestId('where')).toBeNull();
  });
});

describe('the payment panel', () => {
  it('shows the guest, the amount and its place in the filtered list, with the arrows', async () => {
    wrap(<PaymentDrawerContent id="b" close={vi.fn()} />, '/app/short-rent/payments?chip=all&detail=payment:b', undefined, PAYMENTS);
    expect(await screen.findByTestId('payment-panel-position')).toHaveTextContent('Tutti · 2 di 3');
    expect(screen.getByTestId('payment-panel-headline')).toHaveTextContent('Bruno Test · 30,00 €');
    expect(screen.getByTestId('payment-panel-previous')).toBeEnabled();
    expect(screen.getByTestId('payment-panel-next')).toBeEnabled();
  });

  it('has no arrows when the payment is not in the list on screen', async () => {
    wrap(<PaymentDrawerContent id="z" close={vi.fn()} />, '/app/short-rent/payments?chip=all&detail=payment:z', undefined, PAYMENTS);
    await screen.findByTestId('payment-panel');
    expect(screen.queryByTestId('payment-panel-position')).toBeNull();
  });
});

describe('Incassi with the panels', () => {
  it('opens «Registra un incasso» over the list from the header, keeping the filters', async () => {
    wrap(<><PaymentsPage /><Where /></>, '/app/short-rent/payments?chip=all', undefined, PAYMENTS);
    fireEvent.click(await screen.findByTestId('payments-record'));
    expect(await screen.findByTestId('record-payment-panel')).toBeInTheDocument();
    expect(screen.getAllByTestId('where')[0]).toHaveTextContent('chip=all&task=record-payment');
    expect(screen.getByText('Non ci sono prenotazioni su cui registrare un incasso')).toBeInTheDocument();
  });

  it('opens the record panel from the address with its booking', async () => {
    wrap(<PaymentsPage />, '/app/short-rent/payments?task=record-payment&booking=b-1', undefined, PAYMENTS);
    expect(await screen.findByTestId('record-payment-panel')).toBeInTheDocument();
  });

  it('keeps the link to the create page with the flag off', async () => {
    wrap(<PaymentsPage />, '/app/short-rent/payments?task=record-payment', {}, PAYMENTS);
    expect(await screen.findByTestId('payments-record')).toHaveAttribute('href', '/app/short-rent/payments/create');
    expect(screen.queryByTestId('record-payment-panel')).toBeNull();
  });
});
