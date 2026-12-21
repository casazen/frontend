import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { CrmApi } from '@/api/crm.api';
import GuestDetail from '@/pages/crm/GuestDetail';
import { CrmProfileDrawerContent } from '../profile-drawer';
import { crmProfilePanelHref } from '../profile-panel';

vi.mock('@/api/crm.api', () => ({ CrmApi: { getGuests: vi.fn(), getGuest: vi.fn() } }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => false }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [] }) }));

const profile = (id: string) => ({
  id, displayName: 'Greta Test', country: 'SE', language: 'en', firstStayAt: '2026-07-11', primaryGuestId: null, mergeProposalCount: 0,
  totals: { stays: 2, spend: 1785, averageSpend: 892.5, averageAdvanceDays: null, typicalGroup: null, averageAdults: 2, averageChildren: 0, byChannel: [], byProperty: [] },
  reviews: { count: 0, averageRating: null, latest: [] }, contacts: [], tags: [], stays: [], staysTruncated: false,
});

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}

function wrap(ui: ReactNode, path: string, flags: Partial<FeatureFlags> = { unifiedNavigation: true }, routePath = '*') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={routePath} element={ui} />
            {routePath === '*' ? null : <Route path="/app/short-rent/crm/guests" element={<Where />} />}
          </Routes>
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(CrmApi.getGuests).mockResolvedValue({ items: [{ id: 'c1' }, { id: 'c2' }], totalCount: 2, page: 1, pageSize: 25 } as never);
  vi.mocked(CrmApi.getGuest).mockImplementation(async (id: string) => profile(id) as never);
});
afterEach(cleanup);

describe('the CRM profile in the panel over Contatti', () => {
  it('opens the panel from the old address, and keeps the page with view=page or with the flag off', async () => {
    expect(crmProfilePanelHref('c1')).toBe('/app/short-rent/crm/guests?detail=crm-guest:c1');
    wrap(<GuestDetail />, '/app/short-rent/crm/guests/c1', undefined, '/app/short-rent/crm/guests/:id');
    expect(await screen.findByTestId('where')).toHaveTextContent('/app/short-rent/crm/guests?detail=crm-guest:c1');
    cleanup();
    wrap(<GuestDetail />, '/app/short-rent/crm/guests/c1?view=page', undefined, '/app/short-rent/crm/guests/:id');
    expect(await screen.findByTestId('crm-profile')).toBeInTheDocument();
    cleanup();
    wrap(<GuestDetail />, '/app/short-rent/crm/guests/c1', {}, '/app/short-rent/crm/guests/:id');
    expect(await screen.findByTestId('crm-profile')).toBeInTheDocument();
  });

  it('shows the place in the list, the index of the sections and the same parts as the page', async () => {
    wrap(<CrmProfileDrawerContent id="c2" close={vi.fn()} />, '/app/short-rent/crm/guests?detail=crm-guest:c2');
    expect(await screen.findByTestId('crm-panel-position')).toHaveTextContent('Contatti · 2 di 2');
    expect(screen.getByTestId('crm-panel-previous')).toBeEnabled();
    expect(screen.getByTestId('crm-panel-next')).toBeDisabled();
    const index = screen.getByTestId('crm-panel-index');
    expect(index).toHaveTextContent('In breve');
    expect(index).toHaveTextContent('Storico dei soggiorni');
    expect(screen.getByTestId('crm-channels-section')).toBeInTheDocument();
  });
});
