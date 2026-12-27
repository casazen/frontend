import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { agentsApi } from '@/api/agents.api';
import { routinesApi } from '@/api/routines.api';
import { flowsSource } from '@/components/shared/command-palette/sources/flows';
import type { CommandContext } from '@/components/shared/command-palette/types';
import { getArea } from '@/config/areas';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import i18n from '@/i18n/config';
import { buildDemoProfile } from '@/lib/demo-profile';
import { ARRIVAL_FLOW, ARRIVAL_ROUTINE, CLEANING_FLOW, FLOWS, NOBODY_RUN, OVERVIEW, PRICE_RUN, ROUTINES, RUNS, runDetail } from '@/test/agents-fixtures';
import { expectNoAxeViolations } from '@/test/axe';
import { SHORT_RENT_ROLE_PERMISSIONS, workspacePredicateOf } from '@/test/host-roles';
import { contextOf } from '@/test/org-contexts';
import type { Booking } from '@/types';
import type { ApprovalQueueItem } from '@/types/approval-queue.types';
import type { ServiceRequest } from '@/types/service-request';
import { AGENTS_PATH } from '../agents-paths';
import { useAgentsStore } from '../agents-store';
import { QuestionCard } from '../components/question-card';
import { AgentApproval } from '../places/agent-approval';
import { AgentReply } from '../places/agent-reply';
import { BookingFlows } from '../places/booking-flows';
import { CleaningFlowNote, CleaningOrigin } from '../places/cleaning-flow';
import { FlowOfRoutine } from '../places/flow-name';
import { RequestOrigin } from '../places/request-origin';
import { TodayAgents } from '../places/today-agents';
import { useBookingAgentEvents } from '../places/use-booking-agent-events';

vi.mock('@/api/agents.api', () => ({ agentsApi: { overview: vi.fn(), flows: { list: vi.fn() }, runs: { list: vi.fn(), get: vi.fn(), takeOver: vi.fn() } } }));
vi.mock('@/api/routines.api', () => ({ routinesApi: { getAll: vi.fn() } }));
vi.mock('@/queries/use-scheduled-messages', () => ({
  useScheduledMessages: () => ({ data: [{ id: 'message-1', routineId: ARRIVAL_ROUTINE.id, status: 'Scheduled', plannedAtUtc: '2026-12-27T08:00:00Z' }] }),
}));
vi.mock('@/features/bookings/lib/booking-routines', () => ({ activeStayRoutines: (routines: { active: boolean }[]) => routines.filter(({ active }) => active) }));

const api = vi.mocked(agentsApi, { deep: true });
const booking = { id: 'booking-1', propertyId: 'property-1' } as Booking;
const cleaning = { id: 'request-1', bookingId: 'booking-1', createdByCleaningRoutine: true } as ServiceRequest;
const [title, detail] = ['Offerta di 95 € a Ospite di prova', 'Una notte in più · Casa Navigli (TEST)'];
const approval = { id: 'approval-1', itemType: 'AgentAction', itemId: PRICE_RUN.question.id, contentText: `${title}\n\n${detail}`, source: 'flow', status: 'Pending', expiresAt: '2026-12-27T10:00:00Z', createdAt: '2026-12-26T08:00:00Z' } as unknown as ApprovalQueueItem;

const EVERYTHING: readonly string[] = SHORT_RENT_ROLE_PERMISSIONS.property_owner;
const ONLY_READS = EVERYTHING.filter((permission) => permission !== 'agents.write');
const SOMEBODY_ELSE = 'Non hai il permesso per questa funzione in questa casa. Chiedi a un amministratore.';
const notFor = (run: typeof PRICE_RUN): typeof PRICE_RUN => ({ ...run, question: { ...run.question, canAnswer: false } });

function wrapper(flags: Partial<FeatureFlags> = {}, permissions = EVERYTHING, contexts = [contextOf('short-rent', 'property_owner', [...permissions])], addons?: string[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['me'], { ...buildDemoProfile('short-stay'), ...(addons && { workspaceSubscriptionActive: true, commercialEnabledAddons: addons }) });
  return function Providers({ children }: { children: ReactElement }) {
    return (
      <QueryClientProvider client={client}>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, routines: true, agentEngine: true, agentBuilder: true, scheduledMessages: true, ...flags }, isLoading: false }}>
          <WorkspaceContext.Provider value={{ contexts, hasPermission: workspacePredicateOf(contexts) } as unknown as WorkspaceContextValue}>
            <MemoryRouter>{children}</MemoryRouter>
          </WorkspaceContext.Provider>
        </FeatureFlagsContext.Provider>
      </QueryClientProvider>
    );
  };
}
const show = (element: ReactElement, flags?: Partial<FeatureFlags>, permissions?: readonly string[]) => render(element, { wrapper: wrapper(flags, permissions) });

describe('the way from a question to the limits of the strategy', () => {
  const LIMITS = { unifiedNavigation: true, revenueStrategy: true };
  const administrator = [contextOf('short-rent', 'property_owner', [...EVERYTHING]), contextOf('account', 'org_owner', ['org.settings.manage'])];
  const asks = (code: string) => ({ ...PRICE_RUN, question: { ...PRICE_RUN.question, code, input: null } });
  const card = (code: string, flags: Partial<FeatureFlags> = LIMITS, contexts = administrator, addons = ['ai']) => {
    const Providers = wrapper(flags, EVERYTHING, contexts, addons);
    render(<Providers><QuestionCard run={asks(code)} place="list" canAnswer /></Providers>);
    return screen.queryByRole('link', { name: 'Limiti e periodi' });
  };

  it.each(['pricing.apply', 'calendar.apply_rules', 'calendar.apply_rules_fill_gaps', 'pricing.set_stay_discounts'])('is in the question of %s', (code) => {
    expect(card(code)).toHaveAttribute('href', '/app/settings/bookings/revenue-strategy');
  });

  it('is not in the other questions, nor for who cannot open the page', () => {
    expect(card('amount.over_limit')).toBeNull();
    cleanup();
    expect(card('pricing.apply', { ...LIMITS, revenueStrategy: false })).toBeNull();
    cleanup();
    expect(card('pricing.apply', LIMITS, [contextOf('short-rent', 'property_manager', [...EVERYTHING])])).toBeNull();
    cleanup();
    expect(card('pricing.apply', LIMITS, administrator, [])).toBeNull();
  });
});

beforeEach(async () => {
  await i18n.changeLanguage('it');
  useAgentsStore.setState({ panel: null, announced: null });
  api.overview.mockResolvedValue(OVERVIEW);
  api.flows.list.mockResolvedValue(FLOWS);
  api.runs.list.mockImplementation(async (filters) => RUNS.filter((run) => (!filters?.subjectId || run.subject?.id === filters.subjectId) && (!filters?.flowId || run.flowId === filters.flowId)));
  api.runs.get.mockImplementation(async (id) => runDetail(RUNS.find((run) => run.id === id) ?? PRICE_RUN));
  vi.mocked(routinesApi.getAll).mockResolvedValue(ROUTINES);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('with the engine off', () => {
  it('every place says what it said before, and asks nothing to the server', async () => {
    const { container } = show(
      <>
        <TodayAgents />
        <CleaningOrigin>Routine AI</CleaningOrigin>
        <CleaningFlowNote><p>Vai alle automazioni</p></CleaningFlowNote>
        <FlowOfRoutine routineId={ARRIVAL_ROUTINE.id} />
        <RequestOrigin request={cleaning} />
        <AgentReply agent={{ name: 'Ospiti', runId: PRICE_RUN.id }} canReply />
      </>, { agentEngine: false });
    expect(container).toHaveTextContent(/^Routine AIVai alle automazioni$/);
    for (const asked of [api.overview, api.flows.list, api.runs.list, api.runs.get, routinesApi.getAll]) expect(asked).not.toHaveBeenCalled();
  });
});

describe('on the Cruscotto', () => {
  it('the decisions come first, then the flows at work', async () => {
    show(<TodayAgents />);
    const card = await screen.findByTestId('today-agents');
    expect(within(card).getAllByRole('link', { name: 'Rispondi' })[0]).toHaveAttribute('href', `${AGENTS_PATH}/runs/${PRICE_RUN.id}`);
    expect(await within(card).findByText('5 flussi attivi')).toBeVisible();
    expect(card).toHaveTextContent('4 lavori fatti oggi');
    await expectNoAxeViolations(card);
  });

  it('a decision the server would not take from the reader is only shown, not asked', async () => {
    api.overview.mockResolvedValue({ ...OVERVIEW, questions: [notFor(PRICE_RUN), NOBODY_RUN] });
    show(<TodayAgents />);
    const card = await screen.findByTestId('today-agents');
    expect(within(card).getAllByRole('link', { name: 'Vedi' })[0]).toHaveAttribute('href', `${AGENTS_PATH}/runs/${PRICE_RUN.id}`);
    expect(within(card).getByRole('link', { name: 'Rispondi' })).toHaveAttribute('href', `${AGENTS_PATH}/runs/${NOBODY_RUN.id}`);
  });

  it('nothing is shown when no flow works and nobody waits', async () => {
    api.overview.mockResolvedValue({ ...OVERVIEW, questions: [] });
    api.flows.list.mockResolvedValue([]);
    show(<TodayAgents />);
    await waitFor(() => expect(api.overview).toHaveBeenCalled());
    expect(screen.queryByTestId('today-agents')).toBeNull();
  });
});

describe('on a booking', () => {
  it('each flow says what it is doing or when it starts', async () => {
    show(<BookingFlows booking={booking} />);
    const card = await screen.findByTestId('booking-flows');
    await waitFor(() => expect(card).toHaveTextContent('Parte il 27 dicembre alle 9:00'));
    expect(card).toHaveTextContent('Sta aspettando la tua risposta');
    expect(within(card).getByRole('link', { name: CLEANING_FLOW.name })).toHaveAttribute('href', `${AGENTS_PATH}/runs/${PRICE_RUN.id}`);
    fireEvent.click(screen.getByTestId('booking-add-flow'));
    expect(useAgentsStore.getState().panel).toEqual({ kind: 'build', request: { intent: 'new', context: { bookingId: 'booking-1', propertyId: 'property-1' } } });
  });

  it.each<[string, () => void, readonly string[]]>([
    ['the server would refuse', () => api.runs.list.mockResolvedValue([notFor(PRICE_RUN)]), EVERYTHING],
    ['only reads the agents', () => undefined, ONLY_READS],
  ])('a job that waits for somebody else is waiting, not waiting for who %s', async (_, arrange, permissions) => {
    arrange();
    show(<BookingFlows booking={booking} />, {}, permissions);
    const card = await screen.findByTestId('booking-flows');
    expect(within(card).getByRole('link', { name: CLEANING_FLOW.name })).toHaveAttribute('href', `${AGENTS_PATH}/runs/${PRICE_RUN.id}`);
    expect(card).toHaveTextContent('In attesa');
    expect(card).not.toHaveTextContent('Sta aspettando la tua risposta');
  });

  it('the routines are not asked for where they are off, and the jobs at work are still told', async () => {
    show(<><BookingFlows booking={booking} /><CleaningOrigin>Routine AI</CleaningOrigin></>, { routines: false });
    const card = await screen.findByTestId('booking-flows');
    expect(card).toHaveTextContent('Sta aspettando la tua risposta');
    expect(card).not.toHaveTextContent('Parte il');
    expect(screen.getByText('Routine AI')).toBeVisible();
    expect(routinesApi.getAll).not.toHaveBeenCalled();
  });

  it('the history names who did each thing, and does not repeat the routines', async () => {
    const { result } = renderHook(() => useBookingAgentEvents('booking-1'), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.length).toBeGreaterThan(0));
    expect(result.current.map(({ title: words, actor }) => [words, actor])).toContainEqual(['Richiesta mandata ad Anna', 'Agente Pulizie']);
    expect(result.current.some(({ title: words }) => words.startsWith('Pulizia da fare'))).toBe(false);
    expect(result.current.filter(({ href }) => href).map(({ title: words }) => words)).toEqual(['Marco chiede 70 €. Aspetto la tua risposta']);
    expect(api.runs.get).toHaveBeenCalledTimes(1);
  });

  it('the history says it was the person who refused, not the agent that asked', async () => {
    const { result } = renderHook(() => useBookingAgentEvents('booking-2'), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.length).toBeGreaterThan(0));
    expect(result.current.map(({ title: words, actor }) => [words, actor])).toEqual([['Ha rifiutato', 'Anna'], ['Non ha risposto', 'Marco']]);
  });

  it('every scheduled message names its flow', async () => {
    show(<FlowOfRoutine routineId={ARRIVAL_ROUTINE.id} />);
    expect(await screen.findByRole('link', { name: `Flusso: ${ARRIVAL_FLOW.name}` })).toBeVisible();
  });
});

describe('on a cleaning', () => {
  it('the flow is named, with the way to it', async () => {
    show(<><CleaningOrigin>Routine AI</CleaningOrigin><CleaningFlowNote>{null}</CleaningFlowNote></>);
    expect(await screen.findByText(/crea e segue la pulizia a ogni partenza/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Apri il flusso' })).toHaveAttribute('href', `${AGENTS_PATH}/flows/${CLEANING_FLOW.id}`);
    expect(screen.queryByText('Routine AI')).toBeNull();
  });

  it('the request says which agent asked for it, and the person can go on by hand', async () => {
    api.runs.takeOver.mockResolvedValue(runDetail({ ...PRICE_RUN, status: 'handedOver' }));
    show(<RequestOrigin request={cleaning} />);
    expect(await screen.findByText('Agente Pulizie · Pulizie tra i soggiorni')).toBeVisible();
    fireEvent.click(screen.getByTestId('request-take-over'));
    await waitFor(() => expect(api.runs.takeOver).toHaveBeenCalledWith(PRICE_RUN.id));
  });

  it('the job of an agent that wrote the request itself is the one the request names', async () => {
    show(<RequestOrigin request={{ ...cleaning, createdByCleaningRoutine: false, agentRunId: PRICE_RUN.id }} />);
    expect(await screen.findByText('Agente Pulizie · Pulizie tra i soggiorni')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Apri incarico' })).toHaveAttribute('href', `${AGENTS_PATH}/runs/${PRICE_RUN.id}`);
    expect(api.runs.get).toHaveBeenCalledWith(PRICE_RUN.id);
    expect(api.runs.list).not.toHaveBeenCalled();
  });

  it('a request nobody automated shows no origin, and who only reads cannot take over', async () => {
    const plain = show(<RequestOrigin request={{ ...cleaning, createdByCleaningRoutine: false }} />);
    await waitFor(() => expect(api.flows.list).toHaveBeenCalled());
    expect(screen.queryByTestId('request-origin')).toBeNull();
    expect(api.runs.list).not.toHaveBeenCalled();
    plain.unmount();
    show(<RequestOrigin request={cleaning} />, {}, ONLY_READS);
    await screen.findByTestId('request-origin');
    expect(screen.queryByTestId('request-take-over')).toBeNull();
  });
});

describe('in «Da approvare», in the messages and in the search', () => {
  it('a step of a flow is a yes or a no, with the name of its flow', async () => {
    const [onApprove, onReject] = [vi.fn(), vi.fn()];
    show(<AgentApproval item={approval} failure={null} busy={false} approving={false} onApprove={onApprove} onReject={onReject} />);
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
    expect(screen.getByTestId('approval-item')).toHaveTextContent(detail);
    expect(await screen.findByText(new RegExp(CLEANING_FLOW.name))).toBeVisible();
    expect(screen.getByRole('link', { name: 'Vedi' })).toHaveAttribute('href', `${AGENTS_PATH}/runs/${PRICE_RUN.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Approva' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rifiuta' }));
    expect(onApprove).toHaveBeenCalledWith(approval);
    expect(onReject).toHaveBeenCalledWith(approval);
    expect(screen.queryByRole('button', { name: /Modifica/ })).toBeNull();
  });

  it('a step of a flow is told in the language of who reads, with the words of its job and not the ones the queue keeps in Italian', async () => {
    await i18n.changeLanguage('en');
    const inEnglish = { ...PRICE_RUN.question, title: 'Marco asks 70 € for Sunday. Your limit is 60 €', detail: 'Without an answer I ask the next person.\nThe guest arrives at 4 pm.' };
    api.overview.mockResolvedValue({ ...OVERVIEW, questions: [{ ...PRICE_RUN, question: inEnglish }] });
    show(<AgentApproval item={approval} failure={null} busy={false} approving={false} onApprove={vi.fn()} onReject={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: inEnglish.title })).toBeVisible();
    const entry = screen.getByTestId('approval-item');
    expect(entry).toHaveTextContent('Without an answer I ask the next person.');
    expect(entry).toHaveTextContent('The guest arrives at 4 pm.');
    expect(entry).not.toHaveTextContent(title);
    expect(entry).not.toHaveTextContent(detail);
    expect(api.overview).toHaveBeenCalledTimes(1);
    expect(api.runs.get).not.toHaveBeenCalled();
  });

  it('a step whose job is not among the questions keeps the words of the queue', async () => {
    api.overview.mockResolvedValue({ ...OVERVIEW, questions: [NOBODY_RUN] });
    show(<AgentApproval item={approval} failure={null} busy={false} approving={false} onApprove={vi.fn()} onReject={vi.fn()} />);
    await waitFor(() => expect(api.overview).toHaveBeenCalled());
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
    expect(screen.getByTestId('approval-item')).toHaveTextContent(detail);
  });

  it.each<[string, () => void, readonly string[]]>([
    ['the server would refuse', () => api.overview.mockResolvedValue({ ...OVERVIEW, questions: [notFor(PRICE_RUN)] }), EVERYTHING],
    ['only reads the agents', () => undefined, ONLY_READS],
  ])('a step of a flow has no yes and no no for who %s: it says who can, and leads to the job', async (_, arrange, permissions) => {
    arrange();
    show(<AgentApproval item={approval} failure={null} busy={false} approving={false} onApprove={vi.fn()} onReject={vi.fn()} />, {}, permissions);
    expect(await screen.findByTestId('approval-item-for-others')).toHaveTextContent(SOMEBODY_ELSE);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('link', { name: 'Vedi' })).toHaveAttribute('href', `${AGENTS_PATH}/runs/${PRICE_RUN.id}`);
  });

  it('what a connected assistant asks has no job: its yes stays with who decides in the queue', async () => {
    const request = { ...approval, itemId: 'request-1', source: 'assistant' as const, contentText: 'Chiedi a un fornitore\nFornitore: Marco (TEST)' };
    show(<AgentApproval item={request} failure={null} busy={false} approving={false} onApprove={vi.fn()} onReject={vi.fn()} />, {}, ONLY_READS);
    await waitFor(() => expect(api.overview).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Approva' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Rifiuta' })).toBeVisible();
    expect(screen.queryByTestId('approval-item-for-others')).toBeNull();
  });

  it('a request whose terms changed after the yes is approved again, not tried again', () => {
    show(<AgentApproval item={approval} failure="outside.changed" busy={false} approving={false} onApprove={vi.fn()} onReject={vi.fn()} />);
    expect(screen.getByTestId('approval-item-failure')).toHaveTextContent('Le condizioni sono cambiate: controlla e approva di nuovo.');
    expect(screen.getByRole('button', { name: 'Approva' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Riprova' })).toBeNull();
  });

  it('any other yes that did not work is tried again', () => {
    show(<AgentApproval item={approval} failure="tool.unavailable" busy={false} approving={false} onApprove={vi.fn()} onReject={vi.fn()} />);
    expect(screen.getByTestId('approval-item-failure')).toHaveTextContent('Il servizio non risponde. Riprova tra poco.');
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeVisible();
  });

  it('the request of a connected assistant is told apart from the step of a flow', () => {
    const request = { ...approval, itemId: 'request-1', source: 'assistant' as const, contentText: 'Chiedi a un fornitore\nFornitore: Marco (TEST)' };
    show(<AgentApproval item={request} failure="tool.out_of_scope" busy={false} approving={false} onApprove={vi.fn()} onReject={vi.fn()} />);
    expect(screen.getByTestId('approval-item-flow')).toHaveTextContent(/^Richiesta di un assistente · Scade/);
    expect(screen.getByTestId('approval-item-failure')).toHaveTextContent('Non puoi farlo su questa casa.');
    expect(screen.getByTestId('approval-item')).not.toHaveTextContent(/flusso/);
  });

  it('a person can answer from here on instead of the agent, while the job is open', async () => {
    api.runs.takeOver.mockResolvedValue(runDetail(PRICE_RUN));
    const { unmount } = show(<AgentReply agent={{ name: 'Ospiti', runId: PRICE_RUN.id }} canReply />);
    fireEvent.click(await screen.findByRole('button', { name: 'Rispondi tu da qui' }));
    await waitFor(() => expect(api.runs.takeOver).toHaveBeenCalledWith(PRICE_RUN.id));
    unmount();
    show(<AgentReply agent={{ name: 'Ospiti', runId: 'run-arrival-1' }} canReply />);
    await waitFor(() => expect(api.runs.get).toHaveBeenLastCalledWith('run-arrival-1'));
    expect(screen.queryByTestId('agent-reply-yourself')).toBeNull();
  });
});

describe('the flows in the search', () => {
  const contextWith = (flags: Partial<FeatureFlags>, permissions = EVERYTHING): CommandContext => ({
    t: i18n.t, locale: 'it', activeArea: 'short-rent', areas: [getArea('short-rent')], hasPermission: workspacePredicateOf([contextOf('short-rent', 'property_owner', [...permissions])]),
    flags: { ...DEFAULT_FEATURE_FLAGS, routines: true, agentEngine: true, ...flags }, getDefaultRoute: () => '/app/short-rent', queryClient: new QueryClient(), supportEmail: null,
    actions: { changeLocale: vi.fn(), signOut: vi.fn(), writeToSupport: vi.fn() },
  });
  const search = (query: string, context: CommandContext) => flowsSource.search(query, { context, signal: new AbortController().signal });

  it('are found by their name or by what they do', async () => {
    expect((await search('biancheria venerdi', contextWith({}))).map(({ label }) => label)).toEqual(['Biancheria della settimana']);
    expect(await search('niente di simile', contextWith({}))).toEqual([]);
  });

  it('are not looked for with the engine off, or by who may not see them', async () => {
    expect(await search('biancheria', contextWith({ agentEngine: false }))).toEqual([]);
    expect(await search('biancheria', contextWith({}, ['property.read']))).toEqual([]);
    expect(api.flows.list).not.toHaveBeenCalled();
  });
});
