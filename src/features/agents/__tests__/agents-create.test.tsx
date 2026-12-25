import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AxiosError } from 'axios';
import { toast } from 'sonner';
import { agentsApi } from '@/api/agents.api';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import i18n from '@/i18n/config';
import { useUiStore } from '@/store/ui-store';
import { CLEANING_FLOW, FLOWS, SETTINGS, flowDetail } from '@/test/agents-fixtures';
import {
  ACTIVATED, ALREADY_DONE, ASKED_BY_COLLEAGUE, ASKS_WHO, CANNOT, CLEANING_WORDS, CONFLICTS, IMPROVEMENT, LESS_AI, INLINE, KEPT, MATCHES, MEMORY, NEW_VERSION, PASSED, POPUP,
  PROPOSES_CLEANING, REQUEST_ID, STOPPED, SUGGESTIONS, TOASTER, TRIED, UPDATED, WAITS_CREDIT, WENT_BACK,
} from '@/test/agents-create-fixtures';
import { expectNoAxeViolations } from '@/test/axe';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { SHORT_RENT_ROLE_PERMISSIONS, workspacePredicateOf } from '@/test/host-roles';
import { contextOf } from '@/test/org-contexts';
import type { AgentNotice, AgentRequestQuestionKind, AgentRequestState } from '@/types/agents.types';
import { AgentsHost } from '../agents-host';
import type { AgentBuilderRequest } from '../agents-screens';
import { AGENTS_PATH } from '../agents-paths';
import { useAgentsStore } from '../agents-store';
import { conversationKey, useBuilderStore } from '../builder/builder-store';
import BuilderPanel from '../builder/builder-panel';
import { useAskedChange } from '../builder/use-asked-change';
import { FlowImprovementBar } from '../components/flow-bars';
import { IncomingWebhookPanel, OutgoingWebhookPanel } from '../components/webhook-panels';
import MemoryTab from '../memory/memory-tab';
import { AgentNewsList } from '../nudges/agent-news-list';
import AgentsOverlay from '../nudges/agents-overlay';
import { useAgentNews } from '../nudges/use-agent-news';
import SuggestionsTab from '../suggestions/suggestions-tab';

const { workspace } = vi.hoisted(() => ({ workspace: { value: undefined as unknown } }));

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => workspace.value }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: { id: 'me' }, org: { id: 'org-1' } }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [{ id: 'property-1', name: 'Casa Trastevere (TEST)' }], isPending: false, isError: false }) }));
vi.mock('@/queries/trustedSuppliers', () => ({ useTrustedSuppliers: () => ({ data: [{ supplierOrgId: 'supplier-anna', supplierName: 'Anna (TEST)' }], isPending: false, isError: false }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/api/agents.api', () => ({
  agentsApi: {
    overview: vi.fn(),
    flows: { list: vi.fn(), get: vi.fn(), restore: vi.fn(), webhook: vi.fn(), newWebhookKey: vi.fn(), removeWebhookKey: vi.fn() },
    settings: { get: vi.fn() },
    requests: { get: vi.fn(), create: vi.fn(), answer: vi.fn(), confirm: vi.fn(), sendFile: vi.fn() },
    memory: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), confirm: vi.fn(), reject: vi.fn() },
    suggestions: { list: vi.fn(), accept: vi.fn(), snooze: vi.fn(), dismiss: vi.fn() },
    notices: { list: vi.fn(), seen: vi.fn() },
    improvements: { list: vi.fn(), accept: vi.fn(), dismiss: vi.fn() },
    webhookTargets: { create: vi.fn(), confirm: vi.fn() },
  },
}));

const api = vi.mocked(agentsApi, { deep: true });
const contexts = [contextOf('short-rent', 'property_owner', [...SHORT_RENT_ROLE_PERMISSIONS.property_owner])];
const FLAGS: Partial<FeatureFlags> = { routines: true, agentEngine: true, agentBuilder: true, agentMemory: true, automationSuggestions: true, agentFlowUpdates: true, agentImprovement: true, agentWebhooks: true };

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{pathname + search}</output>;
}

function show(element: ReactElement, flags: Partial<FeatureFlags> = {}, path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['me'], { id: 'me', org: { id: 'org-1' } });
  return render(
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...FLAGS, ...flags }, isLoading: false }}>
        <WorkspaceContext.Provider value={workspace.value as WorkspaceContextValue}>
          <MemoryRouter initialEntries={[path]}>{element}<Address /></MemoryRouter>
        </WorkspaceContext.Provider>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

const close = vi.fn();
const build = (request: AgentBuilderRequest = { intent: 'new' }) => show(<BuilderPanel request={request} onClose={close} />);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const next = () => fireEvent.click(screen.getByTestId('agent-builder-continue'));
const refusal = (status: number, data: Record<string, unknown>) => new AxiosError('', undefined, undefined, undefined, { status, data, statusText: '', headers: {}, config: {} as never });
const failure = () => refusal(503, { code: 'x', message: '' });
const lost = () => new AxiosError('Network Error', AxiosError.ERR_NETWORK);

async function begin(state: AgentRequestState, words = CLEANING_WORDS) {
  api.requests.create.mockResolvedValue(state);
  build();
  press('Scrivi con parole tue');
  fireEvent.change(screen.getByLabelText('Che lavoro vuoi affidare?'), { target: { value: words } });
  next();
  await waitFor(() => expect(api.requests.create).toHaveBeenCalled());
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
  localStorage.clear();
  sessionStorage.clear();
  useBuilderStore.setState({ conversations: {} });
  useAgentsStore.setState({ panel: null, announced: null });
  useUiStore.setState({ openWizards: 0, alertOpen: false });
  workspace.value = { contexts, hasPermission: workspacePredicateOf(contexts) };
  api.flows.list.mockResolvedValue(FLOWS);
  api.flows.get.mockResolvedValue(flowDetail(CLEANING_FLOW));
  api.settings.get.mockResolvedValue(SETTINGS);
  api.memory.list.mockResolvedValue(MEMORY);
  api.suggestions.list.mockResolvedValue(SUGGESTIONS);
  api.notices.list.mockResolvedValue([]);
  api.improvements.list.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('«Affida un lavoro»', () => {
  it('goes from the words to the flow at work: request, steps, trial, activation', async () => {
    await begin(ASKS_WHO);
    expect(api.requests.create).toHaveBeenCalledWith({ text: CLEANING_WORDS });
    expect(await screen.findByRole('radiogroup', { name: 'Chi contatto per prima?' })).toBeVisible();
    expect(screen.getByTestId('agent-builder-continue')).toBeDisabled();
    await expectNoAxeViolations(screen.getByTestId('agent-builder'));

    api.requests.answer.mockResolvedValue(PROPOSES_CLEANING);
    fireEvent.click(screen.getByRole('radio', { name: 'Anna, poi Marco' }));
    next();
    expect(await screen.findByText('Avviso di ritardo')).toBeVisible();
    expect(api.requests.answer).toHaveBeenCalledWith(REQUEST_ID, 'anna', 'question-who');
    expect(screen.getByRole('heading', { name: 'Pulizie tra i soggiorni' })).toBeVisible();

    api.requests.confirm.mockResolvedValue(TRIED);
    press('Prova');
    expect(await screen.findByRole('heading', { name: 'Che cosa avrebbe fatto' })).toBeVisible();
    expect(api.requests.confirm).toHaveBeenLastCalledWith(REQUEST_ID, { choice: 'create' });
    press('Vedi i 10 casi');
    expect(screen.getAllByText('Nessuno libero la mattina di Capodanno').length).toBeGreaterThan(1);

    next();
    expect(await screen.findByRole('radiogroup', { name: 'Quanto può fare da solo?' })).toBeVisible();
    api.requests.confirm.mockResolvedValue(ACTIVATED);
    fireEvent.click(screen.getByRole('radio', { name: /Chiede sempre a te/ }));
    fireEvent.click(screen.getByTestId('agent-builder-activate'));
    expect(await screen.findByText('«Pulizie tra i soggiorni» è attivo')).toBeVisible();
    expect(api.requests.confirm).toHaveBeenLastCalledWith(REQUEST_ID, { choice: 'create', autonomy: 'ask' });
    expect(screen.getByRole('link', { name: 'Vedi il flusso' })).toHaveAttribute('href', expect.stringContaining(CLEANING_FLOW.id));
  });

  it('opens again where it was left, also after the page is reloaded, and «Annulla» drops it', async () => {
    await begin(ASKS_WHO);
    await screen.findByRole('radiogroup');
    cleanup();

    build();
    expect(screen.getByText('Riprendi da dove eri.')).toBeVisible();
    expect(screen.getByRole('radiogroup')).toBeVisible();
    cleanup();

    useBuilderStore.setState({ conversations: {} });
    api.requests.get.mockResolvedValue(PROPOSES_CLEANING);
    build();
    expect(await screen.findByText('Avviso di ritardo')).toBeVisible();
    expect(api.requests.get).toHaveBeenCalledWith(REQUEST_ID);
    cleanup();

    useBuilderStore.getState().patch('org-1:me:new', { state: ASKS_WHO });
    api.requests.confirm.mockResolvedValue({ ...ASKS_WHO, status: 'done', question: null });
    build();
    press('Annulla');
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(api.requests.confirm).toHaveBeenLastCalledWith(REQUEST_ID, { choice: 'cancel' });
    cleanup();
    build();
    expect(screen.getByText('Scrivi con parole tue')).toBeVisible();
    expect(Object.keys(sessionStorage)).toEqual([]);
  });

  it('keeps only the id of the request in the browser, never the words', async () => {
    await begin(ASKS_WHO, 'Parole riservate');
    await screen.findByRole('radiogroup');
    expect(JSON.stringify({ ...sessionStorage, ...localStorage })).not.toContain('Parole riservate');
    expect(Object.values({ ...sessionStorage })).toEqual([`create:${REQUEST_ID}`]);
  });

  it('says it when CasaZen does not answer, and keeps the words', async () => {
    api.requests.create.mockRejectedValue(failure());
    build();
    press('Scrivi con parole tue');
    fireEvent.change(screen.getByLabelText('Che lavoro vuoi affidare?'), { target: { value: CLEANING_WORDS } });
    next();
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByLabelText('Che lavoro vuoi affidare?')).toHaveValue(CLEANING_WORDS);
  });

  it.each<[AgentRequestQuestionKind, string, string, string]>([
    ['text', 'La tua risposta', 'Il giovedì', 'Il giovedì'],
    ['person', 'Nome della persona', 'Marco', 'Marco'],
    ['amount', 'Importo in euro', '70,50', '70.5'],
    ['date', 'Data', '2027-01-15', '2027-01-15'],
    ['property', 'Casa', 'property-1', 'property-1'],
  ])('asks for a %s with its own field', async (kind, label, typed, sent) => {
    await begin({ ...ASKS_WHO, question: { id: 'question-field', text: 'Mi serve una cosa', kind, options: [], allowText: false } });
    const field = await screen.findByLabelText(label);
    expect(screen.getByTestId('agent-builder-continue')).toBeDisabled();
    fireEvent.change(field, { target: { value: typed } });
    api.requests.answer.mockResolvedValue(PROPOSES_CLEANING);
    next();
    await waitFor(() => expect(api.requests.answer).toHaveBeenCalledWith(REQUEST_ID, sent, 'question-field'));
  });

  it('takes a file', async () => {
    await begin({ ...ASKS_WHO, question: { id: 'question-file', text: 'Mandami il listino', kind: 'file', options: [], allowText: false } });
    await screen.findByText('Trascina qui il file');
    const file = new File(['TEST'], 'listino-test.pdf', { type: 'application/pdf' });
    api.requests.sendFile.mockResolvedValue(PROPOSES_CLEANING);
    fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [file] } });
    await waitFor(() => expect(api.requests.sendFile).toHaveBeenCalledWith(REQUEST_ID, file, 'question-file'));
  });

  it('shows before and after when a flow already does it, and changes it only after the trial', async () => {
    await begin(MATCHES, 'La domenica chiama prima Marco');
    expect(await screen.findByRole('heading', { name: 'Lo fa già «Pulizie tra i soggiorni»' })).toBeVisible();
    expect(screen.getByText('La domenica contatta prima Marco')).toBeVisible();
    api.requests.confirm.mockResolvedValue(TRIED);
    press('Cambia il flusso');
    await screen.findByText('Vedi i 10 casi');
    expect(api.requests.confirm).toHaveBeenLastCalledWith(REQUEST_ID, { choice: 'modify' });
    api.requests.confirm.mockResolvedValue(ACTIVATED);
    next();
    await waitFor(() => expect(api.requests.confirm).toHaveBeenCalledTimes(2));
    expect(api.requests.confirm).toHaveBeenLastCalledWith(REQUEST_ID, { choice: 'modify' });
  });

  it('offers to start the flow when there is nothing to change', async () => {
    await begin(ALREADY_DONE, 'Fai pulire le case dopo ogni partenza');
    expect(await screen.findByRole('button', { name: 'Avvia ora' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Cambia il flusso' })).toBeNull();
  });

  it('says what it cannot do and goes on with the other way', async () => {
    await begin(CANNOT, 'Apri la porta');
    expect(await screen.findByText('Non posso aprire la serratura')).toBeVisible();
    api.requests.answer.mockResolvedValue(PROPOSES_CLEANING);
    press('Manda il codice a mano');
    await waitFor(() => expect(api.requests.answer).toHaveBeenCalledWith(REQUEST_ID, 'Manda il codice a mano', undefined));
  });

  it('asks who answers when two flows would act on the same case', async () => {
    await begin(CONFLICTS, 'Rispondi agli ospiti la sera');
    expect(await screen.findByRole('heading', { name: 'Chi risponde la sera?' })).toBeVisible();
    api.requests.answer.mockResolvedValue(PROPOSES_CLEANING);
    fireEvent.click(screen.getByRole('radio', { name: /Una notte in più/ }));
    press('Conferma');
    await waitFor(() => expect(api.requests.answer).toHaveBeenCalledWith(REQUEST_ID, 'old', 'question-evening'));
  });
});

describe('an answer that got lost on the way', () => {
  const YES_NO = [{ key: 'yes', label: 'Sì' }, { key: 'no', label: 'No' }];
  const asks = (id: string, text: string, said: AgentRequestState['messages'] = []): AgentRequestState => ({
    ...ASKS_WHO, messages: [...ASKS_WHO.messages, ...said], question: { id, text, kind: 'choice', allowText: false, options: YES_NO },
  });
  const FIRST = asks('question-booking', 'Creo la prenotazione da 300 €?');
  const SECOND = asks('question-message', "Mando il messaggio all'ospite?", [{ from: 'casazen', text: 'Creo la prenotazione da 300 €?' }, { from: 'you', text: 'Sì' }]);
  const sayYes = () => {
    fireEvent.click(screen.getByRole('radio', { name: 'Sì' }));
    next();
  };

  it('is looked up before another yes can be given, and the next question starts with nothing chosen', async () => {
    await begin(FIRST);
    await screen.findByRole('radiogroup', { name: 'Creo la prenotazione da 300 €?' });
    let tell!: (state: AgentRequestState) => void;
    api.requests.get.mockReturnValue(new Promise((resolve) => { tell = resolve; }));
    api.requests.answer.mockRejectedValue(lost());
    sayYes();
    await waitFor(() => expect(api.requests.get).toHaveBeenCalledWith(REQUEST_ID));
    expect(screen.getByRole('radio', { name: 'Sì' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Annulla' })).toBeDisabled();
    next();
    expect(api.requests.answer).toHaveBeenCalledTimes(1);
    await act(async () => tell(SECOND));
    expect(await screen.findByRole('radiogroup', { name: "Mando il messaggio all'ospite?" })).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Sì' })).not.toBeChecked();
    expect(screen.getByTestId('agent-builder-continue')).toBeDisabled();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(api.requests.answer).toHaveBeenCalledTimes(1);
  });

  it('can be sent again when the server never had it', async () => {
    await begin(FIRST);
    await screen.findByRole('radiogroup');
    api.requests.get.mockResolvedValue(FIRST);
    api.requests.answer.mockRejectedValueOnce(lost()).mockResolvedValue(PROPOSES_CLEANING);
    sayYes();
    expect(await screen.findByRole('alert')).toBeVisible();
    await waitFor(() => expect(screen.getByTestId('agent-builder-continue')).toBeEnabled());
    next();
    expect(await screen.findByText('Avviso di ritardo')).toBeVisible();
    expect(api.requests.answer.mock.calls).toEqual([[REQUEST_ID, 'yes', 'question-booking'], [REQUEST_ID, 'yes', 'question-booking']]);
  });

  it('shows the question of now, and says that it changed, when the answer was for another one', async () => {
    await begin(FIRST);
    await screen.findByRole('radiogroup');
    api.requests.answer.mockRejectedValue(refusal(409, { code: 'agent_request_question_changed' }));
    api.requests.get.mockResolvedValue(SECOND);
    sayYes();
    expect(await screen.findByRole('radiogroup', { name: "Mando il messaggio all'ospite?" })).toBeVisible();
    expect(screen.getByTestId('agent-builder-changed')).toHaveTextContent('La domanda è cambiata. Rispondi a questa.');
    expect(screen.queryByRole('alert')).toBeNull();
    await expectNoAxeViolations(screen.getByTestId('agent-builder'));
    api.requests.answer.mockResolvedValue(PROPOSES_CLEANING);
    sayYes();
    expect(await screen.findByText('Avviso di ritardo')).toBeVisible();
    expect(api.requests.answer).toHaveBeenLastCalledWith(REQUEST_ID, 'yes', 'question-message');
    expect(screen.queryByTestId('agent-builder-changed')).toBeNull();
  });

  it('shows that the flow is on when only the answer of «Attiva» was lost', async () => {
    await begin(TRIED);
    await screen.findByText('Vedi i 10 casi');
    next();
    api.requests.confirm.mockRejectedValue(lost());
    api.requests.get.mockResolvedValue(ACTIVATED);
    fireEvent.click(await screen.findByTestId('agent-builder-activate'));
    expect(await screen.findByText('«Pulizie tra i soggiorni» è attivo')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks the server first when even the look up failed: a second «Prova» never turns the flow on', async () => {
    await begin(PROPOSES_CLEANING);
    await screen.findByText('Avviso di ritardo');
    api.requests.confirm.mockRejectedValue(lost());
    api.requests.get.mockRejectedValueOnce(lost()).mockResolvedValue(TRIED);
    press('Prova');
    expect(await screen.findByRole('alert')).toBeVisible();
    await waitFor(() => expect(screen.getByTestId('agent-builder-try')).toBeEnabled());
    press('Prova');
    expect(await screen.findByText('Vedi i 10 casi')).toBeVisible();
    expect(api.requests.confirm).toHaveBeenCalledTimes(1);
  });
});

describe('«Annulla»', () => {
  it('waits while an answer is on its way', async () => {
    await begin(ASKS_WHO);
    await screen.findByRole('radiogroup');
    api.requests.answer.mockReturnValue(new Promise(() => undefined));
    fireEvent.click(screen.getByRole('radio', { name: 'Anna, poi Marco' }));
    next();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Annulla' })).toBeDisabled());
    expect(api.requests.confirm).not.toHaveBeenCalled();
  });

  it('waits while the first words are on their way', async () => {
    api.requests.create.mockReturnValue(new Promise(() => undefined));
    build();
    press('Scrivi con parole tue');
    fireEvent.change(screen.getByLabelText('Che lavoro vuoi affidare?'), { target: { value: CLEANING_WORDS } });
    next();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Annulla' })).toBeDisabled());
  });

  it('says that it did not work, and the panel stays', async () => {
    await begin(ASKS_WHO);
    await screen.findByRole('radiogroup');
    api.requests.confirm.mockRejectedValue(refusal(409, { code: 'agent_request_busy', detail: 'Sto ancora lavorando alla tua richiesta. Aspetta qualche secondo.' }));
    api.requests.get.mockResolvedValue(ASKS_WHO);
    press('Annulla');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('La richiesta non è annullata.');
    expect(alert).toHaveTextContent('Sto ancora lavorando alla tua richiesta. Aspetta qualche secondo.');
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByRole('radiogroup')).toBeVisible();
  });

  it('shows what was already done instead of closing on it', async () => {
    await begin(ASKS_WHO);
    await screen.findByRole('radiogroup');
    api.requests.confirm.mockResolvedValue(ACTIVATED);
    press('Annulla');
    expect(await screen.findByText('«Pulizie tra i soggiorni» è attivo')).toBeVisible();
    expect(close).not.toHaveBeenCalled();
  });
});

describe('a change to a flow CasaZen found', () => {
  it('does not ask for its freedom again after the page is reloaded', async () => {
    await begin(MATCHES, 'La domenica chiama prima Marco');
    api.requests.confirm.mockResolvedValue(TRIED);
    fireEvent.click(await screen.findByTestId('agent-builder-modify'));
    await screen.findByText('Vedi i 10 casi');
    cleanup();
    useBuilderStore.setState({ conversations: {} });

    api.requests.get.mockResolvedValue({ ...TRIED, match: null });
    build();
    await screen.findByText('Vedi i 10 casi');
    api.requests.confirm.mockResolvedValue(ACTIVATED);
    press('Attiva');
    expect(await screen.findByText('«Pulizie tra i soggiorni» è attivo')).toBeVisible();
    expect(api.requests.confirm).toHaveBeenLastCalledWith(REQUEST_ID, { choice: 'modify' });
  });
});

describe('a flow with no past case to try on', () => {
  it('starts from «Chiede sempre a te» and says why', async () => {
    await begin({ ...TRIED, test: { cases: [], summary: { ok: 0, ask: 0, fail: 0 } } });
    expect(await screen.findByText('Non ci sono ancora casi su cui provare.')).toBeVisible();
    next();
    expect(await screen.findByRole('radio', { name: /Chiede sempre a te/ })).toBeChecked();
    expect(screen.getByText('Non ho ancora casi veri su cui provarlo, quindi parti da «Chiede sempre a te». Puoi cambiare quando vuoi.')).toBeVisible();
    api.requests.confirm.mockResolvedValue(ACTIVATED);
    fireEvent.click(screen.getByTestId('agent-builder-activate'));
    await waitFor(() => expect(api.requests.confirm).toHaveBeenLastCalledWith(REQUEST_ID, { choice: 'create', autonomy: 'ask' }));
  });

  it('keeps the freedom of the general rules when the trial had cases', async () => {
    await begin(TRIED);
    await screen.findByText('Vedi i 10 casi');
    next();
    await waitFor(() => expect(screen.getByRole('radio', { name: /Da solo entro i limiti/ })).toBeChecked());
    expect(screen.queryByText(/Non ho ancora casi veri/)).toBeNull();
  });
});

describe('the memory', () => {
  it('learns only what the person confirms, and sends to Impostazioni what has its place there', async () => {
    show(<MemoryTab adding={false} onAddingChange={vi.fn()} />);
    const time = await screen.findByTestId('agent-memory-memory-time');
    expect(within(time).getByRole('link', { name: 'Cambia in Impostazioni' })).toHaveAttribute('href', '/app/settings/properties/property-2/cleaning');
    expect(within(time).queryByRole('button', { name: 'Ricorda' })).toBeNull();
    expect(time).toHaveTextContent('In Impostazioni: due ore');
    fireEvent.click(within(screen.getByTestId('agent-memory-memory-marco')).getByRole('button', { name: 'Ricorda' }));
    await waitFor(() => expect(api.memory.confirm).toHaveBeenCalledWith('memory-marco'));
    await expectNoAxeViolations(screen.getByTestId('agent-memory'));
  });

  it('asks which one holds when two things say the opposite', async () => {
    api.memory.list.mockResolvedValue([{ ...MEMORY[1], conflictsWith: ['memory-anna'] }, MEMORY[5]]);
    show(<MemoryTab adding={false} onAddingChange={vi.fn()} />);
    const row = await screen.findByTestId('agent-memory-memory-marco');
    expect(row).toHaveTextContent('In contrasto con «Anna accetta la domenica solo dopo le 11»');
    fireEvent.click(within(row).getByRole('button', { name: 'Tieni quello di prima' }));
    await waitFor(() => expect(api.memory.reject).toHaveBeenCalledWith('memory-marco'));
  });

  it('says where each thing comes from, and deletes after a confirmation', async () => {
    show(<MemoryTab adding={false} onAddingChange={vi.fn()} />);
    expect(await screen.findByTestId('agent-memory-memory-sofa')).toHaveTextContent('Casa Trastevere (TEST) · detto da te il 10 dicembre');
    expect(screen.getByTestId('agent-memory-memory-linen')).toHaveTextContent('detto da Anna (TEST)');
    expect(within(screen.getByTestId('agent-memory-memory-cot')).getByRole('button', { name: 'Usa in un flusso' })).toBeVisible();
    const buttonsOf = (id: string) => within(screen.getByTestId(`agent-memory-${id}`)).getAllByRole('button').map(({ textContent }) => textContent);
    expect(buttonsOf('memory-sofa')).toEqual(['Modifica', 'Elimina']);
    expect(buttonsOf('memory-cot')).toEqual(['Usa in un flusso', 'Elimina']);
    expect(buttonsOf('memory-receipt')).toEqual(['Elimina']);
    fireEvent.click(screen.getByTestId('agent-memory-filter-supplier'));
    expect(screen.queryByTestId('agent-memory-memory-sofa')).toBeNull();
    press('Elimina «Anna accetta la domenica solo dopo le 11»');
    const dialog = await screen.findByRole('dialog');
    expect(api.memory.remove).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Elimina' }));
    await waitFor(() => expect(api.memory.remove).toHaveBeenCalledWith('memory-anna'));
  });

  it.each([['2027-01-15', '2027-01-15T22:59:00.000Z'], ['2027-07-15', '2027-07-15T21:59:00.000Z']])('holds until the end of %s in Rome, and shows that same day', async (day, end) => {
    api.memory.list.mockResolvedValue([{ ...MEMORY[2], expiresAt: '2026-12-31T22:59:00Z' }]);
    api.memory.update.mockResolvedValue(MEMORY[2]);
    show(<MemoryTab adding={false} onAddingChange={vi.fn()} />);
    const row = await screen.findByTestId('agent-memory-memory-sofa');
    expect(row).toHaveTextContent('vale fino al 31 dicembre');
    fireEvent.click(within(row).getByRole('button', { name: /^Modifica/ }));
    const until = await screen.findByLabelText(/^Vale fino al/);
    expect(until).toHaveValue('2026-12-31');
    fireEvent.change(until, { target: { value: day } });
    fireEvent.click(screen.getByTestId('agent-memory-save'));
    await waitFor(() => expect(api.memory.update).toHaveBeenCalledWith('memory-sofa', expect.objectContaining({ expiresAt: end })));
  });

  it('writes a new one about a home', async () => {
    api.memory.create.mockResolvedValue(MEMORY[2]);
    const done = vi.fn();
    show(<MemoryTab adding onAddingChange={done} />);
    fireEvent.change(await screen.findByLabelText('Riguarda', { selector: '[id$=topic]' }), { target: { value: 'property' } });
    expect(screen.getByTestId('agent-memory-save')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Quale casa'), { target: { value: 'property-1' } });
    fireEvent.change(screen.getByLabelText('Che cosa ricordare'), { target: { value: ' Il cancello si chiude da solo ' } });
    fireEvent.click(screen.getByTestId('agent-memory-save'));
    await waitFor(() => expect(api.memory.create).toHaveBeenCalledWith({ scope: 'property', subjectType: 'property', subjectId: 'property-1', text: 'Il cancello si chiude da solo', expiresAt: null }));
    await waitFor(() => expect(done).toHaveBeenCalledWith(false));
  });
});

describe('the suggestions', () => {
  it('stay in their tab, where what was refused can come back', async () => {
    show(<SuggestionsTab />);
    fireEvent.click(within(await screen.findByTestId('agent-suggestion-suggestion-dismissed')).getByRole('button', { name: /Proponi di nuovo/ }));
    await waitFor(() => expect(api.suggestions.dismiss).toHaveBeenCalledWith('suggestion-dismissed', false));
    fireEvent.click(within(screen.getByTestId('agent-suggestion-suggestion-late')).getByRole('button', { name: 'Non ora' }));
    await waitFor(() => expect(api.suggestions.snooze).toHaveBeenCalledWith('suggestion-late'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledExactlyOnceWith('Va bene. Te lo riproponiamo tra 30 giorni.'));
    await expectNoAxeViolations(screen.getByTestId('agent-suggestions'));
  });

  it('are said only when one arrives, once a day', async () => {
    show(<AgentsOverlay />);
    await act(async () => { await Promise.resolve(); });
    expect(api.suggestions.list).not.toHaveBeenCalled();
    act(() => useAgentsStore.getState().announce(TOASTER.id));
    expect(await screen.findByTestId('agent-nudge-toaster')).toHaveTextContent('Vuoi che lo faccia CasaZen?');
    fireEvent.click(within(screen.getByTestId('agent-nudge-toaster')).getByRole('button', { name: 'Non ora' }));
    await waitFor(() => expect(screen.queryByTestId('agent-nudge-toaster')).toBeNull());
    act(() => useAgentsStore.getState().announce(POPUP.id));
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.queryByTestId('agent-nudge-popup')).toBeNull();
  });

  it('never cover a procedure, an alert or a field being written', async () => {
    useUiStore.setState({ openWizards: 1 });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    show(<><input aria-label="Nota" /><AgentsOverlay /></>);
    act(() => useAgentsStore.getState().announce(TOASTER.id));
    await act(() => vi.advanceTimersByTimeAsync(3_000));
    expect(screen.queryByTestId('agent-nudge-toaster')).toBeNull();

    act(() => { useUiStore.setState({ openWizards: 0 }); screen.getByLabelText('Nota').focus(); });
    await act(() => vi.advanceTimersByTimeAsync(3_000));
    expect(screen.queryByTestId('agent-nudge-toaster')).toBeNull();

    act(() => screen.getByLabelText('Nota').blur());
    await act(() => vi.advanceTimersByTimeAsync(3_000));
    expect(screen.getByTestId('agent-nudge-toaster')).toBeVisible();
    act(() => useUiStore.setState({ alertOpen: true }));
    expect(screen.queryByTestId('agent-nudge-toaster')).toBeNull();
  });

  it('turn nothing on with a yes: the trial opens', async () => {
    api.suggestions.list.mockResolvedValue([INLINE]);
    api.suggestions.accept.mockResolvedValue(PROPOSES_CLEANING);
    show(<AgentsOverlay />);
    act(() => useAgentsStore.getState().announce(INLINE.id));
    fireEvent.click(within(await screen.findByTestId('agent-nudge-inline')).getByRole('button', { name: 'Sì, da ora' }));
    expect(await screen.findByTestId('agent-builder')).toHaveTextContent('Avviso di ritardo');
    expect(api.requests.confirm).not.toHaveBeenCalled();
  });

  it('ask right away what is missing before the trial', async () => {
    api.suggestions.list.mockResolvedValue([INLINE]);
    api.suggestions.accept.mockResolvedValue(ASKS_WHO);
    show(<AgentsOverlay />);
    act(() => useAgentsStore.getState().announce(INLINE.id));
    fireEvent.click(within(await screen.findByTestId('agent-nudge-inline')).getByRole('button', { name: 'Sì, da ora' }));
    expect(await screen.findByRole('radiogroup', { name: 'Chi contatto per prima?' })).toBeVisible();
    expect(api.requests.get).not.toHaveBeenCalled();
  });

  it('can be refused for good from the popup', async () => {
    api.suggestions.list.mockResolvedValue([POPUP]);
    show(<AgentsOverlay />);
    act(() => useAgentsStore.getState().announce(POPUP.id));
    fireEvent.click(within(await screen.findByTestId('agent-nudge-popup')).getByRole('button', { name: 'Non propormelo più' }));
    await waitFor(() => expect(api.suggestions.dismiss).toHaveBeenCalledWith(POPUP.id, true));
  });
});

describe('a colleague who asks to change a flow', () => {
  function Page() {
    useAskedChange(true);
    return <AgentsOverlay />;
  }
  const asked = `${AGENTS_PATH}?request=${REQUEST_ID}`;

  it('opens from its notification on the question, and prepares the change only with a yes', async () => {
    api.requests.get.mockResolvedValue(ASKED_BY_COLLEAGUE);
    api.requests.answer.mockResolvedValue(PROPOSES_CLEANING);
    api.requests.confirm.mockResolvedValue(TRIED);
    show(<Page />, {}, asked);
    const panel = await screen.findByTestId('agent-builder');
    expect(api.requests.get).toHaveBeenCalledWith(REQUEST_ID);
    expect(within(panel).getByRole('heading', { name: 'Ti chiedono di cambiare un flusso' })).toBeVisible();
    expect(panel).toHaveTextContent('Anna (TEST) ti chiede di cambiare');
    await waitFor(() => expect(screen.getByTestId('address').textContent).toBe(AGENTS_PATH));
    await expectNoAxeViolations(panel);

    fireEvent.click(within(panel).getByRole('radio', { name: 'Sì, preparala' }));
    next();
    expect(await screen.findByText('Avviso di ritardo')).toBeVisible();
    expect(api.requests.answer).toHaveBeenCalledWith(REQUEST_ID, 'yes', 'question-colleague');
    press('Prova');
    await waitFor(() => expect(api.requests.confirm).toHaveBeenCalledWith(REQUEST_ID, { choice: 'modify' }));
  });

  it('leaves alone the job the reader was handing over', async () => {
    useBuilderStore.getState().patch(conversationKey('org-1', 'me', undefined), { state: PROPOSES_CLEANING });
    api.requests.get.mockResolvedValue(ASKED_BY_COLLEAGUE);
    show(<Page />, {}, asked);
    await screen.findByTestId('agent-builder');
    expect(useBuilderStore.getState().conversations[conversationKey('org-1', 'me', undefined)].state).toEqual(PROPOSES_CLEANING);
  });

  it('says when the request is no longer there, and stays on the page', async () => {
    api.requests.get.mockRejectedValue(new AxiosError('', undefined, undefined, undefined, { status: 404, data: {}, statusText: '', headers: {}, config: {} as never }));
    show(<Page />, {}, asked);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("La richiesta non c'è più. Chiedi a chi l'ha mandata di scriverla di nuovo."));
    expect(screen.queryByTestId('agent-builder')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('address').textContent).toBe(AGENTS_PATH));
  });
});

describe('the updates of the flows', () => {
  it('say what can be done now and lead back to the version before', async () => {
    api.notices.list.mockResolvedValue([UPDATED]);
    api.flows.restore.mockResolvedValue(flowDetail(CLEANING_FLOW));
    show(<AgentsOverlay />);
    const nudge = await screen.findByTestId('agent-nudge-notice');
    expect(nudge).toHaveTextContent('Adesso puoi seguire chi pulisce dalla mappa');
    fireEvent.click(within(nudge).getByRole('button', { name: 'Che cosa cambia' }));
    press('Torna alla versione 3');
    fireEvent.click(within(await screen.findByRole('dialog', { name: /versione 3/ })).getByRole('button', { name: 'Torna alla versione 3' }));
    await waitFor(() => expect(api.flows.restore).toHaveBeenCalledWith(CLEANING_FLOW.id, 3));
    await waitFor(() => expect(api.notices.seen).toHaveBeenCalledWith(UPDATED.id));
  });

  it('say when the credit is over, and to a person who cannot buy whom to ask', async () => {
    api.notices.list.mockResolvedValue([WAITS_CREDIT]);
    show(<AgentsOverlay />);
    fireEvent.click(within(await screen.findByTestId('agent-nudge-notice')).getByRole('button', { name: 'Vedi' }));
    const panel = screen.getByTestId('agent-notice-panel');
    expect(panel).toHaveTextContent('Il credito AI è finito.');
    expect(within(panel).getByRole('link', { name: 'Gestisci a mano' })).toBeVisible();
    expect(within(panel).queryByRole('link', { name: 'Aggiungi credito' })).toBeNull();
  });

  it('gather in one the flows of a person who left', async () => {
    api.notices.list.mockResolvedValue(PASSED);
    show(<AgentsOverlay />);
    const nudge = await screen.findByTestId('agent-nudge-notice');
    expect(nudge).toHaveTextContent('2 flussi di Anna (TEST) ora sono tuoi');
    fireEvent.click(within(nudge).getByRole('button', { name: 'Ho capito' }));
    await waitFor(() => expect(api.notices.seen).toHaveBeenCalledTimes(2));
  });

  it('do not invent who had them when the name is no longer known', async () => {
    api.notices.list.mockResolvedValue(PASSED.map((notice) => ({ ...notice, previousOwner: null })));
    show(<AgentsOverlay />);
    expect(await screen.findByTestId('agent-nudge-notice')).toHaveTextContent('2 flussi ora sono tuoi');
  });
});

describe('what else can happen to a flow', () => {
  const openNotice = async (notice: AgentNotice, button: string) => {
    api.notices.list.mockResolvedValue([notice]);
    show(<AgentsOverlay />);
    fireEvent.click(within(await screen.findByTestId('agent-nudge-notice')).getByRole('button', { name: button }));
    return screen.findByTestId('agent-notice-panel');
  };

  it('a new version that may do more starts only with a yes', async () => {
    api.flows.restore.mockResolvedValue(flowDetail(CLEANING_FLOW));
    const panel = await openNotice(NEW_VERSION, 'Vedi');
    expect(panel).toHaveTextContent('«Pulizie tra i soggiorni» ha una versione nuova');
    expect(panel).toHaveTextContent('Può scrivere anche al fornitore di riserva');
    expect(api.flows.restore).not.toHaveBeenCalled();
    await expectNoAxeViolations(panel);
    press('Usa la versione 4');
    await waitFor(() => expect(api.flows.restore).toHaveBeenCalledWith(CLEANING_FLOW.id, 4));
    await waitFor(() => expect(api.notices.seen).toHaveBeenCalledWith(NEW_VERSION.id));
  });

  it('a new version can be left aside', async () => {
    await openNotice(NEW_VERSION, 'Vedi');
    press('Non adesso');
    await waitFor(() => expect(api.notices.seen).toHaveBeenCalledWith(NEW_VERSION.id));
    expect(api.flows.restore).not.toHaveBeenCalled();
  });

  it.each([
    ['went back by itself', WENT_BACK, '«Pulizie tra i soggiorni» è tornato alla versione 3'],
    ['stayed as it was', KEPT, '«Pulizie tra i soggiorni» resta come prima'],
    ['stopped', STOPPED, '«Pulizie tra i soggiorni» si è fermato'],
  ])('a flow that %s is told, with nothing to undo', async (_, notice, title) => {
    const panel = await openNotice(notice, 'Vedi');
    expect(within(panel).getByRole('heading', { name: title })).toBeVisible();
    expect(panel).toHaveTextContent(notice.text);
    expect(within(panel).queryByTestId('agent-back-to')).toBeNull();
    press('Vedi il flusso');
    await waitFor(() => expect(api.notices.seen).toHaveBeenCalledWith(notice.id));
    expect(screen.getByTestId('address')).toHaveTextContent(`/flows/${CLEANING_FLOW.id}`);
  });
});

describe('a better version of a flow', () => {
  const refusal = (status: number) => new AxiosError('', undefined, undefined, undefined, { status, data: { code: 'agent_improvement_stale', message: '' }, statusText: '', headers: {}, config: {} as never });
  const openProposal = async (improvement = IMPROVEMENT) => {
    api.improvements.list.mockResolvedValue([improvement]);
    show(<AgentsOverlay />);
    act(() => useAgentsStore.getState().open({ kind: 'improvement', improvement }));
    return screen.findByTestId('agent-improvement-panel');
  };

  it('is compared with the one at work on the same cases, and starts only with a yes', async () => {
    const panel = await openProposal();
    expect(within(panel).getByRole('heading', { name: 'Pulizie: posso fare meglio' })).toBeVisible();
    expect(panel).toHaveTextContent('Versione 214 casi giusti su 20');
    expect(panel).toHaveTextContent('Versione 318 casi giusti su 20');
    expect(screen.queryByText('Che cosa cambia')).toBeNull();
    press('Vedi i casi della prova');
    expect(within(panel).getByText('Che cosa cambia')).toBeVisible();
    expect(within(panel).getByText('Casa Trastevere (TEST) · domenica 13 dicembre')).toBeVisible();
    expect(within(panel).getAllByText('Riuscito')).toHaveLength(3);
    expect(within(panel).getAllByText('Non riuscito')).toHaveLength(1);
    await expectNoAxeViolations(panel);
    expect(api.improvements.accept).not.toHaveBeenCalled();
  });

  it('that does the same work with less AI shows the tokens of a case', async () => {
    const panel = await openProposal(LESS_AI);
    expect(within(panel).getByRole('heading', { name: 'Pulizie: stesso lavoro, meno AI' })).toBeVisible();
    expect(panel).toHaveTextContent(/7\.000 token AI per caso, in media/);
    expect(panel).toHaveTextContent(/1\.400 token AI per caso, in media/);
    expect(panel).not.toHaveTextContent('casi giusti');
    press('Vedi i casi della prova');
    expect(within(panel).getByText('Chi fa il lavoro: Pulizie')).toBeVisible();
    await expectNoAxeViolations(panel);
  });

  it('once accepted says how to go back, and goes back', async () => {
    api.improvements.accept.mockResolvedValue({ version: 3 });
    api.flows.restore.mockResolvedValue(flowDetail(CLEANING_FLOW));
    await openProposal();
    press('Usa la versione 3');
    const done = await screen.findByTestId('agent-improvement-done');
    expect(api.improvements.accept).toHaveBeenCalledWith(IMPROVEMENT.id);
    expect(done).toHaveTextContent('«Pulizie tra i soggiorni» usa la versione 3');
    expect(done).toHaveTextContent('rimetto da solo la versione 2');
    press('Torna alla versione 2');
    fireEvent.click(within(await screen.findByRole('dialog', { name: /versione 2/ })).getByRole('button', { name: 'Torna alla versione 2' }));
    await waitFor(() => expect(api.flows.restore).toHaveBeenCalledWith(CLEANING_FLOW.id, 2));
    await waitFor(() => expect(screen.queryByTestId('agent-improvement-done')).toBeNull());
  });

  it('can be refused', async () => {
    api.improvements.dismiss.mockResolvedValue(undefined);
    await openProposal();
    press('Non adesso');
    await waitFor(() => expect(api.improvements.dismiss).toHaveBeenCalledWith(IMPROVEMENT.id));
    await waitFor(() => expect(screen.queryByTestId('agent-improvement-panel')).toBeNull());
  });

  it('closes when the flow changed in the meantime, and stays open when the server is down', async () => {
    api.improvements.accept.mockRejectedValueOnce(failure()).mockRejectedValueOnce(refusal(409));
    await openProposal();
    press('Usa la versione 3');
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('agent-improvement-panel')).toBeVisible();
    await waitFor(() => expect(screen.getByTestId('agent-improvement-accept')).toBeEnabled());
    press('Usa la versione 3');
    await waitFor(() => expect(screen.queryByTestId('agent-improvement-panel')).toBeNull());
    expect(toast.error).toHaveBeenCalledTimes(2);
  });

  it('is only read by who does not manage the flow', async () => {
    const panel = await openProposal({ ...IMPROVEMENT, canDecide: false });
    expect(panel).toHaveTextContent('Decide chi gestisce il flusso.');
    expect(within(panel).queryByRole('button', { name: 'Usa la versione 3' })).toBeNull();
    press('Ho capito');
    await waitFor(() => expect(screen.queryByTestId('agent-improvement-panel')).toBeNull());
  });

  it('waits on the page of its flow and in Notifiche', async () => {
    api.improvements.list.mockResolvedValue([IMPROVEMENT, { ...IMPROVEMENT, id: 'of-another', canDecide: false }]);
    function News() {
      return <AgentNewsList news={useAgentNews(true)} onOpen={close} />;
    }
    show(<><FlowImprovementBar flowId={CLEANING_FLOW.id} /><News /></>);
    expect(await screen.findByTestId('agent-flow-improvement')).toHaveTextContent('Anna ha rifiutato 5 domeniche su 6.');
    expect(await screen.findAllByText('Pulizie: posso fare meglio')).toHaveLength(2);
    fireEvent.click(within(screen.getByTestId('agent-flow-improvement')).getByRole('button', { name: 'Vedi' }));
    expect(useAgentsStore.getState().panel).toEqual({ kind: 'improvement', improvement: IMPROVEMENT });
  });

  it('is asked for only with its flag', async () => {
    api.improvements.list.mockResolvedValue([IMPROVEMENT]);
    show(<><FlowImprovementBar flowId={CLEANING_FLOW.id} /><SuggestionsTab /></>, { agentImprovement: false });
    await screen.findByTestId('agent-suggestions');
    expect(screen.queryByTestId('agent-flow-improvement')).toBeNull();
    expect(api.improvements.list).not.toHaveBeenCalled();
  });
});

describe('the webhooks', () => {
  const HOOK = 'https://api.example.com/api/webhooks/agents/1';

  it('show the new key once, after a warning when there was one before', async () => {
    api.flows.webhook.mockResolvedValue({ url: HOOK, hasKey: true, lastArrivalAt: null });
    api.flows.newWebhookKey.mockResolvedValue({ url: HOOK, key: 'TEST-chiave' });
    const flow = flowDetail(CLEANING_FLOW);
    const view = show(<IncomingWebhookPanel flow={flow} onClose={close} />);
    expect(await screen.findByLabelText('Indirizzo')).toHaveValue(HOOK);
    fireEvent.click(screen.getByTestId('agent-webhook-new-key'));
    expect(api.flows.newWebhookKey).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Creare una nuova chiave?' })).getByRole('button', { name: 'Nuova chiave' }));
    expect(await screen.findByTestId('agent-webhook-key')).toHaveValue('TEST-chiave');
    view.unmount();
    show(<IncomingWebhookPanel flow={flow} onClose={close} />);
    await screen.findByLabelText('Indirizzo');
    expect(screen.queryByTestId('agent-webhook-key')).toBeNull();
    expect(screen.getByText('Si vede una volta sola')).toBeVisible();
  });

  it('ask for the key first when there is none, without a warning about an old one', async () => {
    api.flows.webhook.mockResolvedValue({ url: HOOK, hasKey: false, lastArrivalAt: null });
    api.flows.newWebhookKey.mockResolvedValue({ url: HOOK, key: 'TEST-chiave' });
    show(<IncomingWebhookPanel flow={flowDetail(CLEANING_FLOW)} onClose={close} />);
    expect(await screen.findByText('Crea una chiave: senza, il flusso non accetta richieste.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Crea la chiave' }));
    expect(await screen.findByTestId('agent-webhook-key')).toHaveValue('TEST-chiave');
    expect(screen.queryByText('Crea una chiave: senza, il flusso non accetta richieste.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Nuova chiave' })).toBeEnabled();
  });

  it('say what the flow reads of a call, and take the key back', async () => {
    api.flows.webhook.mockResolvedValue({ url: HOOK, hasKey: true, lastArrivalAt: null });
    api.flows.removeWebhookKey.mockResolvedValue(undefined);
    const detail = flowDetail(CLEANING_FLOW);
    show(<IncomingWebhookPanel flow={{ ...detail, definition: { ...detail.definition, triggers: [{ kind: 'webhook', fields: ['consegna', 'pezzi'] }] } }} onClose={close} />);
    const panel = await screen.findByTestId('agent-webhook-in');
    await waitFor(() => expect(panel).toHaveTextContent('consegna, pezzi'));
    expect(panel).toHaveTextContent('Tutto il resto che arriva viene ignorato.');
    await expectNoAxeViolations(panel);
    fireEvent.click(screen.getByTestId('agent-webhook-remove-key'));
    expect(api.flows.removeWebhookKey).not.toHaveBeenCalled();
    api.flows.webhook.mockResolvedValue({ url: HOOK, hasKey: false, lastArrivalAt: null });
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Rimuovere la chiave?' })).getByRole('button', { name: 'Rimuovi la chiave' }));
    await waitFor(() => expect(api.flows.removeWebhookKey).toHaveBeenCalledWith(CLEANING_FLOW.id));
    await waitFor(() => expect(panel).toHaveTextContent('Crea una chiave: senza, il flusso non accetta richieste.'));
    expect(screen.queryByTestId('agent-webhook-remove-key')).toBeNull();
  });

  it('send data out only to an address an administrator confirmed', async () => {
    const withAccount = [...contexts, contextOf('account', 'admin', [ORG_BILLING_ADMIN_PERMISSION])];
    workspace.value = { contexts: withAccount, hasPermission: workspacePredicateOf(withAccount) };
    api.settings.get.mockResolvedValue({ ...SETTINGS, webhookTargets: [] });
    api.webhookTargets.create.mockResolvedValue({ id: 'target-new', host: 'lavanderia.example.com', confirmedAt: null, includesGuests: false, guestsConfirmedAt: null });
    const webhook = { stepKey: 'send', host: 'lavanderia.example.com', confirmed: false, includesGuests: false };
    show(<OutgoingWebhookPanel flow={flowDetail(CLEANING_FLOW, { webhooks: [webhook] })} webhook={webhook} onClose={close} />);
    const panel = await screen.findByTestId('agent-webhook-out');
    expect(panel).toHaveTextContent('Nessun dato');
    await waitFor(() => expect(screen.getByTestId('agent-webhook-confirm')).toBeEnabled());
    const address = screen.getByLabelText('Indirizzo completo');
    fireEvent.change(address, { target: { value: 'https://altro.example.com/ordini' } });
    fireEvent.click(screen.getByTestId('agent-webhook-confirm'));
    expect(await screen.findByRole('alert')).toHaveTextContent("L'indirizzo deve essere di lavanderia.example.com.");
    expect(api.webhookTargets.create).not.toHaveBeenCalled();
    fireEvent.change(address, { target: { value: 'https://lavanderia.example.com/ordini' } });
    fireEvent.click(screen.getByTestId('agent-webhook-confirm'));
    await waitFor(() => expect(api.webhookTargets.confirm).toHaveBeenCalledWith('target-new', false));
    expect(api.webhookTargets.create).toHaveBeenCalledWith('https://lavanderia.example.com/ordini');
  });

  it('send the data of the guests only when that is said too', async () => {
    const withAccount = [...contexts, contextOf('account', 'admin', [ORG_BILLING_ADMIN_PERMISSION])];
    workspace.value = { contexts: withAccount, hasPermission: workspacePredicateOf(withAccount) };
    const target = { id: 'target-known', host: 'lavanderia.example.com', confirmedAt: null, includesGuests: false, guestsConfirmedAt: null };
    api.settings.get.mockResolvedValue({ ...SETTINGS, webhookTargets: [target] });
    api.webhookTargets.confirm.mockResolvedValue({ ...target, confirmedAt: '2026-12-26T09:00:00Z', includesGuests: true, guestsConfirmedAt: '2026-12-26T09:00:00Z' });
    const webhook = { stepKey: 'send', host: target.host, confirmed: false, includesGuests: true };
    show(<OutgoingWebhookPanel flow={flowDetail(CLEANING_FLOW, { webhooks: [webhook] })} webhook={webhook} onClose={close} />);
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Manda anche i dati degli ospiti' }));
    expect(screen.getByTestId('agent-webhook-out')).toHaveTextContent('Contiene dati degli ospiti');
    expect(screen.queryByLabelText('Indirizzo completo')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('agent-webhook-confirm')).toBeEnabled());
    fireEvent.click(screen.getByTestId('agent-webhook-confirm'));
    await waitFor(() => expect(api.webhookTargets.confirm).toHaveBeenCalledWith('target-known', true));
    expect(api.webhookTargets.create).not.toHaveBeenCalled();
  });
});

describe('with the engine off', () => {
  it('nothing is mounted over the pages and nothing is asked to the server', async () => {
    show(<AgentsHost />, { agentEngine: false });
    await act(async () => { await Promise.resolve(); });
    expect(api.notices.list).not.toHaveBeenCalled();
    expect(api.suggestions.list).not.toHaveBeenCalled();
  });
});
