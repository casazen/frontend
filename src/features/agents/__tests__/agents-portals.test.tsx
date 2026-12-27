import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AxiosError } from 'axios';
import { agentsApi } from '@/api/agents.api';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import i18n from '@/i18n/config';
import { FLOWS, OVERVIEW, SETTINGS } from '@/test/agents-fixtures';
import {
  CODE_SITE, codeAsked, EMILIA_CLOSED, EMILIA_CONNECTED, EMILIA_DOWN, EMILIA_REJECTED, EMILIA_SITE, EMILIA_TESTING, EMILIA_WAITS_OFFICE, filingRun, HOMES_EMILIA, HOMES_VENETO, PORTAL_ACCESSES, PORTAL_SITES,
  runAsking, VENETO_CONNECTED, VENETO_FILED, VENETO_SITE, VENETO_SPID, VENETO_SPID_OF_ANNA,
} from '@/test/agents-portals-fixtures';
import { expectNoAxeViolations } from '@/test/axe';
import { SHORT_RENT_ROLE_PERMISSIONS, workspacePredicateOf } from '@/test/host-roles';
import { contextOf } from '@/test/org-contexts';
import type { AgentPortal, AgentPortalSites, AgentRunSummary } from '@/types/agents.types';
import { isAsking, type AskingRun } from '../agents-model';
import type { AgentPortalProps } from '../agents-screens';
import { useAgentsStore } from '../agents-store';
import { QuestionCard } from '../components/question-card';
import { RulesTab } from '../components/rules-tab';
import AgentsOverlay from '../nudges/agents-overlay';
import { TodayAgents } from '../places/today-agents';
import PortalPanel from '../portals/portal-panel';

configure({ asyncUtilTimeout: 5_000 });
vi.setConfig({ testTimeout: 30_000 });

const { workspace, homes } = vi.hoisted(() => ({ workspace: { value: undefined as unknown }, homes: { data: [] as unknown[], isPending: false, isError: false, error: null, refetch: () => undefined } }));

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => workspace.value }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: { id: 'auth0|demo-e2e' }, org: { id: 'org-1' } }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => homes }));
vi.mock('@/queries/use-org-team', () => ({
  useOrgMembers: () => ({ data: { items: [{ userId: 'auth0|anna-test', firstName: 'Anna', lastName: '(TEST)', email: 'anna@example.com', status: 'Active' }], seats: {} } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/api/agents.api', () => ({
  agentsApi: {
    overview: vi.fn(),
    flows: { list: vi.fn() },
    runs: { get: vi.fn(), answer: vi.fn() },
    settings: { get: vi.fn() },
    suggestions: { list: vi.fn() },
    notices: { list: vi.fn() },
    portals: {
      list: vi.fn(), sites: vi.fn(), get: vi.fn(), accesses: vi.fn(), receipt: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), test: vi.fn(), sendCode: vi.fn(), askNewCode: vi.fn(), revoke: vi.fn(),
      letter: vi.fn(), consentSpid: vi.fn(), stopSpid: vi.fn(), page: { open: vi.fn(), state: vi.fn(), picture: vi.fn(), act: vi.fn(), close: vi.fn() },
    },
  },
}));

const api = vi.mocked(agentsApi, { deep: true });
const contexts = [contextOf('short-rent', 'property_owner', [...SHORT_RENT_ROLE_PERMISSIONS.property_owner])];
const FLAGS: Partial<FeatureFlags> = { agentEngine: true, agentBuilder: true, agentBrowser: true, agentSpidAccess: true };
const SECRET = 'segreto-TEST-42';
let client: QueryClient;

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{pathname + search}</output>;
}

function show(element: ReactElement, flags: Partial<FeatureFlags> = {}, path = '/app/short-rent/settings/agents') {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['me'], { id: 'auth0|demo-e2e', org: { id: 'org-1' } });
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
const panel = (props: Omit<AgentPortalProps, 'onClose'> = {}, flags: Partial<FeatureFlags> = {}) => show(<PortalPanel {...props} onClose={close} />, flags);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const pressWhenThere = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }));
const write = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const title = (name: string | RegExp) => screen.findByRole('heading', { name }, { timeout: 4000 });
const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const asks = (...questions: AgentRunSummary[]) => api.overview.mockResolvedValue({ ...OVERVIEW, questions });
const sites = (more: Partial<AgentPortalSites>) => api.portals.sites.mockResolvedValue({ ...PORTAL_SITES, ...more });
const refusal = (code: string, message: string, status = 409) =>
  new AxiosError('', undefined, { data: JSON.stringify({ password: SECRET }) } as never, undefined, { status, data: { code, message, detail: message }, statusText: '', headers: {}, config: { data: SECRET } as never });

/** Everything that outlives a form: the caches, the storage and the address. */
function expectNowhere(secret: string) {
  const queries = client.getQueryCache().getAll().map(({ queryKey, state }) => [queryKey, state.data, state.error]);
  const mutations = client.getMutationCache().getAll().map(({ state }) => [state.variables, state.data, state.error]);
  expect(JSON.stringify([queries, mutations, { ...localStorage }, { ...sessionStorage }])).not.toContain(secret);
  expect(screen.getByTestId('address').textContent).not.toContain(secret);
  expect(document.body.innerHTML).not.toContain(secret);
  document.querySelectorAll('input').forEach((input) => expect(input.value).not.toContain(secret));
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
  localStorage.clear();
  sessionStorage.clear();
  useAgentsStore.setState({ panel: null, announced: null });
  workspace.value = { contexts, hasPermission: workspacePredicateOf(contexts) };
  homes.data = HOMES_EMILIA;
  homes.isPending = false;
  asks();
  api.flows.list.mockResolvedValue(FLOWS);
  api.settings.get.mockResolvedValue(SETTINGS);
  api.notices.list.mockResolvedValue([]);
  api.portals.sites.mockResolvedValue(PORTAL_SITES);
  api.portals.list.mockResolvedValue([]);
  api.portals.accesses.mockResolvedValue(PORTAL_ACCESSES);
  api.portals.page.close.mockResolvedValue(undefined);
  URL.createObjectURL = vi.fn(() => 'blob:page');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe('a new site', () => {
  it('asks only for the password, tries it, and says what it found', async () => {
    panel();
    await title(EMILIA_SITE.name);
    expect(screen.getByText('Le tue 4 case sono in Emilia-Romagna. Mi serve solo la password che la Regione dà ai gestionali.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Collega' })).toBeDisabled();
    expect(screen.getByLabelText('Nome utente')).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'new-password');
    await expectNoAxeViolations(screen.getByTestId('agent-portal'));

    api.portals.create.mockResolvedValue(EMILIA_TESTING);
    api.portals.get.mockResolvedValueOnce(EMILIA_TESTING).mockResolvedValue(EMILIA_CONNECTED);
    api.portals.list.mockResolvedValue([EMILIA_TESTING]);
    const seen: string[] = [];
    const watcher = new MutationObserver(() => seen.push(document.body.textContent ?? ''));
    watcher.observe(document.body, { childList: true, subtree: true, characterData: true });
    write('Nome utente', ' gestionale-test ');
    write('Password', SECRET);
    press('Collega');
    await title('Provo ad accedere');
    expect(api.portals.create).toHaveBeenCalledWith({ portalKey: EMILIA_SITE.key, propertyIds: HOMES_EMILIA.map(({ id }) => id), accessKind: 'password', username: 'gestionale-test', password: SECRET });
    expectNowhere(SECRET);
    watcher.disconnect();
    expect(seen.join()).not.toMatch(/non ci sono altri siti/);

    await title('Collegamento riuscito');
    expect(screen.getByText('Password salvata e protetta')).toBeVisible();
    expect(screen.getByText('4 case riconosciute')).toBeVisible();
    expect(screen.getByText('Invii ISTAT: novembre')).toBeVisible();
    await expectNoAxeViolations(screen.getByTestId('agent-portal'));
    press('Affida un lavoro');
    expect(useAgentsStore.getState().panel).toMatchObject({ kind: 'build', request: { intent: 'new', text: expect.stringContaining('ogni sera') } });
    expectNowhere(SECRET);
  });

  it('empties the password when the send fails, and says why without repeating it', async () => {
    panel();
    await title(EMILIA_SITE.name);
    api.portals.create.mockRejectedValue(refusal('portal_secret_invalid', 'Controlla i dati.', 422));
    write('Nome utente', 'gestionale-test');
    write('Password', SECRET);
    press('Collega');
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByLabelText('Nome utente')).toHaveValue('gestionale-test');
    await waitFor(() => expectNowhere(SECRET));
  });

  it('writes to the office for who has no password, only after they say so', async () => {
    const LETTER = { office: 'Ufficio regionale (TEST)', to: 'ufficio@example.com', from: 'casa@example.com', houses: 4, subject: 'Credenziali (TEST)', body: 'Chiedo le credenziali per 4 case.', sent: false };
    api.portals.letter.mockResolvedValue(LETTER);
    panel();
    await title(EMILIA_SITE.name);
    press('Non ce l\'ho');
    await title('Ho preparato la richiesta');
    expect(await screen.findByText('Ufficio regionale (TEST)')).toBeVisible();
    expect(screen.getByText('4 in Emilia-Romagna')).toBeVisible();
    press('Leggi il testo');
    expect(screen.getByTestId('agent-portal-letter')).toHaveTextContent('Chiedo le credenziali per 4 case.');
    expect(api.portals.letter).toHaveBeenCalledTimes(1);
    expect(api.portals.letter).toHaveBeenLastCalledWith(EMILIA_SITE.key, HOMES_EMILIA.map(({ id }) => id), false);
    await expectNoAxeViolations(screen.getByTestId('agent-portal'));

    api.portals.letter.mockResolvedValue({ ...LETTER, sent: true });
    press('Invia la richiesta');
    await title('Richiesta inviata');
    expect(api.portals.letter).toHaveBeenCalledWith(EMILIA_SITE.key, HOMES_EMILIA.map(({ id }) => id), true);
    press('Ho capito');
    expect(close).toHaveBeenCalled();
  });

  it('says when the letter cannot be prepared, and tries again', async () => {
    api.portals.letter.mockRejectedValue(refusal('portal_contact_missing', 'Aggiungi prima la tua email.', 422));
    panel();
    await title(EMILIA_SITE.name);
    press('Non ce l\'ho');
    expect(await screen.findByTestId('agent-portal-letter-error')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Invia la richiesta' })).toBeDisabled();
  });

  it('goes on with the same connection once the office has replied', async () => {
    api.portals.list.mockResolvedValue([EMILIA_WAITS_OFFICE]);
    api.portals.update.mockResolvedValue(EMILIA_TESTING);
    api.portals.get.mockResolvedValue(EMILIA_CONNECTED);
    panel();
    await title(EMILIA_SITE.name);
    expect(screen.getByText(/Se l'ufficio ti ha risposto/)).toBeVisible();
    expect(screen.queryByRole('button', { name: "Non ce l'ho" })).toBeNull();
    write('Nome utente', 'gestionale-test');
    write('Password', SECRET);
    press('Collega');
    await title('Collegamento riuscito');
    expect(api.portals.update).toHaveBeenCalledWith(EMILIA_WAITS_OFFICE.id, { accessKind: 'password', username: 'gestionale-test', password: SECRET });
    expect(api.portals.create).not.toHaveBeenCalled();
  });

  it('asks which site only when there are more, and for a yes when the codes are read too', async () => {
    sites({ sites: [EMILIA_SITE, CODE_SITE] });
    api.portals.create.mockResolvedValue(codeAsked(inMinutes(5)));
    api.portals.get.mockResolvedValue(codeAsked(inMinutes(5)));
    panel();
    await title('Quale sito vuoi collegare?');
    expect(screen.getByRole('button', { name: 'Continua' })).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(CODE_SITE.name.slice(0, 20)) }));
    press('Continua');
    await title(CODE_SITE.name);
    write('Nome utente', 'utente-test');
    write('Password', SECRET);
    expect(screen.getByRole('button', { name: 'Collega' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Autorizzo CasaZen/ }));
    press('Collega');
    await title('Scrivi il codice che hai ricevuto');
    expect(api.portals.create).toHaveBeenCalledWith(expect.objectContaining({ accessKind: 'otpSms', consentTextVersion: 'codes-2026-12-24' }));
  });

  it.each([
    ['the sites are not ready', { ready: false }, HOMES_EMILIA, /non è ancora pronto/],
    ['there are no homes', {}, [], /Aggiungi prima una casa/],
    ['no site is for these homes', {}, HOMES_VENETO, /non ci sono altri siti/],
  ])('says it when %s', async (_, more, data, text) => {
    sites(more);
    homes.data = data;
    panel();
    expect(await screen.findByText(text)).toBeVisible();
    fireEvent.click(screen.getAllByRole('button', { name: 'Chiudi' }).at(-1)!);
    expect(close).toHaveBeenCalled();
  });

  it('waits and tries again when the sites cannot be read', async () => {
    api.portals.sites.mockRejectedValueOnce(refusal('x', '', 503));
    panel();
    expect(screen.getByTestId('agent-portal-loading')).toBeVisible();
    expect(await screen.findByTestId('agent-portal-error')).toBeVisible();
    fireEvent.click(within(screen.getByTestId('agent-portal-error')).getByRole('button'));
    await title(EMILIA_SITE.name);
  });
});

describe('the code', () => {
  it('shows how much time is left, sends the code once and forgets it', async () => {
    api.portals.get.mockResolvedValue(codeAsked(inMinutes(5)));
    panel({ connectionId: codeAsked(null).id });
    await title('Scrivi il codice che hai ricevuto');
    expect(screen.getByText('Il sito lo ha mandato al tuo telefono.')).toBeVisible();
    expect(screen.getByLabelText('Codice')).toHaveAttribute('autocomplete', 'one-time-code');
    expect(screen.getByLabelText('Codice')).toHaveAttribute('inputmode', 'numeric');
    expect(screen.getByTestId('agent-portal-time')).toHaveTextContent(/Ancora [45]:\d\d/);
    expect(screen.getByRole('radio', { name: /Chiedilo a me/ })).toBeChecked();
    await expectNoAxeViolations(screen.getByTestId('agent-portal'));

    api.portals.sendCode.mockResolvedValue(EMILIA_CONNECTED);
    api.portals.get.mockResolvedValue(EMILIA_CONNECTED);
    write('Codice', '918273');
    press('Continua');
    await title('Collegamento riuscito');
    expect(api.portals.sendCode).toHaveBeenCalledWith(codeAsked(null).id, '918273');
    expectNowhere('918273');
  });

  it('asks for another code when the time is over, and opens the field again when it comes', async () => {
    api.portals.get.mockResolvedValue(codeAsked(inMinutes(-1)));
    panel({ connectionId: codeAsked(null).id });
    expect(await screen.findByTestId('agent-portal-code-over')).toHaveTextContent('Il codice è scaduto');
    expect(screen.queryByLabelText('Codice')).toBeNull();
    expect(screen.getByRole('button', { name: 'Continua' })).toBeDisabled();
    api.portals.askNewCode.mockResolvedValue(codeAsked(inMinutes(-1)));
    press('Mandami un altro codice');
    await waitFor(() => expect(screen.getByTestId('agent-portal-code-over')).toHaveTextContent('Chiedo al sito un altro codice'));
    expect(screen.getByRole('button', { name: 'Mandami un altro codice' })).toBeDisabled();
    api.portals.get.mockResolvedValue(codeAsked(inMinutes(4)));
    expect(await screen.findByLabelText('Codice', undefined, { timeout: 4000 })).toHaveValue('');
  });

  it('guides once to have the next codes sent to CasaZen', async () => {
    api.portals.get.mockResolvedValue(codeAsked(inMinutes(5)));
    api.portals.sendCode.mockResolvedValue(EMILIA_CONNECTED);
    panel({ connectionId: codeAsked(null).id });
    await title('Scrivi il codice che hai ricevuto');
    fireEvent.click(screen.getByRole('radio', { name: /Pensaci tu/ }));
    write('Codice', '918273');
    press('Continua');
    await title('Fai arrivare i codici a CasaZen');
    expect(screen.getByText('+39 000 000 0000')).toBeVisible();
  });

  it('does not offer to read them alone when it could not', async () => {
    api.portals.get.mockResolvedValue(codeAsked(inMinutes(5), { codePhone: null }));
    panel({ connectionId: codeAsked(null).id });
    await title('Scrivi il codice che hai ricevuto');
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });
});

describe('an access only the person can do', () => {
  beforeEach(() => {
    homes.data = HOMES_VENETO;
    sites({ sites: [VENETO_SITE] });
    asks(runAsking(VENETO_CONNECTED.id));
    api.portals.get.mockResolvedValue(VENETO_CONNECTED);
    api.portals.page.open.mockResolvedValue({ state: 'open', expiresAt: inMinutes(10), host: 'istat.example.com' });
    api.portals.page.state.mockResolvedValue({ state: 'open', expiresAt: inMinutes(10), host: 'istat.example.com' });
    api.portals.page.picture.mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
    api.portals.page.act.mockResolvedValue(undefined);
  });

  it('is done on the real page, and the job goes on alone up to the receipts', async () => {
    panel({ connectionId: VENETO_CONNECTED.id });
    await title('Manca solo il tuo accesso');
    expect(screen.getByText(/Ho preparato gli invii di dicembre/)).toBeVisible();
    expect(screen.getByText('10 gennaio')).toBeVisible();
    expect(screen.getByText('Uno per tutte le case')).toBeVisible();
    await expectNoAxeViolations(screen.getByTestId('agent-portal'));

    await pressWhenThere('Entra con SPID');
    const picture = await screen.findByTestId('agent-portal-picture');
    expect(api.portals.page.open).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('agent-portal-host')).toHaveTextContent('istat.example.com');
    expect(screen.getByTestId('agent-portal-time')).toHaveTextContent(/Ancora (?:10:00|9:\d\d)/);
    await expectNoAxeViolations(screen.getByTestId('agent-portal'));
    vi.spyOn(picture, 'getBoundingClientRect').mockReturnValue({ left: 10, top: 20, width: 200, height: 400 } as DOMRect);
    fireEvent.click(picture, { clientX: 110, clientY: 120 });
    await waitFor(() => expect(api.portals.page.act).toHaveBeenCalledWith(VENETO_CONNECTED.id, { kind: 'pointer', x: 0.5, y: 0.25 }));

    const field = screen.getByLabelText('Che cosa vuoi scrivere');
    expect(field).toHaveAttribute('type', 'password');
    press('Mostra quello che scrivo');
    expect(field).toHaveAttribute('type', 'text');
    write('Che cosa vuoi scrivere', SECRET);
    press('Scrivi nel sito');
    expect(field).toHaveValue('');
    await waitFor(() => expect(api.portals.page.act).toHaveBeenCalledWith(VENETO_CONNECTED.id, { kind: 'type', value: SECRET }));
    press('Invio');
    await waitFor(() => expect(api.portals.page.act).toHaveBeenCalledWith(VENETO_CONNECTED.id, { kind: 'key', value: 'Enter' }));
    expectNowhere(SECRET);

    api.portals.get.mockResolvedValue(VENETO_FILED);
    api.runs.get.mockResolvedValue(filingRun(VENETO_CONNECTED.id));
    api.portals.page.state.mockResolvedValue({ state: 'signedIn', expiresAt: null, host: null });
    asks();
    await title('Dicembre è a posto');
    expect(screen.getByText('3 case inviate')).toBeVisible();
    expect(screen.getByText('Tutte accettate')).toBeVisible();
    expect(screen.getByText('Ricevute salvate')).toBeVisible();
    expect(screen.getByText('Il prossimo accesso serve a febbraio.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Vedi le ricevute' })).toHaveAttribute('href', expect.stringContaining('run-istat'));
    expect(api.runs.answer).not.toHaveBeenCalled();
    await expectNoAxeViolations(screen.getByTestId('agent-portal'));
  }, 15_000);

  it('opens the page again when its time is over, and gives the browser back to who leaves', async () => {
    api.portals.page.open.mockResolvedValueOnce({ state: 'open', expiresAt: inMinutes(-1), host: 'istat.example.com' });
    panel({ connectionId: VENETO_CONNECTED.id });
    await title('Manca solo il tuo accesso');
    await pressWhenThere('Entra con SPID');
    expect(await screen.findByText('La pagina si è chiusa')).toBeVisible();
    press('Riapri la pagina');
    await screen.findByTestId('agent-portal-picture');
    press('Indietro');
    await title('Manca solo il tuo accesso');
    expect(api.portals.page.close).toHaveBeenCalledWith(VENETO_CONNECTED.id);
  });

  it('says so when the page cannot be seen for a moment', async () => {
    api.portals.page.picture.mockRejectedValue(refusal('x', '', 503));
    panel({ connectionId: VENETO_CONNECTED.id });
    await title('Manca solo il tuo accesso');
    await pressWhenThere('Entra con SPID');
    expect(await screen.findByText(/Non vedo la pagina/)).toBeVisible();
  });

  it('is put off to tomorrow from the job that asked', async () => {
    api.runs.answer.mockResolvedValue(filingRun(VENETO_CONNECTED.id, { status: 'waiting' }));
    panel({ connectionId: VENETO_CONNECTED.id });
    await title('Manca solo il tuo accesso');
    press('Ricordamelo domani');
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(api.runs.answer).toHaveBeenCalledWith('run-istat', { waitId: 'wait-istat', option: 'later' });
  });

  it('is only closed by who may not answer the job that asked', async () => {
    const run = runAsking(VENETO_CONNECTED.id);
    asks({ ...run, question: { ...run.question!, canAnswer: false } });
    panel({ connectionId: VENETO_CONNECTED.id });
    await title('Manca solo il tuo accesso');
    expect(screen.queryByRole('button', { name: 'Ricordamelo domani' })).toBeNull();
    press('Più tardi');
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(api.runs.answer).not.toHaveBeenCalled();
  });

  it('is left to CasaZen only with an explicit yes', async () => {
    api.portals.consentSpid.mockResolvedValue({ ...VENETO_SPID, status: 'testing' });
    panel({ connectionId: VENETO_CONNECTED.id });
    await title('Manca solo il tuo accesso');
    fireEvent.click(await screen.findByRole('button', { name: 'Pensaci tu anche per SPID' }));
    await title('Entro io con il tuo SPID');
    expect(screen.getByText('SPID è personale.')).toBeVisible();
    write('Nome utente SPID', 'utente-spid-test');
    write('Password SPID', SECRET);
    expect(screen.getByRole('button', { name: 'Autorizza' })).toBeDisabled();
    await expectNoAxeViolations(screen.getByTestId('agent-portal'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Lo SPID è mio e autorizzo CasaZen' }));
    api.portals.get.mockResolvedValue({ ...VENETO_SPID, status: 'testing' });
    press('Autorizza');
    await title('Provo ad accedere');
    expect(api.portals.consentSpid).toHaveBeenCalledWith(VENETO_CONNECTED.id, { consentTextVersion: 'spid-2026-12-24', isMine: true, provider: 'provider-test', username: 'utente-spid-test', password: SECRET });
    expectNowhere(SECRET);
  });

  it('shows the words of the server when the text to accept is another one, and lets the person go back', async () => {
    sites({ sites: [VENETO_SITE], consents: { ...PORTAL_SITES.consents, spid: { version: 'spid-later', text: 'Nuovo testo da accettare (TEST).' } } });
    panel({ connectionId: VENETO_CONNECTED.id });
    fireEvent.click(await screen.findByRole('button', { name: 'Pensaci tu anche per SPID' }));
    expect(await screen.findByRole('checkbox', { name: 'Nuovo testo da accettare (TEST).' })).not.toBeChecked();
    expect(screen.queryByText('SPID è personale.')).toBeNull();
    press('Preferisco entrare io');
    await title('Manca solo il tuo accesso');
  });

  it.each([
    ['its flag is off', { agentSpidAccess: false }, {}],
    ['the server is not ready', {}, { spidReady: false }],
  ])('does not speak of leaving SPID to CasaZen when %s', async (_, flags, more) => {
    sites({ sites: [VENETO_SITE], ...more });
    panel({ connectionId: VENETO_CONNECTED.id }, flags);
    await title('Manca solo il tuo accesso');
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.queryByText(/Pensaci tu/)).toBeNull();
  });
});

describe('a site that stopped', () => {
  it('takes the new password and starts again from there', async () => {
    api.portals.get.mockResolvedValue(EMILIA_REJECTED);
    api.portals.update.mockResolvedValue(EMILIA_TESTING);
    panel({ connectionId: EMILIA_REJECTED.id });
    await title('Il sito non accetta più la password');
    expect(screen.getByRole('alert')).toHaveTextContent("Mi sono fermato per non bloccare l'accesso.");
    expect(screen.getByRole('alert')).toHaveTextContent('Scrivi quella nuova e riprendo da qui.');
    await expectNoAxeViolations(screen.getByTestId('agent-portal'));
    write('Nuova password', SECRET);
    api.portals.get.mockResolvedValue(EMILIA_CONNECTED);
    press('Riprendi');
    await title('Collegamento riuscito');
    expect(api.portals.update).toHaveBeenCalledWith(EMILIA_REJECTED.id, { password: SECRET });
    expectNowhere(SECRET);
  });

  it.each([
    ['portal.code_rejected', 'Il sito non ha accettato il codice'],
    ['portal.account_locked', "Il sito ha bloccato l'accesso"],
  ])('says the right reason for %s', async (lastErrorCode, text) => {
    api.portals.get.mockResolvedValue({ ...EMILIA_REJECTED, lastErrorCode });
    panel({ connectionId: EMILIA_REJECTED.id });
    expect(await title(text)).toBeVisible();
  });

  it('tries again when the site was down', async () => {
    api.portals.get.mockResolvedValue(EMILIA_DOWN);
    api.portals.test.mockResolvedValue(EMILIA_TESTING);
    panel({ connectionId: EMILIA_DOWN.id });
    expect(await screen.findByText('Il sito non risponde.')).toBeVisible();
    api.portals.get.mockResolvedValue(EMILIA_CONNECTED);
    press('Riprova');
    await title('Collegamento riuscito');
  });

  it('says when it is no longer there, and when it cannot be read', async () => {
    api.portals.get.mockRejectedValue(refusal('portal_not_found', '', 404));
    panel({ connectionId: EMILIA_DOWN.id });
    expect(await screen.findByText('Questo sito non è più collegato.')).toBeVisible();
    cleanup();
    api.portals.get.mockRejectedValue(refusal('x', '', 503));
    panel({ connectionId: EMILIA_DOWN.id });
    expect(await screen.findByTestId('agent-portal-error')).toBeVisible();
  });
});

describe('«Siti collegati»', () => {
  const card = () => screen.findByTestId('agent-sites');

  it('lists the sites with their state in the rules, and opens one', async () => {
    api.portals.list.mockResolvedValue([EMILIA_CONNECTED, EMILIA_WAITS_OFFICE, { ...EMILIA_REJECTED, id: 'other' }].map((portal, index) => ({ ...portal, id: `portal-${index}` })));
    show(<RulesTab />);
    const list = within(await card());
    expect(await list.findByText('4 case')).toBeVisible();
    expect(list.getByText('Collegato')).toBeVisible();
    expect(list.getByText("Aspetta la password dall'ufficio")).toBeVisible();
    expect(list.getByText('Fermo')).toBeVisible();
    fireEvent.click(list.getAllByRole('button', { name: `Vedi ${EMILIA_SITE.name}` })[0]);
    expect(useAgentsStore.getState().panel).toEqual({ kind: 'portal', connectionId: 'portal-0', details: true });
    fireEvent.click(list.getByTestId('agent-sites-connect'));
    expect(useAgentsStore.getState().panel).toEqual({ kind: 'portal' });
    await expectNoAxeViolations(screen.getByTestId('agent-sites'));
  });

  it('goes along with the trial, with the panel closed or open over it', async () => {
    api.portals.list.mockResolvedValueOnce([EMILIA_TESTING]).mockResolvedValue([EMILIA_CONNECTED]);
    show(<RulesTab />);
    const list = within(await card());
    expect(await list.findByText('In prova')).toBeVisible();
    expect(await list.findByText('Collegato', undefined, { timeout: 4000 })).toBeVisible();
    cleanup();

    api.portals.list.mockResolvedValue([EMILIA_REJECTED]);
    let arrives: (portal: AgentPortal) => void = () => undefined;
    api.portals.get.mockReturnValue(new Promise((resolve) => { arrives = resolve; }));
    show(<><RulesTab /><PortalPanel connectionId={EMILIA_CONNECTED.id} details onClose={close} /></>);
    const under = within(await screen.findByTestId('agent-sites'));
    await under.findByText('Fermo');
    await act(async () => arrives(EMILIA_CONNECTED));
    expect(await under.findByText('Collegato')).toBeInTheDocument();
  });

  it('says when there is none, and when they cannot be read', async () => {
    show(<RulesTab />);
    expect(await screen.findByText('Nessun sito collegato.')).toBeVisible();
    cleanup();
    api.portals.list.mockRejectedValue(refusal('x', '', 503));
    show(<RulesTab />);
    expect(await screen.findByTestId('agent-sites-error')).toBeVisible();
  });

  it('opens the site of a notification once, and cleans the address', async () => {
    show(<RulesTab />, {}, '/app/settings/operations/agents?tab=rules&site=portal-9');
    await waitFor(() => expect(useAgentsStore.getState().panel).toEqual({ kind: 'portal', connectionId: 'portal-9' }));
    await waitFor(() => expect(screen.getByTestId('address')).not.toHaveTextContent('site='));
    expect(screen.getByTestId('address')).toHaveTextContent('/app/settings/operations/agents?tab=rules');
  });

  it('leaves no trace with the flag off', async () => {
    asks(runAsking(VENETO_CONNECTED.id));
    show(<><RulesTab /><AgentsOverlay /></>, { agentBrowser: false });
    await screen.findByTestId('agent-rules');
    expect(screen.queryByTestId('agent-sites')).toBeNull();
    act(() => useAgentsStore.getState().open({ kind: 'portal' }));
    expect(screen.queryByTestId('agent-portal')).toBeNull();
    expect(api.portals.list).not.toHaveBeenCalled();
    expect(document.body).not.toHaveTextContent(/Siti collegati|SPID/);
  });

  it('shows who goes in, what it may do and every access', async () => {
    api.portals.get.mockResolvedValue(EMILIA_CONNECTED);
    api.portals.update.mockResolvedValue(EMILIA_CONNECTED);
    panel({ connectionId: EMILIA_CONNECTED.id, details: true });
    const details = within(await screen.findByTestId('agent-portal-details'));
    expect(details.getByText('Nome utente e password')).toBeVisible();
    expect(await details.findByText('Letti gli invii di novembre')).toBeVisible();
    expect(details.getByText('Il sito ha rifiutato la password')).toBeVisible();
    fireEvent.click(details.getByRole('checkbox', { name: 'Invii ISTAT' }));
    await waitFor(() => expect(api.portals.update).toHaveBeenCalledWith(EMILIA_CONNECTED.id, { allowedOperations: [] }));
    await waitFor(() => expect(details.getByLabelText('Chi risponde al posto tuo')).toBeEnabled());
    fireEvent.change(details.getByLabelText('Chi risponde al posto tuo'), { target: { value: 'auth0|anna-test' } });
    await waitFor(() => expect(api.portals.update).toHaveBeenCalledWith(EMILIA_CONNECTED.id, { delegateUserId: 'auth0|anna-test' }));
    await expectNoAxeViolations(screen.getByTestId('agent-portal'));
  });

  it('has an answer also when the accesses are none or cannot be read', async () => {
    api.portals.get.mockResolvedValue(EMILIA_CONNECTED);
    api.portals.accesses.mockResolvedValue([]);
    panel({ connectionId: EMILIA_CONNECTED.id, details: true });
    expect(await screen.findByText(/CasaZen non è ancora entrata/)).toBeVisible();
    cleanup();
    api.portals.accesses.mockRejectedValue(refusal('x', '', 503));
    panel({ connectionId: EMILIA_CONNECTED.id, details: true });
    expect(await screen.findByTestId('agent-portal-history-error')).toBeVisible();
  });

  it('adds the homes that came later', async () => {
    api.portals.get.mockResolvedValue({ ...EMILIA_CONNECTED, propertyIds: HOMES_EMILIA.slice(0, 3).map(({ id }) => id) });
    api.portals.update.mockResolvedValue(EMILIA_CONNECTED);
    panel({ connectionId: EMILIA_CONNECTED.id, details: true });
    expect(await screen.findByText("C'è 1 casa nuova per questo sito")).toBeVisible();
    press('Aggiungi');
    await waitFor(() => expect(api.portals.update).toHaveBeenCalledWith(EMILIA_CONNECTED.id, { propertyIds: HOMES_EMILIA.map(({ id }) => id) }));
  });

  it('stops only after a confirmation, then can be connected again or taken away', async () => {
    api.portals.get.mockResolvedValue(EMILIA_CONNECTED);
    api.portals.revoke.mockResolvedValue(EMILIA_CLOSED);
    panel({ connectionId: EMILIA_CONNECTED.id, details: true });
    fireEvent.click(await screen.findByTestId('agent-portal-stop'));
    const dialog = await screen.findByRole('dialog', { name: /Smettere di usare/ });
    expect(dialog).toHaveTextContent('cancella subito password e accesso');
    expect(api.portals.revoke).not.toHaveBeenCalled();
    api.portals.get.mockResolvedValue(EMILIA_CLOSED);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Smetti' }));
    expect(await screen.findByText('Questo collegamento è chiuso')).toBeVisible();
    expect(api.portals.revoke).toHaveBeenCalledWith(EMILIA_CONNECTED.id);
    api.portals.remove.mockResolvedValue(undefined);
    press("Togli dall'elenco");
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(api.portals.remove).toHaveBeenCalledWith(EMILIA_CONNECTED.id);
  });

  it('gives SPID back to its owner, and nobody else can change it', async () => {
    homes.data = HOMES_VENETO;
    sites({ sites: [VENETO_SITE] });
    api.portals.get.mockResolvedValue(VENETO_SPID);
    api.portals.stopSpid.mockResolvedValue(VENETO_CONNECTED);
    panel({ connectionId: VENETO_SPID.id, details: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Preferisco entrare io' }));
    await waitFor(() => expect(api.portals.stopSpid).toHaveBeenCalledWith(VENETO_SPID.id));
    cleanup();

    api.portals.get.mockResolvedValue(VENETO_SPID_OF_ANNA);
    panel({ connectionId: VENETO_SPID.id });
    expect(await screen.findByText(/Lo SPID è di Anna \(TEST\)/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Preferisco entrare io' })).toBeNull();
    expect(screen.getByTestId('agent-portal-stop')).toBeVisible();
    screen.getAllByRole('checkbox').forEach((box) => expect(box).toBeDisabled());
  });

  it('only shows it to who cannot change the agents', async () => {
    workspace.value = { contexts, hasPermission: (_: string, permission: string) => permission === 'agents.read' };
    api.portals.get.mockResolvedValue(EMILIA_REJECTED);
    panel({ connectionId: EMILIA_REJECTED.id });
    expect(await screen.findByTestId('agent-portal-details')).toBeVisible();
    expect(screen.queryByTestId('agent-portal-stop')).toBeNull();
    expect(screen.queryByLabelText('Nuova password')).toBeNull();
  });
});

describe('a question that waits for an access', () => {
  const run = runAsking(VENETO_CONNECTED.id) as AskingRun;

  it('opens the panel of the site from the list, the job and the Cruscotto, and is never answered with «Entra»', async () => {
    expect(isAsking(run)).toBe(true);
    asks(run);
    show(<><QuestionCard run={run} place="run" canAnswer /><TodayAgents /></>);
    fireEvent.click(screen.getByTestId('agent-answer-enter'));
    expect(useAgentsStore.getState().panel).toEqual({ kind: 'portal', connectionId: VENETO_CONNECTED.id });
    act(() => useAgentsStore.getState().close());
    fireEvent.click(await screen.findByRole('button', { name: 'Rispondi' }));
    expect(useAgentsStore.getState().panel).toEqual({ kind: 'portal', connectionId: VENETO_CONNECTED.id });
    expect(api.runs.answer).not.toHaveBeenCalled();
    expect(screen.queryByTestId('agent-other-amount')).toBeNull();
  });

  it('offers only to wait when the sites are off', () => {
    show(<QuestionCard run={run} place="run" canAnswer />, { agentBrowser: false });
    expect(screen.queryByTestId('agent-answer-enter')).toBeNull();
    expect(screen.getByTestId('agent-answer-later')).toBeVisible();
  });

  it('opens over any page', async () => {
    const portal: AgentPortal = EMILIA_REJECTED;
    api.portals.get.mockResolvedValue(portal);
    show(<AgentsOverlay />);
    act(() => useAgentsStore.getState().open({ kind: 'portal', connectionId: portal.id }));
    await title('Il sito non accetta più la password');
  });
});
