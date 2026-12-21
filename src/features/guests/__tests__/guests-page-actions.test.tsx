import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import { GuestsPage } from '../guests-page';
import { guestsApi } from '@/api/guests.api';
import { saveBlobAs } from '@/lib/file-download';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import type { PageHeaderAction, PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import type { GuestSummary } from '@/types';

vi.mock('@/api/guests.api', () => ({ guestsApi: { getAll: vi.fn(), create: vi.fn() } }));
vi.mock('@/lib/file-download', () => ({ saveBlobAs: vi.fn() }));
vi.mock('@/hooks/use-list-views-scope', () => ({ useListViewsScope: () => ({ userId: 'auth0|tester', context: 'short-rent' }) }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, description, primary, secondary }: { title: string; description?: string; primary?: PageHeaderAction; secondary?: PageHeaderMenuItem[] }) =>
    createElement(
      'div',
      null,
      createElement('h1', null, title),
      description ? createElement('p', null, description) : null,
      primary ? createElement('button', { type: 'button', onClick: primary.onClick, 'data-testid': primary.testId }, primary.label) : null,
      ...(secondary ?? []).map((item) =>
        'separator' in item ? null : createElement('button', { key: item.label, type: 'button', onClick: item.onClick, 'data-testid': item.testId }, item.label),
      ),
    ),
}));

const guest = (id: string): GuestSummary => ({
  id,
  firstName: 'Ada',
  lastName: `Test ${id}`,
  email: `${id}@example.com`,
  phoneNumber: '',
  city: 'Roma',
  country: 'IT',
  createdAt: '2026-09-20T10:00:00Z',
});

function renderPage({ unified = true, permissions = ['guest.read', 'guest.write', 'marketing.manage'], initial = '/app/short-rent/guests' } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['me'], { workspaceSubscriptionActive: true, commercialEnabledAddons: ['crm'] });
  const workspace: WorkspaceContextValue = {
    contexts: [{ contextKey: 'short-rent', roleKey: 'property_owner', displayName: 'short-rent', permissions, defaultRoute: '/app/short-rent' }],
    activeContext: 'short-rent',
    isReady: true,
    setActiveContext: () => undefined,
    hasPermission: (_context, permission) => permissions.includes(permission),
    getDefaultRoute: (key) => `/app/${key}`,
  };
  return render(
    createElement(
      I18nextProvider,
      { i18n },
      createElement(
        WorkspaceContext.Provider,
        { value: workspace },
        createElement(
          FeatureFlagsContext.Provider,
          { value: { flags: { ...DEFAULT_FEATURE_FLAGS, unifiedNavigation: unified, crmMarketing: true }, isLoading: false } },
          createElement(
            QueryClientProvider,
            { client },
            createElement(
              MemoryRouter,
              { initialEntries: [initial] },
              createElement(
                Routes,
                null,
                createElement(Route, { path: '/app/short-rent/guests', element: createElement(GuestsPage) }),
                createElement(Route, { path: '/app/short-rent/guests/:id', element: createElement('p', null, 'guest record') }),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  window.localStorage.clear();
  await i18n.changeLanguage('en');
  vi.mocked(guestsApi.getAll).mockResolvedValue({ items: [guest('g1')], totalCount: 1, page: 1, pageSize: 20 });
});

describe('GuestsPage: the head of CRM e marketing › Ospiti', () => {
  it('is titled CRM e marketing, with «New guest», «Export» and «Import guests»', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: i18n.t('nav.crmMarketing') })).toBeInTheDocument();
    expect(screen.getByText(i18n.t('guests.crmDescription'))).toBeInTheDocument();
    expect(screen.getByTestId('guests-new')).toHaveTextContent(i18n.t('guests.newGuest.action'));
    expect(screen.getByTestId('guests-export')).toBeInTheDocument();
    expect(screen.getByTestId('guests-import')).toBeInTheDocument();
  });

  it('keeps the old head without the unified menu', async () => {
    renderPage({ unified: false });
    expect(await screen.findByRole('heading', { level: 1, name: i18n.t('guests.title') })).toBeInTheDocument();
    expect(screen.queryByTestId('guests-new')).not.toBeInTheDocument();
    expect(screen.queryByTestId('guests-export')).not.toBeInTheDocument();
  });

  it('offers neither the new guest nor the export to who may not write or read the guests', async () => {
    renderPage({ permissions: ['booking.read'] });
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByTestId('guests-new')).not.toBeInTheDocument();
    expect(screen.queryByTestId('guests-export')).not.toBeInTheDocument();
    expect(screen.queryByTestId('guests-import')).not.toBeInTheDocument();
  });

  it('adds a guest and opens the record', async () => {
    vi.mocked(guestsApi.create).mockResolvedValue({ id: 'g9' } as never);
    renderPage();
    fireEvent.click(await screen.findByTestId('guests-new'));
    fireEvent.click(screen.getByTestId('new-guest-save'));
    expect(await screen.findAllByText(i18n.t('guests.newGuest.required'))).toHaveLength(3);
    expect(guestsApi.create).not.toHaveBeenCalled();

    fireEvent.change(screen.getByTestId('new-guest-first-name'), { target: { value: 'Ada' } });
    fireEvent.change(screen.getByTestId('new-guest-last-name'), { target: { value: 'Test' } });
    fireEvent.change(screen.getByTestId('new-guest-email'), { target: { value: 'ada@example.com' } });
    fireEvent.click(screen.getByTestId('new-guest-save'));

    await waitFor(() => expect(guestsApi.create).toHaveBeenCalledWith({ firstName: 'Ada', lastName: 'Test', email: 'ada@example.com', phoneNumber: undefined, city: undefined, country: undefined }));
    expect(await screen.findByText('guest record')).toBeInTheDocument();
  });

  it('opens «New guest» when the address asks for it', async () => {
    renderPage({ initial: '/app/short-rent/guests?new=1' });
    expect(await screen.findByTestId('new-guest-dialog')).toBeInTheDocument();
  });

  it('exports every guest of the search, not only the page, as a CSV', async () => {
    vi.mocked(guestsApi.getAll).mockImplementation(({ page = 1, pageSize = 20 } = {}) =>
      Promise.resolve(
        pageSize === 100
          ? { items: Array.from({ length: page === 1 ? 100 : 5 }, (_, index) => guest(`p${page}-${index}`)), totalCount: 105, page, pageSize }
          : { items: [guest('g1')], totalCount: 105, page, pageSize },
      ),
    );
    renderPage();
    fireEvent.click(await screen.findByTestId('guests-export'));
    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledTimes(1));
    expect(guestsApi.getAll).toHaveBeenCalledWith({ search: undefined, page: 2, pageSize: 100 });
    const blob = vi.mocked(saveBlobAs).mock.calls[0][0] as Blob;
    const lines = (await blob.text()).split('\r\n');
    expect(lines).toHaveLength(106);
  });
});
