import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import { GuestsPage } from '../guests-page';
import { guestsApi } from '@/api/guests.api';
import { propertiesApi } from '@/api/properties.api';
import type { GuestListPage, GuestSummary } from '@/types';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { addDays, todayInRome } from '@/lib/stay-dates';
import { campaignsApi } from '@/api/campaigns.api';
import { AxiosError, AxiosHeaders } from 'axios';
import { toast } from 'sonner';

vi.mock('@/api/guests.api', () => ({ guestsApi: { getAll: vi.fn() } }));
vi.mock('@/api/properties.api', () => ({ propertiesApi: { getAll: vi.fn() } }));
vi.mock('@/api/campaigns.api', () => ({ campaignsApi: { getSegments: vi.fn() } }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }), Toaster: () => null }));
vi.mock('@/lib/file-download', () => ({ saveBlobAs: vi.fn() }));
vi.mock('@/hooks/use-list-views-scope', () => ({ useListViewsScope: () => ({ userId: 'auth0|tester', context: 'short-rent' }) }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => createElement('h1', null, title),
}));

const TODAY = todayInRome();
const stay = (checkIn: string, checkOut: string) => ({
  bookingId: `b-${checkIn}`, propertyId: 'p1', propertyName: 'Villa Ulivo Test', propertyCode: 'VUL', checkInDate: `${checkIn}T00:00:00Z`, checkOutDate: `${checkOut}T00:00:00Z`,
});

const greta: GuestSummary = {
  id: 'g1', firstName: 'Greta', lastName: 'Lindqvist', email: 'greta.lindqvist@example.com', phoneNumber: '', city: 'Stoccolma', country: 'SE',
  createdAt: '2026-11-02T10:00:00Z', language: 'en', staysCount: 2, isInHouse: false, nextStay: stay(TODAY, addDays(TODAY, 3)), lastStay: null,
  totalSpent: 1785, totalSpentCurrency: 'EUR', marketingConsent: 'Granted', marketingConsentChannels: ['email'],
};
const mia: GuestSummary = {
  id: 'g2', firstName: 'Mia', lastName: 'Schneider', email: 'mia.schneider@example.com', phoneNumber: '', city: 'Zurigo', country: 'CH',
  createdAt: '2026-10-02T10:00:00Z', language: 'de', staysCount: 3, isInHouse: true, nextStay: stay(addDays(TODAY, -2), addDays(TODAY, 2)), lastStay: null,
  totalSpent: null, totalSpentCurrency: null, marketingConsent: 'ToAsk', marketingConsentChannels: [],
};

const COUNTS = { all: 1284, inHouse: 14, arrivingSoon: 23, returning: 212, marketingConsent: 640 };
const listPage = (items: GuestSummary[], extra: Partial<GuestListPage> = {}): GuestListPage => ({ items, totalCount: items.length, page: 1, pageSize: 20, counts: COUNTS, personalDataHidden: false, ...extra });

const workspace: WorkspaceContextValue = {
  contexts: [{ contextKey: 'short-rent', roleKey: 'property_owner', displayName: 'short-rent', permissions: [], defaultRoute: '/app/short-rent' }],
  activeContext: 'short-rent',
  isReady: true,
  setActiveContext: () => undefined,
  hasPermission: () => true,
  getDefaultRoute: (key) => `/app/${key}`,
};

function Where() {
  return createElement('output', { 'data-testid': 'search' }, useLocation().search);
}

function renderPage(guestListInsights: boolean, initial = '/app/short-rent/guests', ws: WorkspaceContextValue = workspace) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    createElement(I18nextProvider, { i18n },
      createElement(WorkspaceContext.Provider, { value: ws },
        createElement(FeatureFlagsContext.Provider, { value: { flags: { ...DEFAULT_FEATURE_FLAGS, guestListInsights }, isLoading: false } },
          createElement(QueryClientProvider, { client },
            createElement(MemoryRouter, { initialEntries: [initial] }, createElement(GuestsPage), createElement(Where)))))),
  );
}

const table = () => screen.getByRole('table', { name: i18n.t('guests.title') });

beforeEach(async () => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.mocked(propertiesApi.getAll).mockResolvedValue([{ id: 'p1', name: 'Villa Ulivo Test', shortCode: 'VUL' }] as never);
  vi.mocked(campaignsApi.getSegments).mockResolvedValue([{ id: 'seg-1', name: 'Ospiti fedeli', condition: { operator: 'And', rules: [] }, createdAt: '2026-11-01T10:00:00Z' }] as never);
  await i18n.changeLanguage('it');
});

afterEach(() => cleanup());

describe('GuestsPage with guestListInsights', () => {
  it('asks the server for the status, the order and the counts, and shows the pills with their counts', async () => {
    vi.mocked(guestsApi.getAll).mockResolvedValue(listPage([greta, mia]));
    renderPage(true);

    await waitFor(() => expect(within(table()).getByText('Greta Lindqvist')).toBeInTheDocument());
    expect(guestsApi.getAll).toHaveBeenCalledWith({ search: undefined, page: 1, pageSize: 20, status: 'All', sort: 'NextArrival' });
    const inHouse = screen.getByRole('button', { name: /In casa/ });
    expect(inHouse).toHaveTextContent('14');
    expect(screen.getByRole('button', { name: /Arrivi nei prossimi 7 giorni/ })).toHaveTextContent('23');
    expect(screen.getByRole('button', { name: /Ritornati/ })).toHaveTextContent('212');

    fireEvent.click(inHouse);

    await waitFor(() => expect(guestsApi.getAll).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'InHouse' })));
    expect(screen.getByTestId('search')).toHaveTextContent('chip=inHouse');
  });

  it('sends the filters of the address', async () => {
    vi.mocked(guestsApi.getAll).mockResolvedValue(listPage([greta]));
    renderPage(true, '/app/short-rent/guests?f_country=SE&f_language=en&f_property=p1&f_order=TotalSpent');

    await waitFor(() => expect(guestsApi.getAll).toHaveBeenCalledWith({
      search: undefined, page: 1, pageSize: 20, status: 'All', country: 'SE', language: 'en', propertyId: 'p1', sort: 'TotalSpent',
    }));
  });

  it('shows country and language, stays, the next stay with its status, the spend and the consent', async () => {
    vi.mocked(guestsApi.getAll).mockResolvedValue(listPage([greta, mia]));
    renderPage(true);

    await waitFor(() => expect(within(table()).getByText('Greta Lindqvist')).toBeInTheDocument());
    const gretaRow = within(table()).getByText('Greta Lindqvist').closest('tr') as HTMLElement;
    expect(gretaRow).toHaveTextContent('greta.lindqvist@example.com');
    expect(gretaRow).toHaveTextContent('SE');
    expect(gretaRow).toHaveTextContent('2 soggiorni');
    expect(gretaRow).toHaveTextContent('VUL');
    expect(gretaRow).toHaveTextContent('Arriva oggi');
    expect(gretaRow).toHaveTextContent('1.785,00');
    expect(gretaRow).toHaveTextContent('Sì · email');

    const miaRow = within(table()).getByText('Mia Schneider').closest('tr') as HTMLElement;
    expect(miaRow).toHaveTextContent('In casa');
    expect(miaRow).toHaveTextContent('Valute diverse');
    expect(miaRow).toHaveTextContent('Da chiedere');
  });

  it('without the personal data shows names and stays, no e-mail or consent, and says why', async () => {
    const masked = { ...greta, email: null, phoneNumber: null, marketingConsent: null, marketingConsentChannels: null };
    vi.mocked(guestsApi.getAll).mockResolvedValue(listPage([masked], { personalDataHidden: true }));
    renderPage(true);

    expect(await screen.findByTestId('guests-personal-data-hidden')).toBeInTheDocument();
    await waitFor(() => expect(within(table()).getByText('Greta Lindqvist')).toBeInTheDocument());
    expect(within(table()).queryByRole('columnheader', { name: i18n.t('guests.insights.columns.consent') })).not.toBeInTheDocument();
    expect(within(table()).queryByRole('columnheader', { name: i18n.t('guests.email') })).not.toBeInTheDocument();
    expect(within(table()).getByText('2 soggiorni')).toBeInTheDocument();
    expect(within(table()).queryByRole('link', { name: /Greta Lindqvist/ })).not.toBeInTheDocument();
  });

  it('treats the new fields as optional when the server does not send them', async () => {
    const plain = { id: 'g3', firstName: 'Noah', lastName: 'Fischer', email: 'noah.fischer@example.com', phoneNumber: '', city: 'Berlino', country: 'DE', createdAt: '2026-10-01T10:00:00Z' };
    vi.mocked(guestsApi.getAll).mockResolvedValue({ items: [plain], totalCount: 1, page: 1, pageSize: 20 });
    renderPage(true);

    await waitFor(() => expect(within(table()).getByText('Noah Fischer')).toBeInTheDocument());
    expect(screen.queryByTestId('guests-personal-data-hidden')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /In casa/ })).not.toHaveTextContent(/\d/);
  });

  it('with the flag off asks only the search and the page, as before', async () => {
    vi.mocked(guestsApi.getAll).mockResolvedValue(listPage([greta]));
    renderPage(false);

    await waitFor(() => expect(within(table()).getByText('Greta Lindqvist')).toBeInTheDocument());
    expect(guestsApi.getAll).toHaveBeenCalledWith({ search: undefined, page: 1, pageSize: 20 });
    expect(screen.queryByRole('button', { name: /In casa/ })).not.toBeInTheDocument();
    expect(within(table()).getByRole('columnheader', { name: i18n.t('guests.email') })).toBeInTheDocument();
    expect(propertiesApi.getAll).not.toHaveBeenCalled();
  });
});

describe('the filter «Gruppo» of the guest list', () => {
  const notFound = () => {
    const error = new AxiosError('Not Found', 'ERR_BAD_REQUEST');
    error.response = { status: 404, statusText: 'Not Found', headers: {}, config: { headers: new AxiosHeaders() }, data: { code: 'segment_not_found' } };
    return error;
  };

  it('offers the groups of the marketing and sends the one chosen as segmentId', async () => {
    vi.mocked(guestsApi.getAll).mockResolvedValue(listPage([greta]));
    renderPage(true, '/app/short-rent/guests?f_group=seg-1');

    await waitFor(() => expect(guestsApi.getAll).toHaveBeenCalledWith(expect.objectContaining({ segmentId: 'seg-1' })));
    expect(campaignsApi.getSegments).toHaveBeenCalled();
  });

  it('neither offers nor sends a group without the marketing permission', async () => {
    vi.mocked(guestsApi.getAll).mockResolvedValue(listPage([greta]));
    renderPage(true, '/app/short-rent/guests?f_group=seg-1', { ...workspace, hasPermission: (_context, permission) => permission !== 'marketing.manage' });

    await waitFor(() => expect(within(table()).getByText('Greta Lindqvist')).toBeInTheDocument());
    expect(guestsApi.getAll).toHaveBeenCalledWith({ search: undefined, page: 1, pageSize: 20, status: 'All', sort: 'NextArrival' });
    expect(campaignsApi.getSegments).not.toHaveBeenCalled();
  });

  it('goes back to every guest when the group is gone', async () => {
    vi.mocked(guestsApi.getAll).mockImplementation(async (params) => {
      if (params?.segmentId) throw notFound();
      return listPage([greta]);
    });
    renderPage(true, '/app/short-rent/guests?f_group=seg-gone');

    await waitFor(() => expect(screen.getByTestId('search').textContent).not.toContain('f_group'));
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(toast.warning).toHaveBeenCalledWith(i18n.t('guests.insights.groupNotFound'));
    await waitFor(() => expect(within(table()).getByText('Greta Lindqvist')).toBeInTheDocument());
  });
});
