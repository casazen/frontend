import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { paymentsApi } from '@/api/payments.api';
import { bookingsApi } from '@/api/bookings.api';
import { fetchComplianceSummary } from '@/api/compliance.api';
import { internalActivitiesApi } from '@/api/internal-activities.api';
import { messageHubApi } from '@/api/message-hub.api';
import { fetchSupplierInboxCounts } from '@/services/supplier-api';
import { ROUTE_MANIFEST, type RouteManifestEntry } from '@/config/route-manifest';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { AdminConsoleApi } from '@/api/admin-console.api';
import { longRentAgendaApi } from '@/api/long-rent-agenda.api';
import { fetchAllLongRentServiceRequests } from '@/api/service-requests.api';
import type { LongRentOverview, ServiceRequest } from '@/types';
import { useNavCounts } from '../use-nav-counts';

vi.mock('@/hooks/use-commercial-profile', () => import('@/test/subscribed-workspace'));
vi.mock('@/api/payments.api', () => ({ paymentsApi: { countToCollect: vi.fn() } }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: { counts: vi.fn() } }));
vi.mock('@/api/compliance.api', () => ({ fetchComplianceSummary: vi.fn() }));
vi.mock('@/api/internal-activities.api', () => ({ internalActivitiesApi: { getUrgentCount: vi.fn() } }));
vi.mock('@/api/message-hub.api', () => ({ messageHubApi: { unread: vi.fn() } }));
vi.mock('@/services/supplier-api', () => ({ fetchSupplierInboxCounts: vi.fn() }));
const settingsTodo = vi.hoisted(() => ({ items: [] as { id: string }[], enabled: [] as boolean[] }));
vi.mock('@/features/settings-center/use-settings-todo', () => ({
  useSettingsTodo: (enabled: boolean) => {
    settingsTodo.enabled.push(enabled);
    return { items: enabled ? settingsTodo.items : [] };
  },
}));
vi.mock('@/api/long-rent-agenda.api', () => ({ longRentAgendaApi: { getOverview: vi.fn(), getDeadlines: vi.fn() } }));
vi.mock('@/api/service-requests.api', async (original) => ({
  ...(await original<typeof import('@/api/service-requests.api')>()),
  fetchAllLongRentServiceRequests: vi.fn(),
}));
vi.mock('@/api/admin-console.api', () => ({ AdminConsoleApi: { getNavCounts: vi.fn(), getDashboard: vi.fn() } }));

const entry = (path: string) => ROUTE_MANIFEST.find((candidate) => candidate.path === path) as RouteManifestEntry;
const bookings = entry('/app/short-rent/bookings');
const payments = entry('/app/short-rent/payments');
const inbox = entry('/app/supplier/inbox');
const dashboard = entry('/app/short-rent');
const compliance = entry('/app/short-rent/compliance');
const activities = entry('/app/short-rent/activities');
const messages = entry('/app/short-rent/messages');

const section = (count: number) => ({ count, items: [] });
/** The summary of the cockpit: what the law dates is the three sections of the Alloggiati Web, whatever else is pending. */
const summary = {
  alloggiatiFailures: section(1),
  alloggiatiManualRequired: section(2),
  guestCheckInsIncomplete: section(3),
  propertiesPending: section(21),
  checkoutsDue: section(4),
  turnoversPending: section(2),
};

function render(entries: RouteManifestEntry[], client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })) {
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, ...renderHook(() => useNavCounts(entries), { wrapper }) };
}

describe('useNavCounts (UI-04a)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('NavCounts_SettingsEntry_PutsTheDotOfWhatIsStillToComplete', () => {
    settingsTodo.items = [{ id: 'cin' }, { id: 'agency' }];
    settingsTodo.enabled = [];
    const settings = { ...dashboard, path: '/app/settings', navCount: 'settingsTodo' as const };

    expect(render([settings]).result.current).toEqual({ settingsTodo: 2 });
    expect(render([dashboard]).result.current).toEqual({});
    expect(settingsTodo.enabled).toContain(false);
  });

  it('NavCounts_LongRentMenu_CountsOverdueRentsLeasesWithAStepPastDatesAndRequestsThatWait', async () => {
    vi.mocked(longRentAgendaApi.getOverview).mockResolvedValue({
      leases: { active: 2, expiring: 1, inPreparation: 2, toSign: 1, toRegister: 2, ended: 0 },
      rents: { overdue: { count: 3 } },
    } as unknown as LongRentOverview);
    vi.mocked(longRentAgendaApi.getDeadlines).mockResolvedValue({
      from: '2026-12-01', to: '2027-04-01', truncated: false,
      items: [{ isOverdue: true }, { isOverdue: false }, { isOverdue: true }],
    } as never);
    vi.mocked(fetchAllLongRentServiceRequests).mockResolvedValue([
      { status: 'Richiesto', proposal: { id: 'p' } },
      { status: 'Richiesto', proposal: null },
    ] as unknown as ServiceRequest[]);
    const withCount = (path: string, navCount: RouteManifestEntry['navCount']) => ({ ...entry(path), navCount });

    const { result } = render([
      withCount('/app/long-rent/rents', 'longRentRents'),
      withCount('/app/long-rent/leases', 'longRentLeases'),
      withCount('/app/long-rent/deadlines', 'longRentDeadlines'),
      withCount('/app/long-rent/service-requests', 'longRentRequests'),
    ]);

    await waitFor(() => expect(result.current).toEqual({ longRentRents: 3, longRentLeases: 3, longRentDeadlines: 2, longRentRequests: 1 }));
    expect(fetchAllLongRentServiceRequests).toHaveBeenCalledWith('open');
  });

  it('NavCounts_MenuWithoutCounters_AsksNothing', () => {
    const { result } = render([dashboard]);

    expect(paymentsApi.countToCollect).not.toHaveBeenCalled();
    expect(result.current).toEqual({});
    expect(bookingsApi.counts).not.toHaveBeenCalled();
    expect(fetchSupplierInboxCounts).not.toHaveBeenCalled();
  });

  it('NavCounts_BookingsEntry_CountsTheRequestsWaitingForTheHost', async () => {
    vi.mocked(bookingsApi.counts).mockResolvedValue({ all: 14, toConfirm: 2, upcoming: 12, inProgress: 0, completed: 0, cancelled: 0 });
    const { result } = render([dashboard, bookings]);

    await waitFor(() => expect(result.current).toEqual({ bookingRequests: 2 }));
    expect(fetchSupplierInboxCounts).not.toHaveBeenCalled();
  });

  it('uses the scoped number of payments still to collect', async () => {
    vi.mocked(paymentsApi.countToCollect).mockResolvedValue(5);
    const { result } = render([payments]);

    await waitFor(() => expect(result.current).toEqual({ paymentsToCollect: 5 }));
    expect(bookingsApi.counts).not.toHaveBeenCalled();
  });

  it('NavCounts_NoRequest_IsAZeroTheEntryDoesNotShow', async () => {
    vi.mocked(bookingsApi.counts).mockResolvedValue({ all: 12, toConfirm: 0, upcoming: 12, inProgress: 0, completed: 0, cancelled: 0 });
    const { result } = render([bookings]);

    await waitFor(() => expect(result.current).toEqual({ bookingRequests: 0 }));
  });

  it('NavCounts_InboxEntry_CountsTheRequestsAwaitingTheAnswerOfTheSupplier', async () => {
    vi.mocked(fetchSupplierInboxCounts).mockResolvedValue({ toAnswer: 3, awaitingCustomer: 2, scheduled: 1, toCollect: 0, archive: 0, paymentsLate: 0 });
    const { result } = render([inbox]);

    await waitFor(() => expect(result.current).toEqual({ supplierRequests: 3 }));
    expect(fetchSupplierInboxCounts).toHaveBeenCalledTimes(1);
    expect(bookingsApi.counts).not.toHaveBeenCalled();
  });

  it('NavCounts_RequestsFail_LeaveTheEntryWithoutACounterAndSayNothing', async () => {
    vi.mocked(bookingsApi.counts).mockRejectedValue(new Error('boom'));
    const { result, client } = render([bookings]);

    await waitFor(() => expect(client.getQueryState(['bookings', 'counts', {}])?.status).toBe('error'));
    expect(result.current).toEqual({});
  });

  it('NavCounts_AnswerOfAnotherShape_IsNotACount', async () => {
    // A server or a proxy that answers with a page instead of the API (the dev server does for unknown addresses).
    vi.mocked(bookingsApi.counts).mockResolvedValue('<!doctype html><html></html>' as never);
    vi.mocked(fetchSupplierInboxCounts).mockResolvedValue('<!doctype html><html></html>' as never);
    const { result, client } = render([bookings, inbox]);

    await waitFor(() => expect(client.getQueryState(['bookings', 'counts', {}])?.status).toBe('success'));
    await waitFor(() => expect(client.getQueryState(['supplier', 'inbox', 'counts'])?.status).toBe('success'));
    expect(result.current).toEqual({});
  });

  it('NavCounts_ComplianceEntry_CountsWhatCarriesARiskOfASanctionNotTheWholeList', async () => {
    vi.mocked(fetchComplianceSummary).mockResolvedValue(summary as never);
    const { result } = render([dashboard, compliance]);

    await waitFor(() => expect(result.current).toEqual({ compliance: 6 }));
    expect(bookingsApi.counts).not.toHaveBeenCalled();
  });

  it('NavCounts_MenuWithoutTheAdempimenti_DoesNotAskForTheSummary', () => {
    render([dashboard, bookings]);

    expect(fetchComplianceSummary).not.toHaveBeenCalled();
  });

  it('NavCounts_ComplianceFails_LeavesTheEntryWithoutACounterAndSaysNothing', async () => {
    vi.mocked(fetchComplianceSummary).mockRejectedValue(new Error('boom'));
    const { result, client } = render([compliance]);

    await waitFor(() => expect(client.getQueryState(['compliance', 'summary'])?.status).toBe('error'));
    expect(result.current).toEqual({});
  });

  it('NavCounts_ComplianceAnswerOfAnotherShape_IsNotACount', async () => {
    vi.mocked(fetchComplianceSummary).mockResolvedValue('<!doctype html><html></html>' as never);
    const { result, client } = render([compliance]);

    await waitFor(() => expect(client.getQueryState(['compliance', 'summary'])?.status).toBe('success'));
    expect(result.current).toEqual({});
  });

  it('NavCounts_ActivitiesEntry_CountsTheUrgentItemsOfTheToDoList', async () => {
    vi.mocked(internalActivitiesApi.getUrgentCount).mockResolvedValue({ count: 3 });
    const { result } = render([dashboard, activities]);

    await waitFor(() => expect(result.current).toEqual({ activities: 3 }));
    expect(internalActivitiesApi.getUrgentCount).toHaveBeenCalledTimes(1);
    expect(bookingsApi.counts).not.toHaveBeenCalled();
  });

  it('NavCounts_MenuWithoutTheToDoEntry_DoesNotAskForTheCount', () => {
    render([dashboard, bookings]);

    expect(internalActivitiesApi.getUrgentCount).not.toHaveBeenCalled();
  });

  it('NavCounts_NoUrgentItem_IsAZeroTheEntryDoesNotShow', async () => {
    vi.mocked(internalActivitiesApi.getUrgentCount).mockResolvedValue({ count: 0 });
    const { result } = render([activities]);

    await waitFor(() => expect(result.current).toEqual({ activities: 0 }));
  });

  it('NavCounts_ActivitiesFail_LeaveTheEntryWithoutACounterAndSayNothing', async () => {
    vi.mocked(internalActivitiesApi.getUrgentCount).mockRejectedValue(new Error('boom'));
    const { result, client } = render([activities]);

    await waitFor(() => expect(client.getQueryState(['internal-activities', 'todo-count'])?.status).toBe('error'));
    expect(result.current).toEqual({});
  });

  it('NavCounts_ActivitiesAnswerOfAnotherShape_IsNotACount', async () => {
    vi.mocked(internalActivitiesApi.getUrgentCount).mockResolvedValue('<!doctype html><html></html>' as never);
    const { result, client } = render([activities]);

    await waitFor(() => expect(client.getQueryState(['internal-activities', 'todo-count'])?.status).toBe('success'));
    expect(result.current).toEqual({});
  });

  it('NavCounts_MessagesTab_SumsTheMessagesOfTheGuestsNotReadInEveryConversation', async () => {
    vi.mocked(messageHubApi.unread).mockResolvedValue({
      items: [
        { threadKey: 'ota:6f1c9a52-1111-4222-8333-944455556666', unreadCount: 2 },
        { threadKey: 'direct:b-1', bookingId: 'b-1', unreadCount: 3 },
      ],
    });
    const { result } = render([messages]);

    await waitFor(() => expect(result.current).toEqual({ messages: 5 }));
    expect(messageHubApi.unread).toHaveBeenCalledTimes(1);
    expect(bookingsApi.counts).not.toHaveBeenCalled();
  });

  it('NavCounts_MenuWithoutTheMessagesTab_DoesNotAskForThem', () => {
    render([dashboard, bookings]);

    expect(messageHubApi.unread).not.toHaveBeenCalled();
  });

  it('NavCounts_MessagesFail_LeaveTheTabWithoutACounterAndSayNothing', async () => {
    vi.mocked(messageHubApi.unread).mockRejectedValue(new Error('boom'));
    const { result, client } = render([messages]);

    await waitFor(() => expect(client.getQueryState(['message-hub', 'unread'])?.status).toBe('error'));
    expect(result.current).toEqual({});
  });

  it('NavCounts_MessagesAnswerOfAnotherShape_IsNotACount', async () => {
    vi.mocked(messageHubApi.unread).mockResolvedValue('<!doctype html><html></html>' as never);
    const { result, client } = render([messages]);

    await waitFor(() => expect(client.getQueryState(['message-hub', 'unread'])?.status).toBe('success'));
    expect(result.current).toEqual({});
  });

  it('NavCounts_PageAlreadyLoadedTheNumbers_ReadsTheSameCacheEntry', () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    client.setQueryData(['bookings', 'counts', {}], { toConfirm: 1 });
    client.setQueryData(['supplier', 'inbox', 'counts'], { toAnswer: 5, awaitingCustomer: 4 });
    client.setQueryData(['compliance', 'summary'], summary);

    const { result } = render([bookings, inbox, compliance], client);

    expect(result.current).toEqual({ bookingRequests: 1, supplierRequests: 5, compliance: 6 });
    expect(bookingsApi.counts).not.toHaveBeenCalled();
    expect(fetchSupplierInboxCounts).not.toHaveBeenCalled();
    expect(fetchComplianceSummary).not.toHaveBeenCalled();
  });

  describe('the counters of the staff console', () => {
    const staffEntries = ['/app/admin/billing', '/app/admin/suppliers', '/app/admin/jobs', '/app/admin/workspaces'].map(entry);
    const renderStaff = (staffConsole: boolean) => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const flags = { flags: { ...DEFAULT_FEATURE_FLAGS, staffConsole }, isLoading: false };
      const wrapper = ({ children }: { children: ReactNode }) => (
        <FeatureFlagsContext.Provider value={flags}><QueryClientProvider client={client}>{children}</QueryClientProvider></FeatureFlagsContext.Provider>
      );
      return renderHook(() => useNavCounts(staffEntries), { wrapper });
    };

    it('reads them once from the staff console with staffConsole on', async () => {
      vi.mocked(AdminConsoleApi.getNavCounts).mockResolvedValue({ invoicesToCheck: 2, supplierDisputes: 2, failedJobs: 1, workspacesAttention: 3 });
      const { result } = renderStaff(true);

      await waitFor(() => expect(result.current).toEqual({ staffInvoices: 2, staffDisputes: 2, staffJobs: 1, staffWorkspaces: 3 }));
      expect(AdminConsoleApi.getNavCounts).toHaveBeenCalledTimes(1);
    });

    it('asks nothing without the flag', () => {
      const { result } = renderStaff(false);
      expect(result.current).toEqual({});
      expect(AdminConsoleApi.getNavCounts).not.toHaveBeenCalled();
    });
  });
});
