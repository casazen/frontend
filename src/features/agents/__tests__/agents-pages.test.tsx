import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AxiosError } from 'axios';
import { agentsApi } from '@/api/agents.api';
import type { ContextBootstrapDto } from '@/api/contexts';
import { bookingsApi } from '@/api/bookings.api';
import { routinesApi } from '@/api/routines.api';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { useWorkspace } from '@/hooks/use-workspace';
import i18n from '@/i18n/config';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import {
  AGENTS_NOW, ARRIVAL_FLOW, ARRIVAL_ROUTINE, CLEANING_FLOW, FLOWS, LINEN_FLOW, ME, NIGHT_FLOW, NO_CREDIT, NOBODY_RUN, OVERVIEW, PRICE_RUN, PRICES_FLOW, RECEIPTS_FLOW, ROUTINES, RUNS, SETTINGS,
  flowDetail, runDetail,
} from '@/test/agents-fixtures';
import { expectNoAxeViolations } from '@/test/axe';
import { freezeClock } from '@/test/clock';
import { SHORT_RENT_ROLE_PERMISSIONS, workspacePredicateOf, type ShortRentRoleKey } from '@/test/host-roles';
import { contextOf } from '@/test/org-contexts';
import type { BookingListItem } from '@/types';
import type { AgentFlowSummary, AgentFlowTrigger, AgentRunSummary } from '@/types/agents.types';
import { AgentFlowPage } from '../agent-flow-page';
import { AgentRunPage } from '../agent-run-page';
import { AgentsPage } from '../agents-page';
import { AGENT_FLOW_ROUTE, AGENT_RUN_ROUTE, AGENTS_PATH } from '../agents-paths';

const phone = vi.hoisted(() => ({ value: false }));

vi.mock('@/hooks/use-media-query', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/hooks/use-media-query')>()), useMediaQuery: () => phone.value }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: vi.fn() }));
vi.mock('@/hooks/use-commercial-profile', () => ({ useCommercialProfile: () => undefined }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: { id: 'auth0|demo-e2e' }, org: { id: 'org-1' } }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [{ id: 'property-1', name: 'Casa Trastevere (TEST)' }], isPending: false, isError: false }) }));
vi.mock('@/features/automation/use-automation-offers', () => ({ useAutomationOffers: () => ({}) }));
vi.mock('@/features/automation/automation-host', () => ({ AutomationHost: () => null }));
vi.mock('@/api/message-hub.api', () => ({ messageHubApi: { listTemplates: vi.fn().mockResolvedValue([]) } }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: { search: vi.fn() } }));
vi.mock('@/api/routines.api', () => ({
  routinesApi: { getAll: vi.fn(), getActionCatalog: vi.fn(), getExecutions: vi.fn(), simulate: vi.fn(), setActive: vi.fn(), setTestMode: vi.fn(), update: vi.fn(), create: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/api/agents.api', () => ({
  agentsApi: {
    overview: vi.fn(),
    flows: { list: vi.fn(), get: vi.fn(), update: vi.fn(), remove: vi.fn(), activate: vi.fn(), pause: vi.fn(), restore: vi.fn(), duplicate: vi.fn(), test: vi.fn(), run: vi.fn() },
    runs: { list: vi.fn(), get: vi.fn(), answer: vi.fn(), takeOver: vi.fn(), cancel: vi.fn(), resume: vi.fn() },
    settings: { get: vi.fn(), save: vi.fn() },
    improvements: { list: vi.fn() },
    webhookTargets: { create: vi.fn(), confirm: vi.fn(), newSecret: vi.fn(), remove: vi.fn() },
  },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const api = vi.mocked(agentsApi, { deep: true });
const routines = vi.mocked(routinesApi);
const BOOKING = { id: 'booking-1', bookingCode: 'TEST-00042', propertyName: 'Casa Trastevere (TEST)', guestName: 'Ospite di prova', checkInDate: '2026-12-29', checkOutDate: '2027-01-02' } as unknown as BookingListItem;

function signIn(role: ShortRentRoleKey, { admin = role === 'property_owner', permissions = SHORT_RENT_ROLE_PERMISSIONS[role] as readonly string[] } = {}) {
  const contexts: ContextBootstrapDto[] = [contextOf('short-rent', role, [...permissions]), ...(admin ? [contextOf('account', 'admin', [ORG_BILLING_ADMIN_PERMISSION])] : [])];
  vi.mocked(useWorkspace).mockReturnValue({ contexts, hasPermission: workspacePredicateOf(contexts) } as ReturnType<typeof useWorkspace>);
}

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{pathname + search}</output>;
}

function open(path: string, flags: Partial<FeatureFlags> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const element: ReactElement = (
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, routines: true, agentEngine: true, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={AGENTS_PATH} element={<AgentsPage />} />
            <Route path={AGENT_FLOW_ROUTE} element={<AgentFlowPage />} />
            <Route path={AGENT_RUN_ROUTE} element={<AgentRunPage />} />
          </Routes>
          <Address />
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>
  );
  return render(element);
}

const SOMEBODY_ELSE = 'Non hai il permesso per questa funzione in questa casa. Chiedi a un amministratore.';
const notFor = (run: typeof PRICE_RUN): typeof PRICE_RUN => ({ ...run, question: { ...run.question, canAnswer: false } });
const problem = (status: number, code = 'x') => new AxiosError('', undefined, undefined, undefined, { status, data: { code, message: '' }, statusText: '', headers: {}, config: {} as never });
const flowPath = (flow: AgentFlowSummary) => `${AGENTS_PATH}/flows/${flow.id}`;
const runPath = (run: AgentRunSummary) => `${AGENTS_PATH}/runs/${run.id}`;
const welcomeRead = () => localStorage.setItem(`casazen:agents:welcome:org-1:${ME.id}`, '1');
const CONFIRMATION = /^(Annullare|Tornare|Ripristinare|Eliminare)/;
/** The buttons are drawn in the header and, on the phone, at the end of the page: a test uses the first one. */
const button = (testId: string) => screen.getAllByTestId(testId)[0];

beforeEach(async () => {
  freezeClock(AGENTS_NOW);
  await i18n.changeLanguage('it');
  phone.value = false;
  localStorage.clear();
  welcomeRead();
  signIn('property_owner');
  api.overview.mockResolvedValue(OVERVIEW);
  api.flows.list.mockResolvedValue(FLOWS);
  api.flows.get.mockImplementation(async (id) => {
    const flow = FLOWS.find((candidate) => candidate.id === id);
    if (!flow) throw problem(404);
    return flowDetail(flow);
  });
  api.runs.list.mockImplementation(async (filters) => RUNS.filter((run) => !filters?.flowId || run.flowId === filters.flowId));
  api.runs.get.mockImplementation(async (id) => {
    const run = RUNS.find((candidate) => candidate.id === id);
    if (!run) throw problem(404);
    return runDetail(run);
  });
  api.settings.get.mockResolvedValue(SETTINGS);
  api.runs.answer.mockResolvedValue(runDetail(PRICE_RUN, { status: 'running', question: null }));
  routines.getAll.mockResolvedValue(ROUTINES);
  routines.getActionCatalog.mockResolvedValue([]);
  routines.getExecutions.mockResolvedValue([]);
  vi.mocked(bookingsApi.search).mockResolvedValue({ items: [BOOKING], totalCount: 1, page: 1, pageSize: 25 } as never);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('the list', () => {
  it('shows the questions, the tabs that exist and one row for each flow, with no accessibility violation', async () => {
    const { container } = open(AGENTS_PATH, { agentMemory: true, automationSuggestions: true, agentBuilder: true });
    expect(await screen.findByTestId(`agent-question-${PRICE_RUN.id}`)).toHaveTextContent('Casa Trastevere (TEST) · 27 dicembre · rispondi entro le 18:00');
    const table = await screen.findByTestId('agent-flows');
    expect(within(table).getAllByRole('row')).toHaveLength(FLOWS.length + 1);
    expect(within(table).getByRole('row', { name: /Pulizie tra i soggiorni/ })).toHaveTextContent('Creato da teRoutine AI2 agentiAlla partenza dell\'ospite18 su 20 riuscitiAttivo');
    expect(within(table).getByRole('row', { name: /Biancheria/ })).toHaveTextContent('Creato da Anna (TEST)');
    expect(within(screen.getByTestId('agent-tabs')).getAllByRole('link').map((link) => link.textContent)).toEqual(['Flussi', 'Incarichi', 'Memoria2, 2 da vedere', 'Suggerimenti1, 1 da vedere', 'Regole']);
    expect(screen.getByTestId('agent-new')).toHaveAccessibleName('Affida un lavoro');
    await expectNoAxeViolations(container);
  });

  it('has no tab and no button of the functions that are off', async () => {
    open(AGENTS_PATH, { agentMemory: false, automationSuggestions: false, agentBuilder: false });
    await screen.findByTestId('agent-flows');
    expect(within(screen.getByTestId('agent-tabs')).getAllByRole('link').map((link) => link.textContent)).toEqual(['Flussi', 'Incarichi', 'Regole']);
    expect(screen.queryByTestId('agent-new')).toBeNull();
  });

  it.each<[string, string, string]>([
    ['the list', AGENTS_PATH, 'agent-flows'],
    ['a flow', flowPath(CLEANING_FLOW), 'agent-flow-page'],
  ])('asks what a routine can do only where the routines are on: %s', async (_, path, shown) => {
    const off = open(path, { routines: false });
    await screen.findByTestId(shown);
    expect(routines.getActionCatalog).not.toHaveBeenCalled();
    off.unmount();

    open(path);
    await screen.findByTestId(shown);
    await waitFor(() => expect(routines.getActionCatalog).toHaveBeenCalledTimes(1));
  });

  it('answers from the list with the amount that was asked, and takes the focus to the tabs', async () => {
    api.overview.mockResolvedValueOnce(OVERVIEW).mockResolvedValue({ ...OVERVIEW, questions: OVERVIEW.questions.filter(({ id }) => id !== PRICE_RUN.id) });
    open(AGENTS_PATH);
    const card = await screen.findByTestId(`agent-question-${PRICE_RUN.id}`);
    fireEvent.click(within(card).getByRole('button', { name: 'Accetta 70 €' }));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith(PRICE_RUN.id, { waitId: 'wait-price', option: 'approve', value: 70 }));
    await waitFor(() => expect(screen.queryByTestId(`agent-question-${PRICE_RUN.id}`)).toBeNull());
    await waitFor(() => expect(screen.getByTestId('agent-tabs')).toHaveFocus());
  });

  it('shows what is asked next to the time to answer', async () => {
    open(AGENTS_PATH);
    const card = await screen.findByTestId(`agent-question-${PRICE_RUN.id}`);
    expect(card).toHaveTextContent('rispondi entro le 18:00');
    expect(card).toHaveTextContent('Senza risposta contatto la persona successiva.');
    expect(within(card).getByRole('button', { name: 'Accetta 70 €' })).toBeVisible();
  });

  it.each([
    ['words for a guest', 'guests.reply', 'Certo, potete arrivare alle 14. A presto!'],
    ['a long list of things', 'istat.send_direct', `Case: ${'Casa Trastevere (TEST), '.repeat(8)}. Arrivi 12, partenze 11, presenze 40.`],
  ])('never takes a yes from the list for %s: it shows them and opens the job', async (_, code, detail) => {
    const run = { ...PRICE_RUN, question: { ...PRICE_RUN.question, code, detail, title: 'Lo mando?', options: [{ key: 'approve', label: 'Accetta', primary: true }, { key: 'reject', label: 'Rifiuta' }], input: null } };
    api.overview.mockResolvedValue({ ...OVERVIEW, questions: [run] });
    api.runs.get.mockResolvedValue(runDetail(run));
    open(AGENTS_PATH);
    const card = await screen.findByTestId(`agent-question-${run.id}`);
    expect(card).toHaveTextContent(detail);
    expect(within(card).queryByRole('button')).toBeNull();
    fireEvent.click(within(card).getByRole('link', { name: 'Apri' }));
    const question = await screen.findByTestId(`agent-question-${run.id}`);
    expect(question).toHaveTextContent(detail);
    fireEvent.click(within(question).getByRole('button', { name: 'Accetta' }));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith(run.id, { waitId: 'wait-price', option: 'approve' }));
  });

  it('refuses without sending an amount', async () => {
    open(AGENTS_PATH);
    const card = within(await screen.findByTestId(`agent-question-${PRICE_RUN.id}`));
    fireEvent.click(card.getByRole('button', { name: 'Rifiuta' }));
    fireEvent.click(card.getByTestId('agent-reject-send'));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith(PRICE_RUN.id, { waitId: 'wait-price', option: 'reject' }));
  });

  it('opens who was asked when a person is needed', async () => {
    open(AGENTS_PATH);
    fireEvent.click(await screen.findByTestId(`agent-question-open-${NOBODY_RUN.id}`));
    const panel = await screen.findByRole('dialog', { name: 'Casa Navigli (TEST): serve una persona' });
    expect(await within(panel).findByText('Ha rifiutato')).toBeInTheDocument();
    expect(panel).toHaveTextContent('Marco');
    expect(panel).toHaveTextContent('2 solleciti');
    fireEvent.click(within(panel).getByRole('button', { name: 'Riprova domani mattina' }));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith(NOBODY_RUN.id, { waitId: 'wait-nobody', option: 'retry' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('filters by state and by word, and clears the filters', async () => {
    open(AGENTS_PATH);
    await screen.findByTestId('agent-flows');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cerca un flusso' }), { target: { value: 'nessuno così' } });
    expect(await screen.findByText('Nessun flusso con questi filtri.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Azzera i filtri' }));
    expect(await screen.findByTestId(`agent-flow-${PRICES_FLOW.id}`)).toBeInTheDocument();
  });

  it('opens the work CasaZen does without the AI in a panel and turns it off', async () => {
    api.flows.pause.mockResolvedValue(flowDetail(RECEIPTS_FLOW, { status: 'paused' }));
    open(AGENTS_PATH);
    fireEvent.click(await screen.findByTestId(`agent-flow-${RECEIPTS_FLOW.id}`));
    const panel = await screen.findByTestId('agent-builtin-panel');
    expect(panel).toHaveTextContent('Senza AI');
    expect(panel).toHaveTextContent('Non lo usa');
    fireEvent.click(within(panel).getByRole('button', { name: 'Spegni' }));
    await waitFor(() => expect(api.flows.pause).toHaveBeenCalledWith(RECEIPTS_FLOW.id));
  });

  it('starts from the templates when there is no flow, and says when the list cannot be read', async () => {
    api.flows.list.mockResolvedValueOnce([]);
    const { unmount } = open(AGENTS_PATH);
    expect(await screen.findByText('Non hai ancora flussi')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Modelli' }).length).toBeGreaterThan(0);
    unmount();
    api.flows.list.mockRejectedValue(problem(500));
    open(AGENTS_PATH);
    expect(await screen.findByText('Non riesco a caricare i flussi.')).toBeInTheDocument();
  });

  it('gives who can only read no way to answer or to write', async () => {
    signIn('accountant', { permissions: ['property.read', 'agents.read'] });
    open(AGENTS_PATH);
    const card = await screen.findByTestId(`agent-question-${PRICE_RUN.id}`);
    expect(within(card).queryByRole('button')).toBeNull();
    expect(card).toHaveTextContent(SOMEBODY_ELSE);
    await screen.findByTestId('agent-flows');
    expect(screen.queryByTestId('agent-models')).toBeNull();
  });

  it('offers no answer the server would refuse, says who can give it, and still leads to the job', async () => {
    api.overview.mockResolvedValue({ ...OVERVIEW, questions: [notFor(PRICE_RUN), { ...NOBODY_RUN, question: { ...NOBODY_RUN.question, canAnswer: true } }] });
    open(AGENTS_PATH);
    const refused = await screen.findByTestId(`agent-question-${PRICE_RUN.id}`);
    expect(within(refused).queryByRole('button')).toBeNull();
    expect(within(refused).getByRole('link', { name: PRICE_RUN.question.title })).toHaveAttribute('href', runPath(PRICE_RUN));
    expect(refused).toHaveTextContent(SOMEBODY_ELSE);

    const allowed = screen.getByTestId(`agent-question-${NOBODY_RUN.id}`);
    expect(within(allowed).getByTestId(`agent-question-open-${NOBODY_RUN.id}`)).toBeVisible();
    expect(allowed).not.toHaveTextContent(SOMEBODY_ELSE);
  });

  it('tells once that the routines are here now', async () => {
    localStorage.clear();
    const { unmount } = open(AGENTS_PATH);
    const panel = await screen.findByRole('dialog', { name: 'Le tue 2 routine ora sono in Agenti AI' });
    expect(panel).toHaveTextContent('Lavorano come prima. Non devi fare nulla.');
    fireEvent.click(within(panel).getByRole('button', { name: 'Ho capito' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    unmount();
    open(AGENTS_PATH);
    await screen.findByTestId('agent-flows');
    expect(screen.queryByTestId('agent-welcome')).toBeNull();
  });

  it('says that the credit is over, how many jobs wait, and leads to the usage', async () => {
    api.settings.get.mockResolvedValue({ ...SETTINGS, credit: NO_CREDIT });
    open(AGENTS_PATH);
    fireEvent.click(within(await screen.findByTestId('agent-credit-notice')).getByRole('button'));
    const panel = await screen.findByRole('dialog', { name: 'Gli agenti sono in pausa' });
    expect(panel).toHaveTextContent('Il credito AI di dicembre è finito.');
    await waitFor(() => expect(panel).toHaveTextContent('2 incarichi riprendono da dove erano.'));
    expect(within(panel).getByRole('link', { name: 'Aggiungi credito' })).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'Vedi i consumi' }));
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('?tab=rules'));
  });
});

describe('the jobs', () => {
  it('lists them with their state, only those of the chosen flow', async () => {
    open(`${AGENTS_PATH}?tab=runs&flow=${ARRIVAL_FLOW.id}`);
    const list = await screen.findByTestId('agent-runs');
    await waitFor(() => expect(within(list).getAllByRole('row')).toHaveLength(4));
    expect(api.runs.list).toHaveBeenCalledWith({ flowId: ARRIVAL_FLOW.id });
    expect(screen.queryByTestId('agent-questions')).toBeNull();
  });

  it('counts each job in one state only, and tells by when to answer', async () => {
    open(`${AGENTS_PATH}?tab=runs`);
    expect(await screen.findByRole('row', { name: /Casa Trastevere \(TEST\) · 27 dicembre/ })).toHaveTextContent('Rispondi entro le 18:00');
    const shown = ['Aspettano te', 'In corso', 'Conclusi'].map((name) => {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
      return screen.queryAllByRole('rowheader').length;
    });
    expect(shown).toEqual([3, 0, 3]);
    expect(RUNS).toHaveLength(6);
  });

  it('tells a job somebody else took from the ones that wait for who is looking', async () => {
    api.runs.list.mockResolvedValue(RUNS.map((run) => (run.status === 'handedOver' ? { ...run, assignee: { name: 'Anna (TEST)', isMe: false } } : run)));
    open(`${AGENTS_PATH}?tab=runs`);
    const status = await screen.findByText('Consegnato a una persona');
    expect(screen.queryByText('Consegnato a te')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Aspettano te/ }));
    expect(status).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Conclusi/ }));
    expect(screen.getByText('Consegnato a una persona')).toBeVisible();
  });

  it('offers no answer the server would refuse in the page of the job either', async () => {
    api.runs.get.mockResolvedValue(runDetail(notFor(PRICE_RUN)));
    open(runPath(PRICE_RUN));
    const card = await screen.findByTestId(`agent-question-${PRICE_RUN.id}`);
    expect(card).toHaveTextContent(PRICE_RUN.question.title);
    expect(card).toHaveTextContent(SOMEBODY_ELSE);
    expect(within(card).queryByRole('button')).toBeNull();
    expect(screen.queryByTestId('agent-other-amount')).toBeNull();
  });

  it('answers with another amount, only when it is one', async () => {
    const { container } = open(runPath(PRICE_RUN));
    expect(await screen.findByTestId('agent-run-story')).toHaveTextContent('Anna ha rifiutato');
    expect(screen.getByTestId(`agent-question-${PRICE_RUN.id}`)).toHaveTextContent('Rispondi entro le 18:00. Senza risposta contatto la persona successiva.');
    await expectNoAxeViolations(container);
    fireEvent.click(screen.getByTestId('agent-other-amount'));
    const amount = screen.getByLabelText('Importo in euro');
    expect(amount).toHaveFocus();
    fireEvent.change(amount, { target: { value: 'tanto' } });
    fireEvent.click(screen.getByRole('button', { name: 'Accetta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Scrivi un importo');
    expect(api.runs.answer).not.toHaveBeenCalled();
    fireEvent.change(amount, { target: { value: '65,50' } });
    fireEvent.click(screen.getByRole('button', { name: /Accetta 65,50/ }));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith(PRICE_RUN.id, { waitId: 'wait-price', option: 'approve', value: 65.5 }));
  });

  it('asks for another amount in the money of the question, and never for zero', async () => {
    const run = { ...PRICE_RUN, question: { ...PRICE_RUN.question, title: 'Marco chiede 70 CHF', input: { kind: 'amount' as const, value: 70, currency: 'CHF' } } };
    api.runs.get.mockResolvedValue(runDetail(run));
    open(runPath(run));
    fireEvent.click(await screen.findByTestId('agent-other-amount'));
    const amount = screen.getByLabelText('Importo in franchi svizzeri');
    fireEvent.change(amount, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Accetta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Scrivi un importo');
    expect(api.runs.answer).not.toHaveBeenCalled();
    fireEvent.change(amount, { target: { value: '65' } });
    fireEvent.click(screen.getByRole('button', { name: /Accetta 65\sCHF/ }));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith(run.id, { waitId: 'wait-price', option: 'approve', value: 65 }));
  });

  it('is taken over at once and cancelled only after a confirmation', async () => {
    api.runs.takeOver.mockResolvedValue(runDetail(PRICE_RUN));
    api.runs.cancel.mockResolvedValue(runDetail(PRICE_RUN, { status: 'cancelled', question: null }));
    open(runPath(PRICE_RUN));
    await screen.findByTestId('agent-run-page');
    fireEvent.click(button('agent-run-take-over'));
    await waitFor(() => expect(api.runs.takeOver).toHaveBeenCalledWith(PRICE_RUN.id));
    await waitFor(() => expect(button('agent-run-cancel')).toBeEnabled());
    fireEvent.click(button('agent-run-cancel'));
    expect(api.runs.cancel).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole('dialog', { name: CONFIRMATION })).getByRole('button', { name: 'Annulla incarico' }));
    await waitFor(() => expect(api.runs.cancel).toHaveBeenCalledWith(PRICE_RUN.id));
  });

  it('a job in the hands of a person can go back to CasaZen', async () => {
    const taken = RUNS.find(({ status }) => status === 'handedOver')!;
    api.runs.resume.mockResolvedValue(runDetail(taken, { status: 'running' }));
    open(runPath(taken));
    expect(await screen.findByTestId('agent-run-handed-over')).toHaveTextContent('Te ne occupi tu');
    fireEvent.click(button('agent-run-resume'));
    await waitFor(() => expect(api.runs.resume).toHaveBeenCalledWith(taken.id));
  });

  it('who may not give it back is told who can, and has no button that would be refused', async () => {
    const taken = RUNS.find(({ status }) => status === 'handedOver')!;
    api.runs.get.mockResolvedValue(runDetail(taken, { canResume: false, assignee: null }));
    api.flows.get.mockResolvedValue(flowDetail(NIGHT_FLOW, { canEdit: false }));
    open(runPath(taken));
    expect(await screen.findByTestId('agent-run-handed-over')).toHaveTextContent('Se ne occupa una persona');
    await waitFor(() => expect(screen.getByTestId('agent-run-handed-over')).toHaveTextContent('Può farlo riprendere chi ha creato il flusso o un amministratore.'));
    const page = screen.getByTestId('agent-run-page');
    expect(page).toHaveTextContent('Consegnato a una persona');
    expect(page).not.toHaveTextContent(/Consegnato a te|Te ne occupi tu/);
    expect(screen.queryByTestId('agent-run-resume')).toBeNull();
    expect(screen.queryByTestId('agent-run-cancel')).toBeNull();
  });

  it.each([
    ['Te ne occupi tu', 'Consegnato a te', { name: 'Demo User', isMe: true }],
    ['Se ne occupa Anna (TEST)', 'Consegnato a una persona', { name: 'Anna (TEST)', isMe: false }],
    ['Se ne occupa una persona', 'Consegnato a una persona', { name: null, isMe: false }],
  ])('says who has it: %s', async (title, status, assignee) => {
    const taken = RUNS.find((run) => run.status === 'handedOver')!;
    api.flows.get.mockResolvedValue(flowDetail(CLEANING_FLOW, { canEdit: false }));
    api.runs.get.mockResolvedValue(runDetail(taken, { canResume: false, assignee }));
    open(runPath(taken));
    expect(await screen.findByTestId('agent-run-handed-over')).toHaveTextContent(title);
    expect(screen.getByTestId('agent-run-page')).toHaveTextContent(status);
  });

  it('offers to stop a job only when the server would do it', async () => {
    api.runs.get.mockResolvedValue(runDetail(PRICE_RUN, { canCancel: false }));
    open(runPath(PRICE_RUN));
    await screen.findByTestId('agent-run-page');
    expect(screen.queryByTestId('agent-run-cancel')).toBeNull();
    expect(screen.queryByTestId('agent-run-take-over')).toBeNull();
  });

  it('shows only safe links as proof', async () => {
    api.runs.get.mockResolvedValue(runDetail(PRICE_RUN, {
      steps: [{ number: 1, kind: 'check', actor: 'Qualità', title: 'Foto ricevute', detail: null, outcome: 'ok', at: '2026-12-26T08:00:00Z', proof: [{ kind: 'photo', url: 'https://files.example.com/a.jpg' }, { kind: 'photo', url: 'javascript:alert(1)' }] }],
    }));
    open(runPath(PRICE_RUN));
    const story = await screen.findByTestId('agent-run-story');
    expect(within(story).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['https://files.example.com/a.jpg']);
  });

  it('says when the job is gone', async () => {
    open(`${AGENTS_PATH}/runs/missing`);
    expect(await screen.findByText("Questo incarico non c'è più.")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Torna agli incarichi' })).toHaveAttribute('href', `${AGENTS_PATH}?tab=runs`);
  });
});

describe('a flow', () => {
  it('that is only a routine is paused, tried and edited with the tools of the routines', async () => {
    routines.setActive.mockResolvedValue({ ...ARRIVAL_ROUTINE, active: false });
    routines.simulate.mockResolvedValue({ routineId: ARRIVAL_ROUTINE.id, routineName: ARRIVAL_ROUTINE.name, conditionsMatched: true, wouldExecute: true, actions: [{ index: 0, type: 'MessageToGuest', wouldBlock: false }], testMode: false, active: true } as never);
    const { container } = open(flowPath(ARRIVAL_FLOW));
    expect(await screen.findByTestId('agent-routine')).toHaveTextContent('Vale per ogni prenotazione');
    expect(await screen.findByTestId('agent-latest')).toHaveTextContent('Casa Trastevere (TEST)');
    await expectNoAxeViolations(container);
    fireEvent.click(button('agent-toggle'));
    await waitFor(() => expect(routines.setActive).toHaveBeenCalledWith(ARRIVAL_ROUTINE.id, false));
    expect(api.flows.pause).not.toHaveBeenCalled();

    await waitFor(() => expect(button('agent-try')).toBeEnabled());
    fireEvent.click(button('agent-try'));
    const panel = await screen.findByRole('dialog', { name: "Prova «Istruzioni per l'arrivo»" });
    await within(panel).findByRole('option', { name: /TEST-00042/ });
    expect(within(panel).getByTestId('agent-test-run')).toBeDisabled();
    fireEvent.change(within(panel).getByLabelText('Prenotazione'), { target: { value: BOOKING.id } });
    fireEvent.click(within(panel).getByTestId('agent-test-run'));
    expect(await within(panel).findByText('Manderebbe il messaggio')).toBeInTheDocument();
    expect(routines.simulate).toHaveBeenCalledWith(ARRIVAL_ROUTINE.id, { bookingId: BOOKING.id });
  });

  it('with agents shows goal, steps, limits and versions, and restores one after a confirmation', async () => {
    api.flows.restore.mockResolvedValue(flowDetail(CLEANING_FLOW));
    const { container } = open(flowPath(CLEANING_FLOW));
    const page = await screen.findByTestId('agent-flow-page');
    expect(page).toHaveTextContent("Ogni casa pulita e controllata un'ora prima dell'arrivo");
    expect(screen.getByTestId('agent-autonomy')).toHaveTextContent(/Prezzo sopra 60\s€Chiede a te/);
    expect(screen.queryByTestId('agent-edit-words')).toBeNull();
    await expectNoAxeViolations(container);
    fireEvent.click(screen.getByRole('button', { name: 'Ripristina la versione 3' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: CONFIRMATION })).getByRole('button', { name: 'Ripristina' }));
    await waitFor(() => expect(api.flows.restore).toHaveBeenCalledWith(CLEANING_FLOW.id, 3));
  });

  it('says how much AI a case takes, only when it uses any', async () => {
    api.flows.get.mockResolvedValue(flowDetail(CLEANING_FLOW, { stats: { ...CLEANING_FLOW.stats, tokensPerCase: 7000, tokensThisMonth: 84000 } }));
    const { unmount } = open(flowPath(CLEANING_FLOW));
    const card = await screen.findByTestId('agent-stats');
    expect(card).toHaveTextContent(/Token AI per caso, in media7\.000/);
    expect(card).toHaveTextContent(/Token AI questo mese84\.000/);
    unmount();
    api.flows.get.mockResolvedValue(flowDetail(CLEANING_FLOW, { usesAi: false, stats: { ...CLEANING_FLOW.stats, tokensPerCase: null, tokensThisMonth: 0 } }));
    open(flowPath(CLEANING_FLOW));
    expect(await screen.findByTestId('agent-stats')).not.toHaveTextContent('Token AI');
  });

  it('keeps every other action in one list, and goes back to the routine alone', async () => {
    api.flows.restore.mockResolvedValue(flowDetail(CLEANING_FLOW));
    open(flowPath(CLEANING_FLOW));
    await screen.findByTestId('agent-flow-page');
    fireEvent.click(button('agent-more'));
    const panel = await screen.findByRole('dialog', { name: CLEANING_FLOW.name });
    expect(within(panel).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Prova sui casi recenti', 'Cambia autonomia', 'Tutte le esecuzioni', 'Crea una copia', 'Torna alla sola routine', 'Elimina']);
    fireEvent.click(within(panel).getByTestId('agent-action-routine'));
    fireEvent.click(within(await screen.findByRole('dialog', { name: CONFIRMATION })).getByRole('button', { name: 'Torna alla sola routine' }));
    await waitFor(() => expect(api.flows.restore).toHaveBeenCalledWith(CLEANING_FLOW.id, 1));
  });

  it('is turned on by choosing its freedom first: the choice is saved, then it starts', async () => {
    const order: string[] = [];
    api.flows.update.mockImplementation(async () => { order.push('update'); return flowDetail(PRICES_FLOW); });
    api.flows.activate.mockImplementation(async () => { order.push('activate'); return flowDetail(PRICES_FLOW, { status: 'active' }); });
    open(flowPath(PRICES_FLOW));
    await screen.findByTestId('agent-flow-page');
    fireEvent.click(button('agent-more'));
    fireEvent.click(await screen.findByTestId('agent-action-mode'));
    const panel = await screen.findByRole('dialog', { name: 'Quanto può fare da solo?' });
    expect(within(panel).getByRole('radio', { name: /Chiede sempre a te/ })).toBeChecked();
    fireEvent.click(within(panel).getByRole('button', { name: 'Attiva' }));
    await waitFor(() => expect(order).toEqual(['update', 'activate']));
    expect(api.flows.update).toHaveBeenCalledWith(PRICES_FLOW.id, { autonomy: 'ask' });
  });

  it('does not start when its freedom could not be saved', async () => {
    api.flows.update.mockRejectedValue(problem(409, 'flow_version_conflict'));
    open(flowPath(PRICES_FLOW));
    await screen.findByTestId('agent-flow-page');
    fireEvent.click(button('agent-more'));
    fireEvent.click(await screen.findByTestId('agent-action-mode'));
    fireEvent.click(within(await screen.findByTestId('agent-autonomy-panel')).getByRole('button', { name: 'Attiva' }));
    await waitFor(() => expect(api.flows.update).toHaveBeenCalled());
    await waitFor(() => expect(within(screen.getByTestId('agent-autonomy-panel')).getByRole('button', { name: 'Attiva' })).toBeEnabled());
    expect(api.flows.activate).not.toHaveBeenCalled();
  });

  it('starts now on a booking and opens its job', async () => {
    api.flows.run.mockResolvedValue(PRICE_RUN);
    open(flowPath(CLEANING_FLOW));
    await screen.findByTestId('agent-flow-page');
    fireEvent.click(button('agent-run-now'));
    const panel = await screen.findByRole('dialog', { name: 'Avvia «Pulizie tra i soggiorni»' });
    await within(panel).findByRole('option', { name: /TEST-00042/ });
    fireEvent.change(within(panel).getByLabelText('Prenotazione'), { target: { value: BOOKING.id } });
    fireEvent.click(within(panel).getByTestId('agent-run-start'));
    await waitFor(() => expect(api.flows.run).toHaveBeenCalledWith(CLEANING_FLOW.id, 'booking', BOOKING.id));
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent(runPath(PRICE_RUN)));
  });

  const startingWith = (triggers: AgentFlowTrigger[]) => {
    const flow = flowDetail(CLEANING_FLOW);
    return { ...flow, definition: { ...flow.definition, triggers } };
  };

  it('starts now on a home when that is what it works on', async () => {
    api.flows.get.mockResolvedValue(startingWith([{ kind: 'webhook', fields: ['propertyId'] }]));
    api.flows.run.mockResolvedValue(PRICE_RUN);
    open(flowPath(CLEANING_FLOW));
    await screen.findByTestId('agent-flow-page');
    fireEvent.click(button('agent-run-now'));
    const panel = await screen.findByRole('dialog', { name: 'Avvia «Pulizie tra i soggiorni»' });
    expect(within(panel).queryByLabelText('Prenotazione')).toBeNull();
    await within(panel).findByRole('option', { name: 'Casa Trastevere (TEST)' });
    expect(within(panel).getByTestId('agent-run-start')).toBeDisabled();
    fireEvent.change(within(panel).getByLabelText('Casa'), { target: { value: 'property-1' } });
    fireEvent.click(within(panel).getByTestId('agent-run-start'));
    await waitFor(() => expect(api.flows.run).toHaveBeenCalledWith(CLEANING_FLOW.id, 'property', 'property-1'));
  });

  it.each<[string, AgentFlowTrigger[]]>([
    ['the job of a supplier', [{ kind: 'event', event: 'supplierQuoteReceived' }]],
    ['the whole organization', [{ kind: 'schedule', days: [3], time: '09:00' }]],
    ['what another program sends', [{ kind: 'webhook', fields: ['amount'] }]],
  ])('cannot be started by hand on %s', async (_, triggers) => {
    api.flows.get.mockResolvedValue(startingWith(triggers));
    open(flowPath(CLEANING_FLOW));
    await screen.findByTestId('agent-flow-page');
    expect(screen.queryByTestId('agent-run-now')).toBeNull();
    expect(screen.queryByText('Quando lo chiedi tu')).toBeNull();
  });

  it('of another person can be read and copied, never changed', async () => {
    api.flows.duplicate.mockResolvedValue(flowDetail({ ...LINEN_FLOW, id: PRICES_FLOW.id, canEdit: true }));
    open(flowPath(LINEN_FLOW));
    expect(await screen.findByTestId('agent-flow-page')).toHaveTextContent('Creato da Anna (TEST)');
    expect(screen.getByText('lavanderia.example.com')).toBeInTheDocument();
    // It starts by itself on its day: nobody can ask for it, so the page does not say so.
    expect(screen.queryByText('Quando lo chiedi tu')).toBeNull();
    for (const testId of ['agent-toggle', 'agent-more', 'agent-run-now', 'agent-edit']) expect(screen.queryByTestId(testId)).toBeNull();
    fireEvent.click(button('agent-copy'));
    await waitFor(() => expect(api.flows.duplicate).toHaveBeenCalledWith(LINEN_FLOW.id));
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent(flowPath(PRICES_FLOW)));
  });

  it('is deleted after a confirmation, then the list comes back', async () => {
    api.flows.remove.mockResolvedValue(undefined);
    open(flowPath(CLEANING_FLOW));
    await screen.findByTestId('agent-flow-page');
    fireEvent.click(button('agent-more'));
    fireEvent.click(await screen.findByTestId('agent-action-delete'));
    const confirm = await screen.findByRole('dialog', { name: CONFIRMATION });
    expect(confirm).toHaveTextContent('1 incarico in corso si ferma.');
    fireEvent.click(within(confirm).getByRole('button', { name: 'Elimina' }));
    await waitFor(() => expect(api.flows.remove).toHaveBeenCalledWith(CLEANING_FLOW.id));
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent(AGENTS_PATH));
  });

  it('that lost something it needs says so', async () => {
    api.flows.get.mockResolvedValue(flowDetail(CLEANING_FLOW, { status: 'needsAttention' }));
    open(flowPath(CLEANING_FLOW));
    expect(await screen.findByTestId('agent-attention')).toHaveTextContent('Questo flusso ha bisogno di un controllo.');
    expect(button('agent-run-now')).toBeDisabled();
    expect(button('agent-toggle')).toHaveTextContent('Attiva');
    fireEvent.click(button('agent-toggle'));
    expect(await screen.findByRole('dialog', { name: 'Quanto può fare da solo?' })).toBeVisible();
    expect(api.flows.pause).not.toHaveBeenCalled();
  });

  it('that is gone leads back to the list', async () => {
    open(`${AGENTS_PATH}/flows/missing`);
    expect(await screen.findByText("Questo flusso non c'è più.")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Torna ad Agenti AI' })).toHaveAttribute('href', AGENTS_PATH);
  });
});

describe('the rules', () => {
  const TARGET = { id: 'target-2', host: 'nuovo.example.com', confirmedAt: null, includesGuests: false, guestsConfirmedAt: null };

  it('are saved by who administers the organization', async () => {
    api.settings.save.mockResolvedValue({ ...SETTINGS, defaultMaxAmount: 80 });
    open(`${AGENTS_PATH}?tab=rules`, { agentWebhooks: true });
    const amount = await screen.findByLabelText(/^Spesa massima senza chiedere/);
    fireEvent.change(amount, { target: { value: '80' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(api.settings.save).toHaveBeenCalledWith({ defaultAutonomy: 'withinLimits', defaultMaxAmount: 80, memoryEnabled: true, improvementsEnabled: true, suggestionsEnabled: true }));
    expect(screen.getByText('lavanderia.example.com')).toBeInTheDocument();
  });

  it('show only what is on, and are read only for everybody else', async () => {
    signIn('staff');
    open(`${AGENTS_PATH}?tab=rules`);
    expect(await screen.findByText('Queste regole le cambiano il titolare e gli amministratori.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salva' })).toBeNull();
    expect(screen.getByLabelText(/^Spesa massima senza chiedere/)).toBeDisabled();
    expect(screen.queryByText('Memoria e suggerimenti')).toBeNull();
    expect(screen.queryByText('Indirizzi per i webhook')).toBeNull();
  });

  it('take a new address only when it is a secure public one, and confirm it apart', async () => {
    api.settings.get.mockResolvedValue({ ...SETTINGS, webhookTargets: [TARGET] });
    api.webhookTargets.create.mockResolvedValue({ ...TARGET, id: 'target-3', host: 'altro.example.com' });
    api.webhookTargets.confirm.mockResolvedValue({ ...TARGET, confirmedAt: AGENTS_NOW });
    open(`${AGENTS_PATH}?tab=rules`, { agentWebhooks: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Conferma nuovo.example.com' }));
    expect(await screen.findByRole('checkbox', { name: 'Manda anche i dati degli ospiti' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Conferma indirizzo' }));
    await waitFor(() => expect(api.webhookTargets.confirm).toHaveBeenCalledWith('target-2', false));
    await waitFor(() => expect(screen.queryByTestId('agent-webhook-target')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi un indirizzo' }));
    const host = screen.getByLabelText('Indirizzo del sito');
    fireEvent.change(host, { target: { value: 'http://altro.example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fireEvent.change(host, { target: { value: 'https://altro.example.com/ordini' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    await waitFor(() => expect(api.webhookTargets.create).toHaveBeenCalledWith('https://altro.example.com/ordini'));
  });

  it('let the data of the guests out only with a yes of their own, and say it before and after', async () => {
    const confirmed = { ...TARGET, confirmedAt: '2026-12-04T10:00:00Z' };
    api.settings.get.mockResolvedValue({ ...SETTINGS, webhookTargets: [confirmed] });
    api.webhookTargets.confirm.mockResolvedValue({ ...confirmed, includesGuests: true, guestsConfirmedAt: AGENTS_NOW });
    open(`${AGENTS_PATH}?tab=rules`, { agentWebhooks: true });
    const list = await screen.findByTestId('agent-webhook-targets');
    expect(list).toHaveTextContent('I dati degli ospiti non escono da CasaZen finché un amministratore non dice sì anche per loro.');
    fireEvent.click(within(list).getByRole('button', { name: 'Vedi nuovo.example.com' }));
    const panel = await screen.findByTestId('agent-webhook-target');
    expect(panel).toHaveTextContent('Nessun dato');
    expect(within(panel).queryByRole('button', { name: 'Salva' })).toBeNull();
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'Manda anche i dati degli ospiti' }));
    expect(panel).toHaveTextContent('Conferma solo se chi li riceve è autorizzato a trattarli.');
    await expectNoAxeViolations(panel);
    api.settings.get.mockResolvedValue({ ...SETTINGS, webhookTargets: [{ ...confirmed, includesGuests: true, guestsConfirmedAt: AGENTS_NOW }] });
    fireEvent.click(within(panel).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(api.webhookTargets.confirm).toHaveBeenCalledWith('target-2', true));
    await waitFor(() => expect(list).toHaveTextContent('Confermato il 4 dicembre · Con i dati degli ospiti'));
    fireEvent.click(within(list).getByRole('button', { name: 'Vedi nuovo.example.com' }));
    expect(await screen.findByTestId('agent-webhook-target')).toHaveTextContent("Per non mandare più i dati degli ospiti, rimuovi l'indirizzo e aggiungilo di nuovo.");
    expect(screen.queryByRole('checkbox', { name: 'Manda anche i dati degli ospiti' })).toBeNull();
  });

  it('show the secret of who receives once, after a warning', async () => {
    api.settings.get.mockResolvedValue({ ...SETTINGS, webhookTargets: [TARGET] });
    api.webhookTargets.newSecret.mockResolvedValue({ secret: 'TEST-segreto' });
    open(`${AGENTS_PATH}?tab=rules`, { agentWebhooks: true });
    const see = async () => fireEvent.click(await screen.findByRole('button', { name: 'Conferma nuovo.example.com' }));
    await see();
    fireEvent.click(await screen.findByTestId('agent-webhook-new-secret'));
    expect(api.webhookTargets.newSecret).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Creare un nuovo segreto?' })).getByRole('button', { name: 'Nuovo segreto' }));
    expect(await screen.findByTestId('agent-webhook-secret')).toHaveValue('TEST-segreto');
    expect(api.webhookTargets.newSecret).toHaveBeenCalledWith('target-2');
    fireEvent.keyDown(screen.getByTestId('agent-webhook-target'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('agent-webhook-target')).toBeNull());
    await see();
    await screen.findByTestId('agent-webhook-target');
    expect(screen.queryByTestId('agent-webhook-secret')).toBeNull();
  });
});

describe('on the phone', () => {
  it('shows cards instead of the table and the actions at the end of the page', async () => {
    phone.value = true;
    const { unmount } = open(AGENTS_PATH);
    expect(within(await screen.findByTestId('agent-flows')).getAllByRole('listitem').length).toBe(FLOWS.length);
    expect(screen.queryByRole('table')).toBeNull();
    unmount();
    open(flowPath(CLEANING_FLOW));
    await screen.findByTestId('agent-flow-page');
    expect(screen.getAllByRole('button', { name: 'Pausa' }).length).toBeGreaterThan(0);
  });

  it('starts now from the other actions', async () => {
    phone.value = true;
    open(flowPath(CLEANING_FLOW));
    await screen.findByTestId('agent-flow-page');
    expect(screen.queryByTestId('agent-run-now')).toBeNull();
    fireEvent.click(button('agent-more'));
    fireEvent.click(await screen.findByTestId('agent-action-run'));
    expect(await screen.findByRole('dialog', { name: 'Avvia «Pulizie tra i soggiorni»' })).toBeVisible();
  });

  it('keeps «Avvia ora» off among the other actions while the flow cannot start', async () => {
    phone.value = true;
    api.flows.get.mockResolvedValue(flowDetail(CLEANING_FLOW, { status: 'needsAttention' }));
    open(flowPath(CLEANING_FLOW));
    await screen.findByTestId('agent-flow-page');
    expect(screen.queryByTestId('agent-run-now')).toBeNull();
    fireEvent.click(button('agent-more'));
    const start = await screen.findByTestId('agent-action-run');
    expect(start).toHaveTextContent('Avvia ora');
    expect(start).toBeDisabled();
  });
});
