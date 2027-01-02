import { buildDemoProfile } from '@/lib/demo-profile';
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { dashboardApi } from '@/api/dashboard.api';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext } from '@/contexts/workspace-context';
import i18n from '@/i18n/config';
import { addDays, todayInRome } from '@/lib/stay-dates';
import { usePropertyTextUpdates } from '@/features/properties/lib/property-text-updates';
import { propertyTabPath, propertyWizardPath } from '@/features/properties/properties-paths';
import type { AgentRequestState } from '@/types/agents.types';
import type { DashboardToday, DashboardTodayStay } from '@/types/dashboard.types';
import { useAutomationStore } from '@/features/automation/automation-store';
import { useAgentsStore } from '@/features/agents/agents-store';
import { conversationKey, openRequest, useBuilderStore } from '@/features/agents/builder/builder-store';
import { ASKS_WHO, CANNOT, PROPOSES_CLEANING } from '@/test/agents-create-fixtures';
import { AskProvider } from '../ask-provider';
import { AskArrivalInstructionsButton, AskArrivalsButton, AskCasaZenButton } from '../ask-trigger';
import { asksForIncompleteArrivals, disambiguatingBookingReference, summarizeArrivals } from '../arrivals-capability';
import { TopicAnswer } from '../topic-answer';
import { topicById } from '../topics';

vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ logout: vi.fn() }) }));
const demo = vi.hoisted(() => ({ on: false }));
vi.mock('@/config/demo.config', async (original) => ({ ...(await original<object>()), get isDemoMode() { return demo.on; } }));
vi.mock('@/api/dashboard.api', () => ({ dashboardApi: { getToday: vi.fn() } }));
vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

const day = todayInRome();
const stay: DashboardTodayStay = {
  bookingId: 'b1',
  propertyId: 'p1',
  propertyName: 'Casa Rosa',
  guestName: 'Private Name',
  numberOfGuests: 1,
  checkInDate: day,
  checkOutDate: addDays(day, 2),
  status: 'Confirmed',
  checkIn: { state: 'Sent', dataComplete: false },
  cleaning: null,
};
const empty = { items: [], count: 0 };
function today(items: DashboardTodayStay[], count = items.length): DashboardToday {
  return { today: day, arrivals: { items, count }, departures: empty, services: empty, approvals: empty, todo: empty };
}

const HOST = ['booking.read', 'booking.write'];
const DRAFTER = [...HOST, 'property.read', 'property.write', 'guestportal.manage', 'org.billing.admin'];
const ASK_FLAGS: FeatureFlags = { ...DEFAULT_FEATURE_FLAGS, guestPortal: true, askActions: true };

function view(path = '/app/short-rent', org = 'A', permissions = HOST, flags = DEFAULT_FEATURE_FLAGS, aiAccess = true, area: 'short-rent' | 'account' = 'short-rent') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['me'], buildDemoProfile('short-stay'));
  const tree = (orgId: string, allowed: string[]) => (
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags, aiAccess, isLoading: false }}>
      <MemoryRouter initialEntries={[path]}>
        <WorkspaceContext.Provider
          value={{
            activeContext: area,
            contexts: [
              {
                contextKey: area,
                displayName: 'Host',
                roleKey: 'host',
                defaultRoute: path,
                permissions: allowed,
              },
            ],
            isReady: true,
            hasPermission: (_area, grant) => allowed.includes(grant),
            setActiveContext: vi.fn(),
            getDefaultRoute: () => path,
          }}
        >
          <AskProvider area={area} orgId={orgId} orgName={orgId} userId="user">
            <AskCasaZenButton />
            <AskArrivalsButton />
            <AskArrivalInstructionsButton propertyId="p1" />
          </AskProvider>
        </WorkspaceContext.Provider>
      </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>
  );
  const result = render(tree(org, permissions));
  return (orgId: string, allowed = permissions) => result.rerender(tree(orgId, allowed));
}

beforeAll(async () => {
  await import('../ask-panel');
}, 60000);
beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});
afterEach(cleanup);

describe('read arrivals in context', () => {
  it('hides all entry points when AI is disabled even if draft actions are available', () => {
    view('/app/short-rent', 'A', DRAFTER, ASK_FLAGS, false);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(dashboardApi.getToday).not.toHaveBeenCalled();
  });

  it('recognizes the supported questions in both languages and requests clarification for other dates or properties', () => {
    expect(asksForIncompleteArrivals('Quali arrivi di oggi hanno il check-in incompleto?')).toBe(true);
    expect(asksForIncompleteArrivals('Which arrivals today have incomplete check-in?')).toBe(true);
    expect(asksForIncompleteArrivals('Quali arrivi di domani hanno il check-in incompleto?')).toBe(false);
    expect(asksForIncompleteArrivals('Arrivi da gestire a Casa Rosa')).toBe(false);
  });

  it('checks actual guest-data completeness, flags missing state and scope truncation, and only retains references', () => {
    const answer = summarizeArrivals(
      today(
        [
          stay,
          { ...stay, bookingId: 'b2', checkIn: { state: 'Completed', dataComplete: false } },
          { ...stay, bookingId: 'b3', checkIn: { state: 'NotSent', dataComplete: true } },
          { ...stay, bookingId: 'b4', checkIn: null },
          { ...stay, bookingId: 'b5', status: 'CheckedIn' },
          { ...stay, bookingId: 'b6', propertyId: 'p2' },
        ],
        12,
      ),
      'p1',
    );
    expect(answer.rows.map((row) => [row.bookingId, row.state])).toEqual([
      ['b1', 'Sent'],
      ['b2', 'Completed'],
      ['b4', 'unknown'],
    ]);
    expect(answer.partial).toBe(true);
    expect(JSON.stringify(answer)).not.toContain(stay.guestName);
    expect(() => summarizeArrivals({} as DashboardToday, null)).toThrow();
  });

  it('adds a reference only when the property and dates would identify two arrivals equally', () => {
    const { rows } = summarizeArrivals(
      today([
        { ...stay, bookingCode: 'AQ123-4402A' },
        { ...stay, bookingId: 'b2' },
        { ...stay, bookingId: 'b3', checkOutDate: addDays(day, 4) },
      ]),
      null,
    );
    expect(rows.map((row) => disambiguatingBookingReference(row, rows))).toEqual(['AQ123-4402A', 'b2', null]);
  });

  it('shows the authoritative empty state, then retries an unavailable service without replaying an old result', async () => {
    vi.mocked(dashboardApi.getToday).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(today([]));
    view();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ask.arrivalsShortcut') }));
    await screen.findByText(i18n.t('ask.unavailable'), {}, { timeout: 6000 });
    expect(screen.getByRole('link', { name: i18n.t('ask.manual') })).toHaveAttribute(
      'href',
      '/app/short-rent?today=arrivals',
    );
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ask.retry') }));
    expect(await screen.findByText(i18n.t('ask.noArrivals'))).toBeVisible();
  });

  it('aborts a pending read when the org changes; the next answer belongs to the new scope', async () => {
    let oldSignal: AbortSignal | undefined;
    vi.mocked(dashboardApi.getToday)
      .mockImplementationOnce((signal) => {
        oldSignal = signal;
        return new Promise(() => {});
      })
      .mockResolvedValueOnce(today([{ ...stay, propertyName: 'Casa Blu' }]));
    const change = view();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ask.arrivalsShortcut') }));
    await waitFor(() => expect(oldSignal).toBeDefined());
    change('B');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(oldSignal?.aborted).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ask.arrivalsShortcut') }));
    expect(await screen.findByRole('link', { name: /Casa Blu/ })).toHaveAttribute(
      'href',
      '/app/short-rent/bookings/b1?tab=guest',
    );
    change('B', []);
    expect(screen.queryByText('Casa Blu')).toBeNull();
  });

  it('withholds the read from a role without booking.read including a typed request', async () => {
    view('/app/short-rent', 'A', []);
    expect(screen.queryByRole('button', { name: i18n.t('ask.arrivalsShortcut') })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ask.title') }));
    const panel = within(await screen.findByRole('dialog'));
    fireEvent.change(panel.getByLabelText(i18n.t('ask.field')), { target: { value: i18n.t('ask.question') } });
    fireEvent.click(panel.getByRole('button', { name: i18n.t('ask.submit') }));
    expect(await panel.findByText(i18n.t('ask.accessUnavailable'))).toBeVisible();
    expect(dashboardApi.getToday).not.toHaveBeenCalled();
  });

  it('identifies an old source day and suppresses the outdated links', async () => {
    const previous = addDays(day, -1);
    vi.mocked(dashboardApi.getToday).mockResolvedValue({
      ...today([{ ...stay, checkInDate: previous }]),
      today: previous,
    });
    view();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ask.arrivalsShortcut') }));
    expect(await screen.findByText(i18n.t('ask.stale'))).toBeVisible();
    expect(screen.queryByRole('link', { name: /Casa Rosa/ })).toBeNull();
  });

});

const GUIDE = { arrival: 'Vecchie istruzioni', house: 'La casa', departure: '', parking: '', localTips: '' };
const PROPERTIES = [
  { id: 'p1', name: 'Casa Rosa' },
  { id: 'p2', name: 'Casa Blu' },
];
const HOUSE_GUIDE = '/app/short-rent/settings/house-guide';

function serve(drafts: string[]) {
  vi.mocked(ApiClient.get).mockImplementation(async (url: string) => {
    if (url === '/properties') return PROPERTIES;
    if (url === '/properties/p1') return { ...PROPERTIES[0], houseRules: 'Vecchie regole', description: '', listingTitle: null };
    if (url.endsWith('/guest-house-guide')) return GUIDE;
    throw new Error('unexpected ' + url);
  });
  for (const text of drafts) vi.mocked(ApiClient.post).mockResolvedValueOnce({ section: 'arrival', text, source: 'ai' });
  vi.mocked(ApiClient.put).mockResolvedValue(undefined);
}

async function askTyped(question: string) {
  fireEvent.click(screen.getByRole('button', { name: i18n.t('ask.title') }));
  const panel = within(await screen.findByRole('dialog'));
  fireEvent.change(panel.getByLabelText(i18n.t('ask.field')), { target: { value: question } });
  fireEvent.click(panel.getByRole('button', { name: i18n.t('ask.submit') }));
  return panel;
}

describe('Ask answers a topic and offers to do it', () => {
  it('says where the arrival instructions live with a link there, and never shows the manual', async () => {
    serve([]);
    view('/app/short-rent', 'A', DRAFTER, { ...ASK_FLAGS, askActions: false });
    const panel = await askTyped("Dove imposto le istruzioni d'arrivo?");
    const topic = await panel.findByTestId('ask-topic');
    expect(topic).toHaveAttribute('data-topic', 'arrival-instructions');
    expect(panel.getByTestId('ask-topic-where').textContent).toContain('Guida della casa › Come arrivare');
    expect(panel.getByRole('link', { name: i18n.t('ask.topics.arrival.link') })).toHaveAttribute(
      'href',
      HOUSE_GUIDE + '?field=arrival',
    );
    expect(panel.queryByTestId('ask-draft')).toBeNull();
    expect(ApiClient.post).not.toHaveBeenCalled();
  });

  it('from a booking prepares the instructions of its property and, once approved, saves only that section', async () => {
    serve(['Il check-in è dalle 16:00.']);
    view('/app/short-rent/bookings/booking1', 'A', DRAFTER, ASK_FLAGS);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ask.draftShortcut') }));
    const panel = within(await screen.findByRole('dialog'));
    expect(await panel.findByTestId('ask-draft-text', {}, { timeout: 6000 })).toHaveTextContent('Il check-in è dalle 16:00.');
    expect(ApiClient.post).toHaveBeenCalledWith(
      '/ask/guide-drafts',
      { propertyId: 'p1', section: 'arrival', request: undefined, attempt: 0 },
      expect.anything(),
    );
    expect(panel.getByRole('link', { name: i18n.t('ask.topics.arrival.link') })).toHaveAttribute(
      'href',
      HOUSE_GUIDE + '?propertyId=p1&field=arrival',
    );
    expect(await panel.findByText('Vecchie istruzioni')).toBeInTheDocument();

    fireEvent.click(panel.getByRole('button', { name: i18n.t('ask.draft.approve') }));
    await panel.findByText(i18n.t('ask.draft.saved', { subject: i18n.t('ask.topics.arrival.subject'), property: 'Casa Rosa' }));
    expect(ApiClient.put).toHaveBeenCalledWith('/properties/p1/guest-house-guide', { ...GUIDE, arrival: 'Il check-in è dalle 16:00.' });
  });

  it('when the host rejects the draft, asks again with what to change or leads to the page to do it by hand', async () => {
    serve(['Prima bozza', 'Seconda bozza']);
    view('/app/short-rent/bookings/booking1', 'A', DRAFTER, ASK_FLAGS);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ask.draftShortcut') }));
    const panel = within(await screen.findByRole('dialog'));
    await panel.findByText('Prima bozza', {}, { timeout: 6000 });
    fireEvent.click(panel.getByRole('button', { name: i18n.t('ask.draft.reject') }));

    expect(panel.getByText(i18n.t('ask.draft.retryQuestion'))).toBeVisible();
    expect(panel.getByRole('link', { name: i18n.t('ask.draft.doItMyself') })).toHaveAttribute(
      'href',
      HOUSE_GUIDE + '?propertyId=p1&field=arrival',
    );
    fireEvent.change(panel.getByLabelText(i18n.t('ask.draft.requestLabel')), { target: { value: 'Più breve' } });
    fireEvent.click(panel.getByRole('button', { name: i18n.t('ask.draft.retry') }));
    await panel.findByText('Seconda bozza');
    expect(vi.mocked(ApiClient.post).mock.lastCall?.[1]).toEqual({ propertyId: 'p1', section: 'arrival', request: 'Più breve', attempt: 1 });
    expect(ApiClient.put).not.toHaveBeenCalled();
  });

  it('without a property in context asks which one, then prepares it for that property', async () => {
    serve(['Per Casa Blu']);
    view('/app/short-rent', 'A', DRAFTER, ASK_FLAGS);
    const panel = await askTyped('Come imposto le istruzioni di arrivo?');
    expect(await panel.findByText(i18n.t('ask.topics.arrival.offer'))).toBeVisible();
    fireEvent.click(panel.getByRole('button', { name: i18n.t('ask.draft.yes') }));
    fireEvent.click(await panel.findByRole('button', { name: 'Casa Blu' }));
    await panel.findByText('Per Casa Blu');
    expect(vi.mocked(ApiClient.post).mock.lastCall?.[1]).toMatchObject({ propertyId: 'p2', section: 'arrival' });
  });

  it('writes the house rules of the property in view and, once approved, saves only that field', async () => {
    serve([]);
    vi.mocked(ApiClient.post).mockResolvedValueOnce({
      kind: 'houseRules',
      fields: { houseRules: 'Non è consentito fumare.' },
      source: 'property',
    });
    const openForm = vi.fn();
    renderHook(() => usePropertyTextUpdates('p1', openForm));
    view('/app/short-rent/properties/p1', 'A', DRAFTER, { ...ASK_FLAGS, guestPortal: false });
    const panel = await askTyped('Come scrivo le regole della casa?');
    expect((await panel.findByTestId('ask-topic-where')).textContent).toContain('Immobili › Regole › Altre regole');
    fireEvent.click(await panel.findByRole('button', { name: i18n.t('ask.draft.yes') }));

    expect(await panel.findByText('Non è consentito fumare.', {}, { timeout: 6000 })).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith(
      '/ask/property-drafts',
      { propertyId: 'p1', kind: 'houseRules', request: undefined, attempt: 0 },
      expect.anything(),
    );
    expect(panel.getByText('Vecchie regole')).toBeInTheDocument();
    fireEvent.click(panel.getByRole('button', { name: i18n.t('ask.draft.approve') }));
    await panel.findByText(
      i18n.t('ask.draft.propertySaved', { subject: i18n.t('ask.topics.houseRules.subject'), property: 'Casa Rosa' }),
    );
    expect(ApiClient.put).toHaveBeenCalledWith('/properties/p1', { houseRules: 'Non è consentito fumare.' });
    expect(openForm).toHaveBeenCalledWith({ houseRules: 'Non è consentito fumare.' });
  });

  it('proposes extras and saves them unpublished, asking the host to approve each request', async () => {
    serve([]);
    vi.mocked(ApiClient.post).mockResolvedValueOnce({
      extras: [{ name: 'Check-out posticipato', description: 'Partenza più tardi.', price: 20, pricing: 'Fixed', calendar: 'LateCheckOut', duringStay: false }],
      source: 'property',
    });
    view('/app/short-rent/properties/p1', 'A', DRAFTER, ASK_FLAGS);
    const panel = await askTyped('Voglio offrire servizi extra agli ospiti');
    fireEvent.click(await panel.findByRole('button', { name: i18n.t('ask.draft.yes') }));

    expect(await panel.findByText('Check-out posticipato', {}, { timeout: 6000 })).toBeVisible();
    expect(panel.getByText(i18n.t('ask.draft.extrasNote'))).toBeVisible();
    fireEvent.click(panel.getByRole('button', { name: i18n.t('ask.draft.approve') }));
    await panel.findByText(i18n.t('ask.draft.extrasSaved', { property: 'Casa Rosa' }));
    expect(ApiClient.put).toHaveBeenCalledWith('/properties/p1/guest-host-extras/00000000-0000-0000-0000-000000000000', {
      name: 'Check-out posticipato',
      description: 'Partenza più tardi.',
      price: 20,
      pricing: 'Fixed',
      inventory: null,
      cutoffHours: 0,
      duringStay: false,
      requiresApproval: true,
      calendar: 'LateCheckOut',
      published: false,
    });
  });

  it('after a save that stopped halfway, shows the extras already saved and says they stay when the host rejects the rest', async () => {
    serve([]);
    vi.mocked(ApiClient.post).mockResolvedValueOnce({
      extras: [
        { name: 'Check-out posticipato', description: 'Partenza più tardi.', price: 20, pricing: 'Fixed', calendar: 'LateCheckOut', duringStay: false },
        { name: 'Kit di benvenuto', description: 'Vino e dolci.', price: 15, pricing: 'Fixed', calendar: 'None', duringStay: false },
      ],
      source: 'property',
    });
    vi.mocked(ApiClient.put).mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('offline'));
    // A refresh that never ends: the error must show without waiting for it.
    const refresh = vi.spyOn(QueryClient.prototype, 'invalidateQueries').mockReturnValue(new Promise<void>(() => {}));
    view('/app/short-rent/properties/p1', 'A', DRAFTER, ASK_FLAGS);
    const panel = await askTyped('Voglio offrire servizi extra agli ospiti');
    fireEvent.click(await panel.findByRole('button', { name: i18n.t('ask.draft.yes') }));
    expect(await panel.findByText('Kit di benvenuto', {}, { timeout: 6000 })).toBeVisible();

    fireEvent.click(panel.getByRole('button', { name: i18n.t('ask.draft.approve') }));
    expect(await panel.findByText(i18n.t('ask.draft.saveFailed'))).toBeVisible();
    expect(panel.getAllByText(i18n.t('ask.draft.extraSaved'))).toHaveLength(1);
    await waitFor(() => expect(refresh).toHaveBeenCalledWith({ queryKey: ['host-extras', 'p1'] }));
    refresh.mockRestore();
    fireEvent.click(panel.getByRole('button', { name: i18n.t('ask.draft.reject') }));
    expect(await panel.findByText(i18n.t('ask.draft.extrasKept', { names: 'Check-out posticipato', count: 1 }))).toBeVisible();
    expect(ApiClient.put).toHaveBeenCalledTimes(2);
  });

  it('prepares both chat replies on the times and saves them together in the house guide', async () => {
    serve([]);
    vi.mocked(ApiClient.post)
      .mockResolvedValueOnce({ section: 'checkInHours', text: 'Il check-in è dalle 15:00.', source: 'ai' })
      .mockResolvedValueOnce({ section: 'checkOutHours', text: 'Il check-out è entro le 10:00.', source: 'property' });
    view('/app/short-rent/properties/p1', 'A', DRAFTER, ASK_FLAGS);
    const panel = await askTyped('Come imposto le risposte automatiche?');
    fireEvent.click(await panel.findByRole('button', { name: i18n.t('ask.draft.yes') }));

    expect(await panel.findByText('Il check-out è entro le 10:00.', {}, { timeout: 6000 })).toBeVisible();
    expect(vi.mocked(ApiClient.post).mock.calls.map((call) => (call[1] as { section: string }).section)).toEqual(['checkInHours', 'checkOutHours']);
    expect(panel.getByText(i18n.t('ask.draft.sourceAi'))).toBeVisible();
    fireEvent.click(panel.getByRole('button', { name: i18n.t('ask.draft.approve') }));
    await panel.findByText(i18n.t('ask.draft.chatSaved', { property: 'Casa Rosa' }));
    expect(ApiClient.put).toHaveBeenCalledWith('/properties/p1/guest-house-guide', {
      ...GUIDE,
      checkInHours: 'Il check-in è dalle 15:00.',
      checkOutHours: 'Il check-out è entro le 10:00.',
    });
  });

  it('explains an area without a draft and, with no property in view, leads to the list of the properties', async () => {
    serve([]);
    view('/app/short-rent', 'A', DRAFTER, ASK_FLAGS);
    const panel = await askTyped('Come collego il calendario di Airbnb?');
    expect((await panel.findByTestId('ask-topic-where')).textContent).toContain('Immobili › Calendari iCal › Collega un calendario');
    expect(panel.getByRole('link', { name: i18n.t('ask.openProperties') })).toHaveAttribute('href', '/app/short-rent/properties');
    expect(panel.queryByTestId('ask-draft')).toBeNull();
  });

  it('opens the prices step for who may change the property, and the prices of the property for who may only read it', async () => {
    serve([]);
    view('/app/short-rent/properties/p1', 'A', DRAFTER, ASK_FLAGS);
    let panel = await askTyped('Come cambio il prezzo per notte?');
    expect(await panel.findByRole('link', { name: i18n.t('ask.topics.prices.link') })).toHaveAttribute('href', propertyWizardPath('p1', 'prices'));
    expect(panel.getByText(i18n.t('ask.topics.prices.answer'))).toBeVisible();
    cleanup();

    view('/app/short-rent/properties/p1', 'A', [...HOST, 'property.read'], ASK_FLAGS);
    panel = await askTyped('Dove vedo il prezzo per notte?');
    expect(await panel.findByRole('link', { name: i18n.t('ask.topics.prices.link') })).toHaveAttribute('href', propertyTabPath('p1', 'pricing'));
    expect(panel.getByText(i18n.t('ask.topics.prices.readAnswer'))).toBeVisible();
    expect(panel.queryByText(i18n.t('ask.topics.prices.answer'))).toBeNull();
    expect(panel.getByTestId('ask-topic-where').textContent).toContain(i18n.t('property.detail.sections.pricing'));
  });

  it('keeps the shortcut and the offer away from a role that may not change the guest portal', async () => {
    serve([]);
    view('/app/short-rent/bookings/booking1', 'A', [...HOST, 'property.read', 'guestportal.manage', 'org.billing.admin'], ASK_FLAGS);
    expect(screen.queryByRole('button', { name: i18n.t('ask.draftShortcut') })).toBeNull();
    const panel = await askTyped('Come imposto le istruzioni di arrivo?');
    expect(await panel.findByTestId('ask-topic')).toHaveAttribute('data-topic', 'arrival-instructions');
    expect(panel.queryByTestId('ask-draft')).toBeNull();
    expect(ApiClient.post).not.toHaveBeenCalled();
  });
});

describe('TopicAnswer', () => {
  // The two places differ here on purpose: for the prices both read «Prezzi», and a test on them could not tell one from the other.
  const topic = {
    ...topicById('prices')!,
    placeKeys: ['common.save'],
    readOnly: { link: () => '/read-only', answerKey: 'ask.topics.prices.readAnswer', placeKeys: ['common.cancel'] },
  };

  function answerFor(allowed: string[]) {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <WorkspaceContext.Provider
            value={{
              activeContext: 'short-rent',
              contexts: [],
              isReady: true,
              hasPermission: (_area, grant) => allowed.includes(grant),
              setActiveContext: vi.fn(),
              getDefaultRoute: () => '/app/short-rent',
            }}
          >
            <TopicAnswer topic={topic} propertyId="p1" bookingId={null} drafts={{ portal: false, property: false }} autoDraft={false} onNavigate={vi.fn()} />
          </WorkspaceContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    return { where: screen.getByTestId('ask-topic-where').textContent, link: screen.getByRole('link').getAttribute('href') };
  }

  it('gives who may change the property the place, the text and the link of the topic', () => {
    const { where, link } = answerFor(['property.read', 'property.write']);
    expect(where).toContain(i18n.t('common.save'));
    expect(where).not.toContain(i18n.t('common.cancel'));
    expect(link).toBe(propertyWizardPath('p1', 'prices'));
    expect(screen.getByText(i18n.t('ask.topics.prices.answer'))).toBeVisible();
  });

  it('gives who may only read the property the place, the text and the link written for them', () => {
    const { where, link } = answerFor(['property.read']);
    expect(where).toContain(i18n.t('common.cancel'));
    expect(where).not.toContain(i18n.t('common.save'));
    expect(link).toBe('/read-only');
    expect(screen.getByText(i18n.t('ask.topics.prices.readAnswer'))).toBeVisible();
  });
});

describe('work handed over from Ask', () => {
  const CARDS: FeatureFlags = { ...DEFAULT_FEATURE_FLAGS, routines: true, messageAssistant: true, assistantAutoSend: true, dashboardPlanner: true, dashboardTodayCards: true };
  beforeEach(async () => {
    useAutomationStore.setState({ request: null });
    vi.mocked(ApiClient.get).mockResolvedValue([]);
    vi.mocked(ApiClient.post).mockClear();
    await i18n.changeLanguage('it');
  });
  afterEach(cleanup);
  const write = async (text: string) => {
    fireEvent.click(screen.getByRole('button', { name: /Chiedi a CasaZen/ }));
    fireEvent.change(await screen.findByLabelText('La tua domanda'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Chiedi' }));
  };

  it('opens the wizard for a clear request, without asking the model', async () => {
    view('/app/short-rent', 'A', DRAFTER, CARDS);
    await write('Automatizza le pulizie');
    await waitFor(() => expect(useAutomationStore.getState().request).toMatchObject({ kind: 'cleaning' }));
    expect(ApiClient.post).not.toHaveBeenCalled();
  });

  it('asks which one when the request names two, with a routine of their own as last choice', async () => {
    view('/app/short-rent', 'A', DRAFTER, CARDS);
    await write('Automatizza pulizie e risposte');
    expect(await screen.findByText('Quale di questi?')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('ask-automate-custom'));
    expect(useAutomationStore.getState().request).toMatchObject({ kind: 'custom', text: 'Automatizza pulizie e risposte' });
  });

  it('turns «crea una routine» into the same wizard', async () => {
    view('/app/short-rent', 'A', DRAFTER, CARDS);
    await write('Crea una routine per avvisare il team');
    await waitFor(() => expect(useAutomationStore.getState().request).toMatchObject({ kind: 'custom', text: 'Crea una routine per avvisare il team' }));
  });

  it.each([
    'Invia il link per il portale ospiti automaticamente dopo la conferma della prenotazione',
    'ho troppe attività da fare, possiamo automatizzarne qualcuna?',
    'Paga i fornitori in automatico quando ti confermano che l’attività è stata fatta, però prima controllala',
  ])('hands «%s» to the conversation as it is', async (text) => {
    view('/app/short-rent', 'A', DRAFTER, { ...CARDS, routineProposals: true });
    await write(text);
    await waitFor(() => expect(useAutomationStore.getState().request).toMatchObject({ kind: 'custom', text }));
    expect(ApiClient.post).not.toHaveBeenCalled();
  });

  it('says it is not available to who may not automate', async () => {
    view('/app/short-rent', 'A', HOST, CARDS);
    await write('Automatizza le pulizie');
    expect(useAutomationStore.getState().request).toBeNull();
  });

  describe('with «Affida un lavoro»', () => {
    const BUILDER: FeatureFlags = { ...CARDS, routineProposals: true, agentEngine: true, agentBuilder: true };
    const OPERATOR = [...DRAFTER, 'agents.read', 'agents.write'];
    beforeEach(() => {
      window.sessionStorage.clear();
      useBuilderStore.setState({ conversations: {} });
      vi.mocked(ApiClient.post).mockResolvedValue(ASKS_WHO);
    });

    it('offers accessible account pages and lets the person edit an example before sending', async () => {
      view('/app/account/billing', 'A', [...OPERATOR, 'org.members.manage'], { ...BUILDER, unifiedNavigation: true }, true, 'account');
      fireEvent.click(screen.getByRole('button', { name: /Chiedi a CasaZen/ }));
      const field = await screen.findByLabelText('La tua domanda');
      expect(screen.getByRole('link', { name: i18n.t('ask.billingDetails') })).toHaveAttribute('href', '/app/account/billing/details');
      expect(screen.getByRole('link', { name: i18n.t('ask.invite') })).toHaveAttribute('href', '/app/account/people/invite');
      expect(screen.getByRole('link', { name: i18n.t('ask.plan') })).toHaveAttribute('href', '/app/account/billing/plan');
      fireEvent.click(screen.getByTestId('ask-job-example'));
      expect(field).toHaveFocus();
      expect(field).toHaveValue(i18n.t('ask.exampleJob'));
      expect(ApiClient.post).not.toHaveBeenCalled();
      const text = 'Avvisami di ogni pagamento rifiutato';
      fireEvent.change(field, { target: { value: text } });
      fireEvent.click(screen.getByRole('button', { name: 'Chiedi' }));
      await screen.findByTestId('ask-builder');
      expect(vi.mocked(ApiClient.post).mock.calls[0][1]).toEqual({ text });
    });

    it('opens the original job chooser without submitting an example', async () => {
      view('/app/short-rent', 'A', OPERATOR, BUILDER);
      fireEvent.click(screen.getByRole('button', { name: /Chiedi a CasaZen/ }));
      fireEvent.click(await screen.findByRole('button', { name: 'Altri lavori' }));
      expect(await screen.findByTestId('agent-builder-write')).toBeInTheDocument();
      expect(ApiClient.post).not.toHaveBeenCalled();
    });

    it('keeps restricted billing and invitation links out of the account panel', async () => {
      view('/app/account', 'A', HOST, { ...BUILDER, unifiedNavigation: true }, true, 'account');
      fireEvent.click(screen.getByRole('button', { name: /Chiedi a CasaZen/ }));
      await screen.findByLabelText('La tua domanda');
      expect(screen.queryByText(i18n.t('ask.account'))).not.toBeInTheDocument();
      expect(screen.queryByTestId('ask-hand-over-words')).not.toBeInTheDocument();
    });

    it('builds the flow in the same panel, from the words already written', async () => {
      view('/app/short-rent/bookings/b1', 'A', OPERATOR, BUILDER);
      await write('Crea una routine per avvisare il team');
      const conversation = await screen.findByTestId('ask-builder');
      expect(ApiClient.post).toHaveBeenCalledWith('/agents/requests', { text: 'Crea una routine per avvisare il team', context: { bookingId: 'b1' } }, expect.anything());
      expect(within(conversation).getByRole('radiogroup', { name: 'Chi contatto per prima?' })).toBeInTheDocument();
      expect(useAutomationStore.getState().request).toBeNull();
      fireEvent.click(within(conversation).getByRole('button', { name: 'Chiedi altro' }));
      expect(screen.getByLabelText('La tua domanda')).toBeInTheDocument();
    });

    it('says the steps in words, and shows them one by one in the panel', async () => {
      vi.mocked(ApiClient.post).mockResolvedValue(PROPOSES_CLEANING);
      view('/app/short-rent', 'A', OPERATOR, BUILDER);
      await write('Crea una routine per avvisare il team');
      const conversation = await screen.findByTestId('ask-builder');
      expect(conversation).toHaveTextContent('A ogni partenza trovo chi pulisce e controllo che la casa sia pronta.');
      expect(conversation).not.toHaveTextContent('Avviso di ritardo');
      fireEvent.click(within(conversation).getByRole('button', { name: 'Vedi il flusso' }));
      expect(useAgentsStore.getState().panel).toMatchObject({ kind: 'build', request: { intent: 'new', continues: true } });
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('keeps the ready-made jobs in their own panel, and offers the words as last choice', async () => {
      view('/app/short-rent', 'A', OPERATOR, BUILDER);
      await write('Automatizza le pulizie');
      await waitFor(() => expect(useAutomationStore.getState().request).toMatchObject({ kind: 'cleaning' }));
      expect(ApiClient.post).not.toHaveBeenCalled();
      cleanup();
      view('/app/short-rent', 'A', OPERATOR, BUILDER);
      await write('Automatizza pulizie e risposte');
      fireEvent.click(await screen.findByTestId('ask-hand-over-words'));
      expect(await screen.findByTestId('ask-builder')).toBeInTheDocument();
    });

    it('is not offered to who may only read the flows', async () => {
      view('/app/short-rent', 'A', [...DRAFTER, 'agents.read'], BUILDER);
      fireEvent.click(screen.getByRole('button', { name: /Chiedi a CasaZen/ }));
      await screen.findByLabelText('La tua domanda');
      expect(screen.queryByTestId('ask-hand-over-words')).not.toBeInTheDocument();
    });

    describe('a question no page answers', () => {
      const QUESTION = 'Qual è il senso della vita?';
      const NOT_FOUND = /Non ho trovato una risposta/;
      const ANSWERED: AgentRequestState = { ...ASKS_WHO, status: 'done', question: null, messages: [{ from: 'you', text: QUESTION }, { from: 'casazen', text: 'Risposta della guida (TEST).' }] };
      const serverSays = (navigation: () => Promise<unknown>, conversation: () => Promise<unknown> = async () => ANSWERED) =>
        vi.mocked(ApiClient.post).mockImplementation(((url: string) => (url === '/ask/navigation' ? navigation() : conversation())) as never);
      const sent = (to: string) => vi.mocked(ApiClient.post).mock.calls.filter(([url]) => url === to);
      const unknown = async () => ({ kind: 'unknown' });
      const askAgain = (text = QUESTION) => {
        fireEvent.change(screen.getByLabelText('La tua domanda'), { target: { value: text } });
        fireEvent.click(screen.getByRole('button', { name: 'Chiedi' }));
      };
      // The browser remembers a conversation that was left open, as after a reload: each test starts with none.
      beforeEach(() => sessionStorage.clear());
      afterEach(() => { demo.on = false; });

      it('is handed to the conversation in the words of the person, with the place they are in', async () => {
        serverSays(unknown);
        view('/app/short-rent/bookings/b1', 'A', OPERATOR, BUILDER);
        await write(QUESTION);
        expect(await screen.findByTestId('ask-builder')).toHaveTextContent('Risposta della guida (TEST).');
        expect(sent('/agents/requests')).toEqual([['/agents/requests', { text: QUESTION, context: { bookingId: 'b1' } }, expect.anything()]]);
        expect(sent('/ask/navigation')).toHaveLength(1);
        expect(screen.queryByText(NOT_FOUND)).not.toBeInTheDocument();
      });

      it('is sent once, however many times it is asked while CasaZen answers', async () => {
        let answer: (state: AgentRequestState) => void = () => undefined;
        serverSays(unknown, () => new Promise((resolve) => { answer = resolve; }));
        view('/app/short-rent', 'A', OPERATOR, BUILDER);
        await write(QUESTION);
        await waitFor(() => expect(sent('/agents/requests')).toHaveLength(1));
        askAgain();
        askAgain(`  ${QUESTION} `);
        answer(ANSWERED);
        expect(await screen.findByTestId('ask-builder')).toBeInTheDocument();
        expect(sent('/agents/requests')).toHaveLength(1);
        expect(sent('/ask/navigation')).toHaveLength(1);
      });

      it('starts no second conversation for other words while CasaZen answers the first ones', async () => {
        let answer: (state: AgentRequestState) => void = () => undefined;
        serverSays(unknown, () => new Promise((resolve) => { answer = resolve; }));
        view('/app/short-rent', 'A', OPERATOR, BUILDER);
        await write(QUESTION);
        await waitFor(() => expect(sent('/agents/requests')).toHaveLength(1));
        askAgain('Che cosa viene dopo la vita?');
        expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument();
        answer(ANSWERED);
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(sent('/agents/requests')).toEqual([['/agents/requests', { text: QUESTION }, expect.anything()]]);
        expect(screen.getByText(NOT_FOUND)).toBeInTheDocument();
      });

      it('keeps the pages that answer it, and starts no conversation', async () => {
        serverSays(async () => ({ kind: 'page', term: 'Prenotazioni' }));
        view('/app/short-rent', 'A', OPERATOR, BUILDER);
        await write(QUESTION);
        expect(await screen.findByText('Ecco dove puoi farlo:')).toBeInTheDocument();
        expect(sent('/agents/requests')).toHaveLength(0);
      });

      it.each<[string, string[], FeatureFlags]>([
        ['who may only read the flows', [...DRAFTER, 'agents.read'], BUILDER],
        ['an organization without «Affida un lavoro»', OPERATOR, { ...BUILDER, agentBuilder: false }],
      ])('keeps the answer it had for %s', async (_, permissions, flags) => {
        serverSays(unknown);
        view('/app/short-rent', 'A', permissions, flags);
        await write(QUESTION);
        expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument();
        expect(sent('/agents/requests')).toHaveLength(0);
      });

      it('leaves a conversation that is open where it is, and still offers to start another', async () => {
        serverSays(unknown, async () => ASKS_WHO);
        view('/app/short-rent', 'A', OPERATOR, BUILDER);
        await write('Crea una routine per avvisare il team');
        fireEvent.click(within(await screen.findByTestId('ask-builder')).getByRole('button', { name: 'Chiedi altro' }));
        askAgain();
        expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument();
        expect(sent('/agents/requests')).toHaveLength(1);
        fireEvent.click(screen.getByTestId('ask-hand-over-words'));
        await screen.findByTestId('ask-builder');
        expect(sent('/agents/requests').map(([, body]) => body)).toEqual([{ text: 'Crea una routine per avvisare il team' }, { text: QUESTION }]);
      });

      it('is handed over after a request CasaZen could not do and had no other way to offer for', async () => {
        const noOtherWay: AgentRequestState = { ...CANNOT, gap: { ...CANNOT.gap!, alternative: null } };
        serverSays(unknown, vi.fn().mockResolvedValueOnce(noOtherWay).mockResolvedValue(ANSWERED));
        view('/app/short-rent', 'A', OPERATOR, BUILDER);
        await write('Automatizza l’apertura della porta quando arriva il tecnico');
        fireEvent.click(within(await screen.findByTestId('ask-builder')).getAllByRole('button', { name: 'Chiedi altro' })[0]);
        askAgain();
        expect(await screen.findByTestId('ask-builder')).toHaveTextContent('Risposta della guida (TEST).');
        expect(sent('/agents/requests')).toHaveLength(2);
      });

      it('leaves where it is a request CasaZen could not do but offered another way for', async () => {
        serverSays(unknown, vi.fn().mockResolvedValue(CANNOT));
        view('/app/short-rent', 'A', OPERATOR, BUILDER);
        await write('Automatizza l’apertura della porta quando arriva il tecnico');
        fireEvent.click(within(await screen.findByTestId('ask-builder')).getByRole('button', { name: 'Chiedi altro' }));
        askAgain();
        expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument();
        expect(sent('/agents/requests')).toHaveLength(1);
      });

      it('leaves a conversation the browser remembers from before a reload where it is too', async () => {
        const me = buildDemoProfile('short-stay');
        openRequest(conversationKey(me.org?.id, me.id, undefined), ASKS_WHO);
        useBuilderStore.setState({ conversations: {} });
        serverSays(unknown);
        view('/app/short-rent', 'A', OPERATOR, BUILDER);
        await write(QUESTION);
        expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument();
        expect(sent('/agents/requests')).toHaveLength(0);
      });

      it('keeps the answer it had in the demo, whose conversation only shows how a flow is made', async () => {
        demo.on = true;
        serverSays(unknown);
        view('/app/short-rent', 'A', OPERATOR, BUILDER);
        await write(QUESTION);
        expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument();
        expect(sent('/agents/requests')).toHaveLength(0);
      });

      it('says that CasaZen cannot answer when the conversation does not start, and can be tried again', async () => {
        serverSays(unknown, vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(ANSWERED));
        view('/app/short-rent', 'A', OPERATOR, BUILDER);
        await write(QUESTION);
        expect(await screen.findByText('CasaZen non riesce a rispondere. Riprova tra poco.')).toBeInTheDocument();
        fireEvent.click(screen.getByTestId('ask-hand-over-words'));
        expect(await screen.findByTestId('ask-builder')).toHaveTextContent('Risposta della guida (TEST).');
        expect(sent('/agents/requests')).toHaveLength(2);
      });

      it('is not handed over once the panel is gone', async () => {
        let found: (intent: { kind: string }) => void = () => undefined;
        serverSays(() => new Promise((resolve) => { found = resolve; }));
        const change = view('/app/short-rent', 'A', OPERATOR, BUILDER);
        await write(QUESTION);
        await waitFor(() => expect(sent('/ask/navigation')).toHaveLength(1));
        change('B');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        found({ kind: 'unknown' });
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(sent('/agents/requests')).toHaveLength(0);
      });
    });
  });
});
