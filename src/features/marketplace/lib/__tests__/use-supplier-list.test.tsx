import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { SupplierPicker } from '@/types/service-request';
import { useSupplierFilters } from '../use-supplier-filters';
import { useSupplierList } from '../use-supplier-list';

const server = vi.hoisted(() => ({ suppliers: vi.fn(), week: vi.fn() }));
vi.mock('@/queries/use-service-requests', () => ({
  useMarketplaceSuppliers: (params: unknown) => server.suppliers(params),
  useSupplierWeekAvailability: (params: unknown) => server.week(params),
}));

const supplier = (orgId: string, more: Partial<SupplierPicker> = {}): SupplierPicker => ({
  orgId, legalName: orgId, phone: '', email: '', categories: ['cleaning'], comuni: ['H501'], photoUrls: [], ...more,
});

function listAt(address: string) {
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>;
  return renderHook(() => useSupplierList(useSupplierFilters(), {}), { wrapper }).result.current;
}

const names = (address: string) => listAt(address).items.map((item) => item.orgId);

beforeEach(() => {
  const own = supplier('own', { hostOrigin: true });
  const priced = supplier('priced', { priceFromCents: 4500, verified: true });
  server.suppliers.mockImplementation((params: { comune?: string }) => ({
    data: { items: params.comune ? [supplier('own'), priced] : [own, priced, supplier('other')] },
  }));
  server.week.mockReturnValue({ data: { supplierOrgIds: ['priced', 'elsewhere'] } });
});

describe('useSupplierList', () => {
  it('counts what each filter of the row leaves', () => {
    expect(listAt('/m').counts).toEqual({ all: 3, mine: 1, week: 1, priced: 1 });
  });

  it('shows the suppliers of the chosen filter', () => {
    expect(names('/m')).toEqual(['own', 'priced', 'other']);
    expect(names('/m?show=mine')).toEqual(['own']);
    expect(names('/m?show=week')).toEqual(['priced']);
    expect(names('/m?show=priced')).toEqual(['priced']);
  });

  it('recognises the suppliers of the host in the list of a zone too', () => {
    expect(names('/m?zone=H501&show=mine')).toEqual(['own']);
  });

  it('gives no number for the week until the diaries have been read', () => {
    server.week.mockReturnValue({ data: undefined });
    expect(listAt('/m').counts.week).toBeUndefined();
  });
});
