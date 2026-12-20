import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import type { Property } from '@/types';
import { PropertiesPage } from '../properties-page';
import { usePropertiesList } from '../properties-list';

const flags = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
const useProperties = vi.hoisted(() => vi.fn());
const listOptions = vi.hoisted(() => ({ archived: undefined as unknown }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('@/hooks/use-commercial-profile', async (original) => ({
  ...(await original<typeof import('@/hooks/use-commercial-profile')>()),
  useCommercialModule: () => true,
}));
vi.mock('@/queries/use-cin', () => ({ useCinCompliance: () => ({ data: undefined }) }));
vi.mock('@/queries/use-properties', () => ({
  SHORT_PROPERTIES_OVERVIEW: { mode: 'short', view: 'overview' },
  useProperties,
  usePauseProperty: () => ({ mutate: vi.fn(), isPending: false }),
  useActivateProperty: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteProperty: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useArchiveProperty: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: null, org: null }), useEntitlement: () => ({ data: undefined }) }));
vi.mock('@/queries/use-listing-status', () => ({ useListingStatusSummary: () => ({ data: [], isSuccess: false }) }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/hooks/use-list-views-scope', () => ({ useListViewsScope: () => null }));
vi.mock('@/hooks/use-billing-context', () => ({ usePlanPagePath: () => null }));
vi.mock('@/hooks/use-plan-tier-label', () => ({ usePlanTierLabel: () => (tier: string) => tier }));
vi.mock('@/features/account/properties/property-view-switch', () => ({ PropertyViewSwitch: () => null }));
vi.mock('@/components/shared/list-view/list-view', () => ({ ListView: () => createElement('div', { 'data-testid': 'properties-list' }) }));

vi.mock('../properties-list', async (original) => {
  const actual = await original<typeof import('../properties-list')>();
  return {
    ...actual,
    usePropertiesList: (options: Parameters<typeof actual.usePropertiesList>[0]) => {
      listOptions.archived = options.archived;
      return actual.usePropertiesList(options);
    },
  };
});

function renderPage(path = '/app/short-rent/properties') {
  return render(<MemoryRouter initialEntries={[path]}><PropertiesPage /></MemoryRouter>);
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
beforeEach(() => {
  flags.value = { ...DEFAULT_FEATURE_FLAGS };
  useProperties.mockReset().mockReturnValue({ data: [], isLoading: false, isError: false, error: null, refetch: vi.fn() });
  listOptions.archived = undefined;
});
afterEach(cleanup);

describe('PropertiesPage: the archived properties', () => {
  it('has no «Archiviati» with the flag off, even with the address of the filter', () => {
    renderPage('/app/short-rent/properties?archived=true');
    expect(screen.queryByTestId('properties-show-archived')).not.toBeInTheDocument();
    expect(screen.queryByTestId('properties-archived-view')).not.toBeInTheDocument();
    expect(useProperties).toHaveBeenCalledWith({ mode: 'short', view: 'overview' }, { fresh: true });
  });

  it('links the archived properties with the flag on', () => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS, propertyGeneralDetails: true };
    renderPage();
    expect(screen.getByTestId('properties-show-archived')).toHaveAttribute('href', '/app/short-rent/properties?archived=true');
    expect(listOptions.archived).toBeNull();
  });

  it('asks the API for the archived properties and offers to restore them', () => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS, propertyGeneralDetails: true };
    renderPage('/app/short-rent/properties?archived=true');
    expect(screen.getByTestId('properties-archived-view')).toHaveTextContent('Immobili archiviati');
    expect(useProperties).toHaveBeenCalledWith({ mode: 'short', view: 'overview', archived: true }, { fresh: true });
    expect(listOptions.archived).toEqual({ onRestore: expect.any(Function) });
  });
});

describe('usePropertiesList: archived rows', () => {
  const property = { id: 'p9', name: 'Casa TEST', city: 'Como', complianceStatus: 'Compliant', isPaused: false, isActive: true } as unknown as Property;
  const base = { canWrite: true, canReadBookings: true, busy: false, onPause: vi.fn(), onActivate: vi.fn(), onDelete: vi.fn() };

  it('opens the sheet and restores, without the drawer of the list', () => {
    const onRestore = vi.fn();
    const { result } = renderHook(() => usePropertiesList({ ...base, archived: { onRestore } }), { wrapper: MemoryRouter });
    const list = result.current;
    expect(list.detail).toBeUndefined();
    expect(list.rowHref?.(property)).toBe('/app/settings/properties/p9/general');
    const action = list.primaryAction?.(property);
    expect(action?.label).toBe('Ripristina');
    action?.onSelect?.();
    expect(onRestore).toHaveBeenCalledWith(property);
  });

  it('keeps the drawer and the usual actions for the properties in use', () => {
    const { result } = renderHook(() => usePropertiesList(base), { wrapper: MemoryRouter });
    expect(result.current.detail).toBeDefined();
    expect(result.current.primaryAction?.(property)?.id).not.toBe('restore');
  });
});
