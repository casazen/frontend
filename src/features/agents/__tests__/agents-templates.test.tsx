import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError } from 'axios';
import { agentsApi } from '@/api/agents.api';
import { routinesApi } from '@/api/routines.api';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import i18n from '@/i18n/config';
import { AGENTS_NOW, FLOWS, NOBODY_RUN, OVERVIEW, PRICE_RUN, ROUTINES, RUNS, SETTINGS, runDetail } from '@/test/agents-fixtures';
import { CLEANING_WORDS, PROPOSES_CLEANING } from '@/test/agents-create-fixtures';
import { expectNoAxeViolations } from '@/test/axe';
import { freezeClock } from '@/test/clock';
import { SHORT_RENT_ROLE_PERMISSIONS, workspacePredicateOf } from '@/test/host-roles';
import { contextOf } from '@/test/org-contexts';
import type { AgentTemplate } from '@/types/agents.types';
import { AgentsPage } from '../agents-page';
import { AGENTS_PATH } from '../agents-paths';
import { useBuilderStore } from '../builder/builder-store';
import { PersonPanel } from '../components/person-panel';
import { QuestionCard } from '../components/question-card';
import { isAsking } from '../agents-model';

configure({ asyncUtilTimeout: 5_000 });
vi.setConfig({ testTimeout: 30_000 });

const { workspace } = vi.hoisted(() => ({ workspace: { value: undefined as unknown } }));

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => workspace.value }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: { id: 'me' }, org: { id: 'org-1' } }) }));
vi.mock('@/features/automation/use-automation-offers', () => ({ useAutomationOffers: () => ({}) }));
vi.mock('@/features/automation/automation-host', () => ({ AutomationHost: () => null }));
vi.mock('@/api/message-hub.api', () => ({ messageHubApi: { listTemplates: vi.fn().mockResolvedValue([]) } }));
vi.mock('@/api/routines.api', () => ({ routinesApi: { getAll: vi.fn(), getActionCatalog: vi.fn() } }));
vi.mock('@/api/agents.api', () => ({
  agentsApi: {
    overview: vi.fn(), flows: { list: vi.fn(), get: vi.fn() }, runs: { list: vi.fn(), get: vi.fn(), answer: vi.fn() }, settings: { get: vi.fn() }, requests: { get: vi.fn() },
    templates: { list: vi.fn(), start: vi.fn() }, improvements: { list: vi.fn() }, suggestions: { list: vi.fn() }, notices: { list: vi.fn() }, memory: { list: vi.fn() },
  },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const api = vi.mocked(agentsApi, { deep: true });
const CLEANINGS: AgentTemplate = { key: 'cleanings-between-stays', name: 'Pulizie tra i soggiorni', description: 'A ogni partenza chiede la pulizia ai tuoi fornitori.', kinds: ['agent', 'check'], usesAi: true };
const ISTAT: AgentTemplate = { key: 'istat-month', name: 'ISTAT del mese', description: 'Quando il mese è chiuso sceglie la strada per ogni casa.', kinds: ['script', 'builtin'], usesAi: false };
const problem = (status: number, code: string) => new AxiosError('', undefined, undefined, undefined, { status, data: { code }, statusText: '', headers: {}, config: {} as never });

function signIn(permissions: readonly string[] = SHORT_RENT_ROLE_PERMISSIONS.property_owner) {
  const contexts = [contextOf('short-rent', 'property_owner', [...permissions])];
  workspace.value = { contexts, hasPermission: workspacePredicateOf(contexts) };
}

function show(element = <AgentsPage />, flags: Partial<FeatureFlags> = {}, path: string = AGENTS_PATH) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['me'], { id: 'me', org: { id: 'org-1' } });
  return render(
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, routines: true, agentEngine: true, agentBuilder: true, ...flags }, isLoading: false }}>
        <WorkspaceContext.Provider value={workspace.value as WorkspaceContextValue}>
          <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>
        </WorkspaceContext.Provider>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

async function openModels(flags: Partial<FeatureFlags> = {}) {
  show(undefined, flags);
  fireEvent.click((await screen.findAllByTestId('agent-models'))[0]);
  return screen.findByRole('dialog', { name: 'Modelli' });
}

beforeEach(async () => {
  freezeClock(AGENTS_NOW);
  await i18n.changeLanguage('it');
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem('casazen:agents:welcome:org-1:me', '1');
  useBuilderStore.setState({ conversations: {} });
  signIn();
  api.overview.mockResolvedValue(OVERVIEW);
  api.flows.list.mockResolvedValue(FLOWS);
  api.runs.list.mockResolvedValue(RUNS);
  api.settings.get.mockResolvedValue(SETTINGS);
  api.templates.list.mockResolvedValue([CLEANINGS, ISTAT]);
  vi.mocked(routinesApi.getAll).mockResolvedValue(ROUTINES);
  vi.mocked(routinesApi.getActionCatalog).mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('the ready flows', () => {
  it('come first in «Modelli», in the language of the page, above the models of the routines', async () => {
    const dialog = await openModels();
    const card = await within(dialog).findByTestId('agent-template-cleanings-between-stays');
    expect(api.templates.list).toHaveBeenCalledWith('it');
    expect(card).toHaveTextContent(/Con l'AI.*Pulizie tra i soggiorni.*A ogni partenza/);
    expect(card).toHaveTextContent(/Agente.*Controllo/);
    expect(within(dialog).getByTestId('agent-template-istat-month')).toHaveTextContent(/Senza AI.*Script.*CasaZen, senza AI/);
    expect(within(dialog).getAllByRole('heading', { level: 3 }).slice(0, 2).map(({ textContent }) => textContent)).toEqual(['Flussi pronti', 'Modelli di routine']);
    expect(within(dialog).getByTestId('library-create-routine')).toBeVisible();
    await expectNoAxeViolations(dialog);
  });

  it('open with their steps where a job is handed over, and nothing starts by itself', async () => {
    api.templates.start.mockResolvedValue(PROPOSES_CLEANING);
    const dialog = await openModels();
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Usa questo flusso Pulizie tra i soggiorni' }));
    expect(await screen.findByTestId('agent-builder-try')).toBeVisible();
    expect(api.templates.start).toHaveBeenCalledWith('cleanings-between-stays', 'it');
    expect(screen.queryByRole('dialog', { name: 'Modelli' })).toBeNull();
    expect(screen.getByText('Avviso di ritardo')).toBeVisible();
    expect(screen.getByText(CLEANING_WORDS)).toBeVisible();
  });

  it('are prepared one at a time', async () => {
    api.templates.start.mockReturnValue(new Promise(() => undefined));
    const dialog = await openModels();
    fireEvent.click(await within(dialog).findByTestId('agent-template-use-istat-month'));
    await waitFor(() => expect(within(dialog).getByTestId('agent-template-use-istat-month')).toHaveTextContent('Preparo il flusso…'));
    expect(within(dialog).getByTestId('agent-template-use-cleanings-between-stays')).toBeDisabled();
  });

  it('that are gone say so, and the list is read again', async () => {
    api.templates.start.mockRejectedValue(problem(404, 'agent_template_not_found'));
    const dialog = await openModels();
    fireEvent.click(await within(dialog).findByTestId('agent-template-use-istat-month'));
    api.templates.list.mockResolvedValue([CLEANINGS]);
    expect(await within(dialog).findByText("Questo flusso pronto non c'è, o non puoi usarlo.")).toBeVisible();
    await waitFor(() => expect(within(dialog).queryByTestId('agent-template-istat-month')).toBeNull());
    expect(screen.queryByTestId('agent-builder')).toBeNull();
  });

  it('leave the models of the routines usable when they do not load', async () => {
    api.templates.list.mockRejectedValueOnce(problem(500, 'x'));
    const dialog = await openModels();
    expect(await within(dialog).findByTestId('agent-templates-error')).toHaveTextContent('I modelli di routine qui sotto funzionano.');
    expect(within(dialog).getByRole('heading', { name: 'Modelli di routine' })).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Riprova' }));
    expect(await within(dialog).findByTestId('agent-template-istat-month')).toBeVisible();
  });

  it('when there is none for this person say why, and lead to the words', async () => {
    api.templates.list.mockResolvedValue([]);
    const dialog = await openModels();
    const empty = await within(dialog).findByTestId('agent-templates-empty');
    expect(empty).toHaveTextContent('Dipende dal tuo piano, dai tuoi permessi e dalle funzioni attive.');
    fireEvent.click(within(empty).getByRole('button', { name: 'Affida un lavoro' }));
    expect(await screen.findByTestId('agent-builder-write')).toBeVisible();
  });

  it('are there also without the routines, alone in the window', async () => {
    const dialog = await openModels({ routines: false });
    expect(await within(dialog).findByTestId('agent-template-istat-month')).toBeVisible();
    expect(within(dialog).queryByText('Modelli di routine')).toBeNull();
  });

  it('are not asked for without their function: the window is the one of the routines', async () => {
    show(undefined, { agentBuilder: false });
    fireEvent.click((await screen.findAllByTestId('agent-models'))[0]);
    expect(await screen.findByRole('dialog', { name: 'Modelli di routine' })).toBeVisible();
    expect(api.templates.list).not.toHaveBeenCalled();
  });

  it('leave the address of one model of the routines to that model', async () => {
    show(undefined, {}, `${AGENTS_PATH}?view=library&preset=arrival`);
    expect(await screen.findByRole('dialog', { name: 'Modelli di routine' })).toBeVisible();
    expect(api.templates.list).not.toHaveBeenCalled();
  });

  it('are not offered to who can only read', async () => {
    signIn(['property.read', 'agents.read']);
    show();
    await screen.findByTestId('agent-flows');
    expect(screen.queryByTestId('agent-models')).toBeNull();
  });
});

describe('a no', () => {
  const REASON = { waitId: PRICE_RUN.question!.id, option: 'reject' };
  const asking = (run: typeof PRICE_RUN) => {
    if (!isAsking(run)) throw new Error('The job does not ask anything.');
    return run;
  };
  const no = PRICE_RUN.question!.options.find(({ key }) => key === 'reject')!.label;

  beforeEach(() => { api.runs.answer.mockResolvedValue(runDetail(PRICE_RUN, { status: 'running', question: null })); });

  it('asks what was wrong, and sends it when there is something to say', async () => {
    show(<QuestionCard run={asking(PRICE_RUN)} place="run" canAnswer />);
    fireEvent.click(screen.getByRole('button', { name: no }));
    const reason = screen.getByRole('textbox', { name: /Che cosa non andava\?/ });
    expect(reason).toHaveFocus();
    expect(reason).toHaveAttribute('maxlength', '500');
    expect(api.runs.answer).not.toHaveBeenCalled();
    await expectNoAxeViolations(screen.getByTestId('agent-reject-reason'));
    fireEvent.change(reason, { target: { value: '  Marco costa troppo la domenica  ' } });
    fireEvent.click(screen.getByTestId('agent-reject-send'));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith(PRICE_RUN.id, { ...REASON, reason: 'Marco costa troppo la domenica' }));
  });

  it('needs no reason', async () => {
    show(<QuestionCard run={asking(PRICE_RUN)} place="run" canAnswer />);
    fireEvent.click(screen.getByRole('button', { name: no }));
    fireEvent.click(screen.getByTestId('agent-reject-send'));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith(PRICE_RUN.id, REASON));
  });

  it('can be taken back before it is sent', () => {
    show(<QuestionCard run={asking(PRICE_RUN)} place="run" canAnswer />);
    fireEvent.click(screen.getByRole('button', { name: no }));
    fireEvent.click(screen.getByRole('button', { name: 'Torna indietro' }));
    expect(screen.queryByTestId('agent-reject-reason')).toBeNull();
    expect(screen.getByRole('button', { name: no })).toHaveFocus();
    expect(api.runs.answer).not.toHaveBeenCalled();
  });

  it('asks the same from the panel of who is needed', async () => {
    const question = { ...NOBODY_RUN.question!, options: [{ key: 'approve', label: 'Va bene', primary: true }, { key: 'reject', label: 'Rifiuta' }] };
    const run = { ...NOBODY_RUN, question };
    api.runs.get.mockResolvedValue(runDetail(run));
    const onClose = vi.fn();
    show(<PersonPanel run={asking(run)} onClose={onClose} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Rifiuta' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Che cosa non andava\?/ }), { target: { value: 'Non in quel giorno' } });
    fireEvent.click(screen.getByTestId('agent-reject-send'));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith(run.id, { waitId: question.id, option: 'reject', reason: 'Non in quel giorno' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
