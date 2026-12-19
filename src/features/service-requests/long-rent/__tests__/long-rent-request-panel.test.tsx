import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { ServiceRequest } from '@/types/service-request';
import { LongRentRequestDrawerContent } from '../long-rent-request-drawer';

const request = (id: string, createdAt: string): ServiceRequest => ({
  id, orgId: 'org-1', bookingId: null, rentalContext: 'LongRent', propertyId: 'prop-1', propertyName: 'Casa Test', supplierOrgId: 'sup-1', supplierName: 'Idraulica Test',
  category: 'plumbing', urgency: 'High', status: 'Completato', chargeToGuest: false, createdAt, completedAt: createdAt, updatedAt: createdAt,
}) as ServiceRequest;

const ROWS = [request('r1', '2026-09-22T08:00:00Z'), request('r2', '2026-09-21T08:00:00Z')];

vi.mock('@/queries/use-service-requests', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/queries/use-service-requests')>()),
  useShownLongRentServiceRequests: () => ({ data: ROWS }),
  useLongRentServiceRequest: (id: string) => ({ data: ROWS.find((row) => row.id === id), isLoading: false, isError: false, error: null, refetch: vi.fn() }),
}));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => false }) }));

function wrap(ui: ReactNode, path: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
});
afterEach(cleanup);

describe('the request panel over Interventi (LR-20)', () => {
  it('shows the place in the tab, the state and the way to the property, without the page head', async () => {
    wrap(<LongRentRequestDrawerContent id="r2" close={vi.fn()} />, '/app/long-rent/service-requests?tab=all&detail=long-rent-request:r2');
    expect(await screen.findByTestId('long-rent-request-panel')).toBeInTheDocument();
    expect(screen.getByTestId('long-rent-request-panel-position')).toHaveTextContent(/Interventi · \d di 2/);
    expect(screen.getByTestId('long-rent-request-panel-head')).toHaveTextContent('Casa Test');
    expect(screen.getByTestId('long-rent-request-property')).toBeInTheDocument();
    expect(screen.queryByTestId('long-rent-request-page')).toBeNull();
  });
});
