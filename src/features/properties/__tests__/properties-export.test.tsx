import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { propertiesApi } from '@/api/properties.api';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { PropertiesPage } from '../properties-page';

const flags = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
const saveBlobAs = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock('@/lib/file-download', async (original) => ({ ...(await original<typeof import('@/lib/file-download')>()), saveBlobAs }));
vi.mock('@/lib/stay-dates', async (original) => ({ ...(await original<typeof import('@/lib/stay-dates')>()), todayInRome: () => '2026-12-21' }));
vi.mock('@/api/properties.api', () => ({ propertiesApi: { exportCsv: vi.fn() } }));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ secondary }: { secondary?: PageHeaderMenuItem[] }) =>
    createElement('div', null, (secondary ?? []).map((item) => ('separator' in item ? null : createElement('button', { key: item.label, 'data-testid': item.testId, disabled: item.disabled, onClick: item.onClick }, item.label)))),
}));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('@/hooks/use-commercial-profile', async (original) => ({
  ...(await original<typeof import('@/hooks/use-commercial-profile')>()),
  useCommercialModule: () => true,
}));
vi.mock('@/queries/use-cin', () => ({ useCinCompliance: () => ({ data: undefined }) }));
vi.mock('@/queries/use-properties', () => ({
  SHORT_PROPERTIES_OVERVIEW: { mode: 'short', view: 'overview' },
  useProperties: () => ({ data: [], isLoading: false, isError: false, error: null, refetch: vi.fn() }),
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

function renderPage() {
  return render(<MemoryRouter initialEntries={['/app/short-rent/properties']}><PropertiesPage /></MemoryRouter>);
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
beforeEach(() => {
  flags.value = { ...DEFAULT_FEATURE_FLAGS, propertyGeneralDetails: true };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('PropertiesPage: «Esporta»', () => {
  it('has no export with the flag off', () => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS };
    renderPage();
    expect(screen.queryByTestId('properties-export')).not.toBeInTheDocument();
  });

  it('downloads the CSV of the properties with the date of today', async () => {
    const blob = new Blob(['id;name'], { type: 'text/csv' });
    vi.mocked(propertiesApi.exportCsv).mockResolvedValue(blob);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Esporta' }));
    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledWith(blob, 'immobili-2026-12-21.csv'));
    expect(toastError).not.toHaveBeenCalled();
  });

  it('says when the export fails', async () => {
    vi.mocked(propertiesApi.exportCsv).mockRejectedValue(new Error('network'));
    renderPage();
    fireEvent.click(screen.getByTestId('properties-export'));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(i18n.t('property.list.export.failed')));
    expect(saveBlobAs).not.toHaveBeenCalled();
  });
});
