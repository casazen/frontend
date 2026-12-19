import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { OwnerPortalShell } from '@/features/owner-portal/owner-portal-shell';
import { OwnerProfile } from '@/pages/owner-portal/OwnerProfile';

vi.mock('@/api/ownerPortal.api', () => ({
  ownerPortalApi: {
    listStatements: vi.fn(),
    listContacts: vi.fn(),
    getInboxPreferences: vi.fn(),
    setInboxPreferences: vi.fn(),
  },
}));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ logout: vi.fn(), user: { name: 'Paola Neri', email: 'paola.neri@example.com' } }) }));

import { ownerPortalApi } from '@/api/ownerPortal.api';

const api = vi.mocked(ownerPortalApi);

function statement(agencyName: string, id = agencyName) {
  return {
    statementId: id, agencyId: 'a1', agencyName, year: 2026, month: 11, version: 1, currency: 'EUR', publishedAt: '2026-12-03T10:00:00Z', superseded: false, hasPdf: true,
    totals: { gross: 0, channelFees: 0, withholding: 0, commission: 0, charges: 0, corrections: 0, net: 0, payments: 0, openingBalance: 0, closingBalance: 0 },
  };
}

function renderShell(path: string, flags: Partial<FeatureFlags>) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/portale-proprietari" element={<OwnerPortalShell />}>
              <Route index element={<p>home</p>} />
              <Route path="prenotazioni" element={<p>bookings</p>} />
              <Route path="profilo" element={<OwnerProfile />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

const ON = { ownerPortalLayout: true, ownerBookingNet: true, agencyTier: true };

beforeEach(async () => {
  vi.clearAllMocks();
  window.localStorage.clear();
  await i18n.changeLanguage('it');
  api.listStatements.mockResolvedValue([statement('Agenzia Test')] as never);
  api.listContacts.mockResolvedValue([]);
  api.getInboxPreferences.mockResolvedValue({ emailNotifications: true });
});
afterEach(cleanup);

describe('the owner portal shell with ownerPortalLayout', () => {
  it('is the shell of today with the flag off: no user menu, no bottom bar, no read of the statements', async () => {
    renderShell('/portale-proprietari', { ownerBookingNet: true, agencyTier: true });
    expect(await screen.findByTestId('owner-sign-out')).toBeInTheDocument();
    expect(screen.queryByTestId('owner-user-menu')).toBeNull();
    expect(screen.queryByTestId('owner-bottom-nav')).toBeNull();
    expect(screen.queryByTestId('owner-nav-new')).toBeNull();
    expect(api.listStatements).not.toHaveBeenCalled();
  });

  it('names the agency, offers the user menu and the bottom bar, and marks Prenotazioni as new until it is opened', async () => {
    renderShell('/portale-proprietari', ON);
    expect(await screen.findByTestId('owner-agency-line')).toHaveTextContent('Agenzia Test · gestore dei tuoi immobili');
    expect(screen.getAllByTestId('owner-user-menu').length).toBeGreaterThan(0);
    const bar = screen.getByTestId('owner-bottom-nav');
    expect(within(bar).getByTestId('owner-bottom-accounting')).toHaveTextContent('Distinte');
    expect(within(bar).getByTestId('owner-bottom-bookings')).toBeInTheDocument();
    expect(screen.getByTestId('owner-nav-new')).toHaveTextContent('Nuovo');

    fireEvent.click(within(bar).getByTestId('owner-bottom-bookings'));
    await waitFor(() => expect(screen.queryByTestId('owner-nav-new')).toBeNull());
    expect(window.localStorage.getItem('casazen.owner-bookings-seen')).toBe('1');
  });

  it('calls the statements entry Contabilità and drops Prenotazioni when the bookings are off', async () => {
    renderShell('/portale-proprietari', { ownerPortalLayout: true });
    const bar = await screen.findByTestId('owner-bottom-nav');
    expect(within(bar).getByTestId('owner-bottom-accounting')).toHaveTextContent('Contabilità');
    expect(within(bar).queryByTestId('owner-bottom-bookings')).toBeNull();
  });

  it('opens the other sections from «Altro»', async () => {
    renderShell('/portale-proprietari', ON);
    fireEvent.click(await screen.findByTestId('owner-bottom-more'));
    const sheet = await screen.findByTestId('owner-bottom-more-sheet');
    expect(within(sheet).getByTestId('owner-more-calendar')).toHaveTextContent('Immobili e calendario');
    expect(within(sheet).getByTestId('owner-more-documents')).toBeInTheDocument();
    await waitFor(() => expect(within(sheet).getByTestId('owner-more-contacts')).toBeInTheDocument());
  });

  it('names every agency when the owner has more than one', async () => {
    api.listStatements.mockResolvedValue([statement('Beta Test', 's1'), statement('Alfa Test', 's2')] as never);
    renderShell('/portale-proprietari', ON);
    expect(await screen.findByTestId('owner-agency-line')).toHaveTextContent('Alfa Test, Beta Test · gestori dei tuoi immobili');
  });

  it('shows the profile with the account, the language and the e-mail preference', async () => {
    renderShell('/portale-proprietari/profilo', ON);
    const page = await screen.findByTestId('owner-profile');
    expect(page).toHaveTextContent('paola.neri@example.com');
    expect(within(page).getByTestId('language-switcher')).toBeInTheDocument();
    expect(await within(page).findByTestId('owner-email-notifications')).toBeChecked();
    expect(await within(page).findByTestId('owner-profile-contacts')).toBeInTheDocument();
  });

  it('has no profile page with the flag off', async () => {
    renderShell('/portale-proprietari/profilo', { ownerBookingNet: true });
    expect(await screen.findByText('home')).toBeInTheDocument();
  });
});
