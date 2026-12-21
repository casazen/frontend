import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';
import { propertiesApi } from '@/api/properties.api';
import type { Property } from '@/types';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { GuestPortalSettingsPage } from '../guest-portal-settings-page';
import { canOpenHouseGuide, propertySettingsOptions } from '../property-settings-options';

vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children) }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));
vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }));
vi.mock('@/api/properties.api', () => ({ propertiesApi: { getAll: vi.fn() } }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: { guestPortal: true }, isLoading: false }) }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));

const SETUP = {
  setup: {
    brandConfirmed: true,
    guideConfirmed: false,
    extrasConfirmed: false,
    regionalSuppliers: null,
    chatConfirmed: false,
    reviewsEnabled: null,
    otaRulesAcknowledged: false,
    hidePaidServicesOnAirbnb: false,
  },
  brand: { name: 'Casa Mare', logoUrl: null, primaryColor: null },
  hasGuide: false,
  complete: false,
};

const everything = () => true;
const anyPath = () => true;

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

describe('the house guide among the settings of the properties', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  afterEach(() => cleanup());

  it('propertySettingsOptions_WithTheGuide_LinksTheGuideOfThePropertyAfterItsRules', () => {
    const options = propertySettingsOptions(i18n.t, '', true, true);

    expect(options.map((option) => option.key)).toEqual(['base', 'photos', 'descriptions', 'rules', 'guide', 'amenities', 'prices', 'documents', 'ical']);
    const guide = options.find((option) => option.key === 'guide')!;
    expect(guide.label).toBe('Guida della casa');
    expect(guide.to('p1')).toBe('/app/short-rent/settings/house-guide?propertyId=p1');
  });

  it('propertySettingsOptions_WithoutTheGuide_HasNoGuideAndIsFoundBySearch', () => {
    expect(propertySettingsOptions(i18n.t, '', true).map((option) => option.key)).not.toContain('guide');
    expect(propertySettingsOptions(i18n.t, 'guida', false, true).map((option) => option.key)).toEqual(['guide']);
  });

  it('canOpenHouseGuide_FollowsTheGuestPortalFlagAndTheAdministrator', () => {
    expect(canOpenHouseGuide(everything, { ...DEFAULT_FEATURE_FLAGS, guestPortal: true }, anyPath)).toBe(true);
    expect(canOpenHouseGuide(everything, { ...DEFAULT_FEATURE_FLAGS, guestPortal: false }, anyPath)).toBe(false);
    expect(canOpenHouseGuide((_context, permission) => permission !== ORG_BILLING_ADMIN_PERMISSION, { ...DEFAULT_FEATURE_FLAGS, guestPortal: true }, anyPath)).toBe(false);
  });

  it('guestPortalSettings_HasNoGuideStep_AndLeadsToTheGuideOfThePropertyUntilItIsComplete', async () => {
    vi.mocked(propertiesApi.getAll).mockResolvedValue([{ id: 'p1', name: 'Casa Mare' }] as Property[]);
    vi.mocked(ApiClient.get).mockResolvedValue(SETUP);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/app/short-rent/settings/guest-portal?propertyId=p1']}>
          <Routes>
            <Route path="/app/short-rent/settings/guest-portal" element={<GuestPortalSettingsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const steps = await screen.findByRole('list', { name: 'Passaggi di configurazione' });
    expect(within(steps).queryByRole('button', { name: /Guida della casa/ })).not.toBeInTheDocument();
    expect(within(steps).getByRole('button', { name: /Extra dell’host/ })).toBeInTheDocument();
    expect(screen.getByTestId('guest-portal-guide-moved')).toHaveTextContent('non è ancora completa');
    expect(screen.getByRole('link', { name: 'Apri la guida della casa' })).toHaveAttribute('href', '/app/short-rent/settings/house-guide?propertyId=p1');
  });

  it('guestPortalSettings_AnOldLinkToTheGuideStep_OpensTheGuideOfTheProperty', () => {
    render(
      <MemoryRouter initialEntries={['/app/short-rent/settings/guest-portal?propertyId=p1&step=guide&field=arrival']}>
        <Routes>
          <Route path="/app/short-rent/settings/guest-portal" element={<GuestPortalSettingsPage />} />
          <Route path="/app/short-rent/settings/house-guide" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/settings/house-guide?propertyId=p1&field=arrival');
  });
});
