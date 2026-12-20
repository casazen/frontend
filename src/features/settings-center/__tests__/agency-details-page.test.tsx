import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { OrgsApi } from '@/api/orgs.api';
import { useWorkspace } from '@/hooks/use-workspace';
import * as userQueries from '@/queries/use-users';
import { contextOf } from '@/test/org-contexts';
import type { OrgSettings } from '@/types';
import { AgencyDetailsPage } from '../pages/agency-details-page';

const flags = vi.hoisted(() => ({ value: { unifiedNavigation: true } as Record<string, boolean> }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/orgs.api', () => ({ OrgsApi: { getSettings: vi.fn(), updateSettings: vi.fn(), checkSlugAvailability: vi.fn() } }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: vi.fn() }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('@/queries/use-users', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/queries/use-users')>()), useCurrentUser: vi.fn() }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

const saved: OrgSettings = {
  id: 'org-1',
  name: 'Agenzia Test',
  slug: 'agenzia-test',
  contactEmail: 'info@example.com',
  contactEmailPublic: false,
  updatedAt: '2026-12-12T09:00:00Z',
  updatedBy: { userId: 'auth0|marta', displayName: 'Marta R.' },
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter><AgencyDetailsPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

beforeEach(() => {
  flags.value = { unifiedNavigation: true };
  vi.mocked(useWorkspace).mockReturnValue({ contexts: [contextOf('short-rent')], activeContext: 'short-rent', hasPermission: () => true } as unknown as ReturnType<typeof useWorkspace>);
  vi.mocked(userQueries.useCurrentUser).mockReturnValue({ user: { orgId: 'org-1' }, org: { id: 'org-1' } } as unknown as ReturnType<typeof userQueries.useCurrentUser>);
  vi.mocked(OrgsApi.getSettings).mockResolvedValue(saved);
  vi.mocked(OrgsApi.checkSlugAvailability).mockImplementation((slug) => Promise.resolve({ slug, available: true, code: null }));
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('AgencyDetailsPage', () => {
  it('shows the common save bar with who changed the agency data and when', async () => {
    renderPage();
    expect(await screen.findByTestId('sheet-last-change')).toHaveTextContent('Ultima modifica: Marta R., 12/12/2026');
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Tutto salvato');
    expect(screen.getByTestId('sheet-save')).toBeDisabled();
    expect(screen.queryByTestId('save-org-settings')).not.toBeInTheDocument();
  });

  it('puts back the saved values with Annulla', async () => {
    renderPage();
    const name = await screen.findByTestId('org-name-input');
    fireEvent.change(name, { target: { value: 'Agenzia Nuova' } });
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Modifiche non salvate');
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(name).toHaveValue('Agenzia Test');
    expect(screen.getByTestId('sheet-save')).toBeDisabled();
  });

  it('saves and shows the author and date returned by the save', async () => {
    vi.mocked(OrgsApi.updateSettings).mockResolvedValue({ ...saved, name: 'Agenzia Nuova', updatedAt: '2026-12-19T10:00:00Z', updatedBy: { userId: 'auth0|luca', displayName: 'Luca B.' } });
    renderPage();
    fireEvent.change(await screen.findByTestId('org-name-input'), { target: { value: 'Agenzia Nuova' } });
    fireEvent.click(screen.getByTestId('sheet-save'));
    await waitFor(() => expect(screen.getByTestId('sheet-last-change')).toHaveTextContent('Ultima modifica: Luca B., 19/12/2026'));
    expect(vi.mocked(OrgsApi.updateSettings).mock.calls[0][0]).toMatchObject({ name: 'Agenzia Nuova', slug: 'agenzia-test' });
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Tutto salvato');
  });

  it('keeps the old save button when the unified navigation is off', async () => {
    flags.value = { unifiedNavigation: false };
    renderPage();
    expect(await screen.findByTestId('save-org-settings')).toBeInTheDocument();
    expect(screen.queryByTestId('sheet-save-bar')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sheet-last-change')).not.toBeInTheDocument();
  });
});
