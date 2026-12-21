import { beforeEach, describe, expect, it } from 'vitest';
import { render, renderHook } from '@testing-library/react';
import i18n from '@/i18n/config';
import type { SupplierEarning } from '@/types/supplier-earnings';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { useSupplierEarningsList } from '../supplier-earnings-list';

const EARNING: SupplierEarning = {
  requestId: 'r-1',
  category: 'maintenance',
  clientId: 'c-1',
  clientLabel: 'Zen Stays',
  clientAnonymized: false,
  completedAt: '2026-10-10T10:00:00Z',
  state: 'paid',
  paymentMode: 'Online',
  grossCents: 10000,
  netCents: 9000,
  refundedCents: 0,
};

function renderJobCell(earning: SupplierEarning) {
  const { result } = renderHook(() => useSupplierEarningsList());
  const job = result.current.columns.find((column) => column.id === 'job')!;
  return render(<div>{job.render(earning, { open: (children) => children })}</div>);
}

describe('useSupplierEarningsList job column', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it('JobColumn_KnownClient_ShowsTheIconOfTheCategoryAndTheInitialsOfTheClient', () => {
    const { container } = renderJobCell(EARNING);

    expect(container.querySelector('[data-category-mark="maintenance"] svg.lucide-wrench')).not.toBeNull();
    expect(container.querySelector('[data-monogram]')).toHaveTextContent('ZS');
  });

  it('JobColumn_ClientRemoved_ShowsNoInitials', () => {
    const { container } = renderJobCell({ ...EARNING, clientAnonymized: true, clientLabel: null });

    expect(container.querySelector('[data-category-mark="maintenance"]')).not.toBeNull();
    expect(container.querySelector('[data-monogram]')).toBeNull();
  });
});

describe('useSupplierEarningsList row', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it('Row_PortalLayout_OpensTheRequestInTheDrawerAndKeepsThePageAsFallback', () => {
    const { result } = renderHook(() => useSupplierEarningsList(), {
      wrapper: ({ children }) => (
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, supplierPortalLayout: true }, isLoading: false }}>{children}</FeatureFlagsContext.Provider>
      ),
    });

    expect(result.current.detail).toEqual({ drawerKind: 'supplier-request' });
    expect(result.current.rowHref?.(EARNING)).toBe('/app/supplier/inbox/r-1');
  });

  it('Row_LayoutOff_OnlyLinksToThePage', () => {
    const { result } = renderHook(() => useSupplierEarningsList());

    expect(result.current.detail).toBeUndefined();
  });
});
