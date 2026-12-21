import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n/config';
import { longRentTenantsApi } from '@/api/long-rent-tenants.api';
import type { TenantDetail, TenantRow } from '@/types';
import { TenantDrawerContent } from '../tenant-drawer';

vi.mock('@/api/long-rent-tenants.api', () => ({ longRentTenantsApi: { getAll: vi.fn(), getById: vi.fn() } }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => false }) }));

const row = (id: string, firstName: string): TenantRow => ({
  id, firstName, lastName: 'Test', citizenship: 'Eu', contactEmailMasked: 't***@example.com', isFormer: false,
  leases: [{ leaseId: `lease-${id}`, propertyId: 'p1', propertyName: 'Casa Test', stage: 'Active', monthlyRent: 950, currentTermEndDate: '2030-09-30T00:00:00Z' }],
  punctuality: { onTime: 3, total: 4 },
});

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
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(longRentTenantsApi.getAll).mockResolvedValue({ items: [row('t1', 'Anna'), row('t2', 'Giulia')], total: 2, page: 1, pageSize: 25 } as never);
  vi.mocked(longRentTenantsApi.getById).mockImplementation(async (id: string) => ({ tenant: row(id, 'Giulia'), payments: [], overdue: null, onTimeDays: 5 }) as unknown as TenantDetail);
});
afterEach(cleanup);

describe('the tenant panel over Inquilini (LR-19)', () => {
  it('says where the person is in the list and shows the same sections as the sheet', async () => {
    wrap(<TenantDrawerContent id="t2" close={vi.fn()} />, '/app/long-rent/tenants?detail=tenant:t2');
    expect(await screen.findByTestId('tenant-panel-position')).toHaveTextContent('Inquilini · 2 di 2');
    expect(screen.getByTestId('tenant-panel-previous')).toBeEnabled();
    expect(screen.getByTestId('tenant-panel-next')).toBeDisabled();
    expect(screen.getByTestId('tenant-email')).toHaveTextContent('t***@example.com');
    expect(screen.getByTestId('tenant-leases')).toHaveTextContent('Casa Test');
  });
});
