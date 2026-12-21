import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import { CrmApi } from '@/api/crm.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import type { CrmProfileListItem } from '@/types/crm.types';
import { ConsentsPage } from '../consents-page';

vi.mock('@/api/crm.api', () => ({ CrmApi: { getGuests: vi.fn(), sendConfirmation: vi.fn() } }));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => createElement('h1', null, title),
}));

const profile = (id: string, extra: Partial<CrmProfileListItem> = {}): CrmProfileListItem => ({
  id,
  displayName: `Ospite ${id}`,
  country: 'IT',
  language: 'it',
  totalStays: 1,
  totalSpend: 100,
  firstStayAt: null,
  lastStayAt: null,
  channels: [],
  tags: [],
  emailMasked: `${id}•••@example.com`,
  emailBasis: 'Consent',
  emailReachable: true,
  whatsappBasis: 'None',
  hasMergeProposal: false,
  emailReachabilityReason: null,
  ...extra,
});

function renderPage(permissions: string[] = ['guest.read', 'marketing.manage'], initial = '/app/short-rent/crm/consents') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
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
          { value: { flags: { ...DEFAULT_FEATURE_FLAGS, unifiedNavigation: true, crmMarketing: true }, isLoading: false } },
          createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [initial] }, createElement(ConsentsPage))),
        ),
      ),
    ),
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  vi.mocked(CrmApi.getGuests).mockImplementation((params = {}) => {
    if (params.pageSize === 1) return Promise.resolve({ items: [], totalCount: params.reachableByEmail ? 1 : 2, page: 1, pageSize: 1 });
    const items = [
      profile('a'),
      profile('b', { emailBasis: 'SoftOptIn', emailReachable: false, emailReachabilityReason: 'not_confirmed', canRequestConfirmation: true, bestEmailContactId: 'c-b' }),
    ];
    return Promise.resolve({ items: params.reachableByEmail === false ? [items[1]] : items, totalCount: 2, page: 1, pageSize: 25 });
  });
});

describe('ConsentsPage', () => {
  it('shows the basis of the e-mail and of WhatsApp of every guest', async () => {
    renderPage();
    const row = (await screen.findAllByTestId('consents-row-b'))[0];
    expect(within(row).getByText(i18n.t('crm.contacts.basis.SoftOptIn'))).toBeInTheDocument();
    expect(within(row).getByText(i18n.t('crm.contacts.basis.None'))).toBeInTheDocument();
    expect(CrmApi.getGuests).toHaveBeenCalledWith({ sort: 'name', page: 1, pageSize: 25 });
  });

  it('narrows to the guests who cannot be reached, with the counts on the filters', async () => {
    renderPage();
    const unreachable = await screen.findByTestId('consents-filter-unreachable');
    await waitFor(() => expect(unreachable).toHaveTextContent('1'));
    fireEvent.click(unreachable);
    await waitFor(() => expect(CrmApi.getGuests).toHaveBeenCalledWith({ reachableByEmail: false, sort: 'name', page: 1, pageSize: 25 }));
    expect(unreachable).toHaveAttribute('aria-pressed', 'true');
  });

  it('asks the guest to confirm the address, only to who may write the campaigns', async () => {
    vi.mocked(CrmApi.sendConfirmation).mockResolvedValue({ sent: true });
    renderPage();
    const asks = await screen.findAllByTestId('consents-ask-b');
    fireEvent.click(asks[0]);
    await waitFor(() => expect(CrmApi.sendConfirmation).toHaveBeenCalledWith('c-b'));
    expect(screen.queryByTestId('consents-ask-a')).not.toBeInTheDocument();
  });

  it('has no confirmation request without the marketing permission', async () => {
    renderPage(['guest.read']);
    await screen.findAllByTestId('consents-row-b');
    expect(screen.queryByTestId('consents-ask-b')).not.toBeInTheDocument();
  });
});
