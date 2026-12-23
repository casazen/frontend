import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import type { Property } from '@/types';
import { PropertiesPage } from '../properties-page';
import { usePropertiesList } from '../properties-list';

const flags = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
const useProperties = vi.hoisted(() => vi.fn());
const listOptions = vi.hoisted(() => ({ archived: undefined as unknown, withArchive: undefined as unknown }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('@/hooks/use-commercial-profile', async (original) => ({
  ...(await original<typeof import('@/hooks/use-commercial-profile')>()),
  useCommercialModule: () => true,
}));
vi.mock('@/queries/use-service-requests', () => ({ useInterventionCounts: () => ({ data: undefined }) }));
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
      listOptions.withArchive = options.withArchive;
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
  const archivedQuery = { mode: 'short', view: 'overview', archived: true };

  it('has no «Archiviati» with the flag off, even with the address of the filter', () => {
    renderPage('/app/short-rent/properties?chip=archived');
    expect(listOptions.withArchive).toBe(false);
    expect(listOptions.archived).toBeNull();
    expect(useProperties).toHaveBeenCalledWith({ mode: 'short', view: 'overview' }, { fresh: true });
    expect(useProperties).toHaveBeenCalledWith(archivedQuery, { fresh: true, enabled: false });
  });

  it('adds the filter with the flag on and reads the archived ones to count them', () => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS, propertyGeneralDetails: true };
    renderPage();
    expect(listOptions.withArchive).toBe(true);
    expect(listOptions.archived).toBeNull();
    expect(useProperties).toHaveBeenCalledWith(archivedQuery, { fresh: true, enabled: true });
  });

  it.each(['?chip=archived', '?archived=true'])('offers to restore them at %s', (search) => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS, propertyGeneralDetails: true };
    renderPage(`/app/short-rent/properties${search}`);
    expect(listOptions.archived).toEqual({ onRestore: expect.any(Function) });
  });
});

describe('usePropertiesList: archived rows', () => {
  const property = { id: 'p9', name: 'Casa TEST', city: 'Como', complianceStatus: 'Compliant', isPaused: false, isActive: true } as unknown as Property;
  const base = { canWrite: true, canReadBookings: true, busy: false, onPause: vi.fn(), onActivate: vi.fn(), onDelete: vi.fn() };

  it('opens the property and restores, without the drawer of the list', () => {
    const onRestore = vi.fn();
    const { result } = renderHook(() => usePropertiesList({ ...base, archived: { onRestore } }), { wrapper: MemoryRouter });
    const list = result.current;
    expect(list.detail).toBeUndefined();
    expect(list.rowHref?.(property)).toBe('/app/short-rent/properties/p9');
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

  it('keeps the archived ones out of every other filter and counts them in their own', () => {
    const archivedOne = { ...property, id: 'p10', archivedAt: '2026-11-30T10:00:00Z' } as Property;
    const { result } = renderHook(() => usePropertiesList({ ...base, withArchive: true }), { wrapper: MemoryRouter });
    const idsOf = (chip: string) => [property, archivedOne].filter((row) => result.current.chips?.find(({ id }) => id === chip)?.test?.(row)).map(({ id }) => id);
    expect(idsOf('all')).toEqual(['p9']);
    expect(idsOf('todo')).not.toContain('p10');
    expect(idsOf('archived')).toEqual(['p10']);
    expect(result.current.countLabel?.(1, 'archived')).toBe('1 immobile archiviato');
  });
});
