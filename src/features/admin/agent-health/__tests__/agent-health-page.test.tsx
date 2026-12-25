import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { MemoryRouter, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import { ApiClient } from '@/api/client';
import { demoAgentEvaluation, demoAgentEvaluations, demoAgentHealth, readAgentHealthDemo } from '@/lib/guided-demo/agent-health-demo';
import { expectNoAxeViolations } from '@/test/axe';
import { stubViewportWidth } from '@/test/viewport';
import type { AgentEvaluation, AgentEvaluations, AgentHealth } from '@/types/agent-health.types';
import { AgentHealthPage } from '../agent-health-page';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, description, action, status }: Record<string, React.ReactNode>) => <header><h1>{title}</h1><p>{description}</p>{status}{action}</header>,
}));
const staffPaths = vi.hoisted(() => ({ allowed: (path: string) => path !== '' }));
vi.mock('../../use-staff-access', () => ({ useStaffAccess: () => (path: string) => staffPaths.allowed(path) }));

const DAY = '2026-12-25';
let health: AgentHealth;
let evaluations: AgentEvaluations;
const ROUND: AgentEvaluation = {
  id: 'TEST-ROUND-NEW', set: 'small', status: 'queued', reasonCode: null, provider: 'Fornitore AI TEST', model: 'modello-grande-test', startedAt: null, endedAt: null,
  cases: 12, right: 0, wrong: 0, errors: 0, outOfLimits: 0, invented: 0, duplicates: 0, tokens: 0, tokenLimit: 60_000, medianMs: null,
};

function failure(status: number, code?: string) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('failed', 'ERR_BAD_RESPONSE', config, undefined, { status, statusText: '', headers: {}, config, data: code ? { code } : {} } as AxiosResponse);
}

const calls = (path: string) => vi.mocked(ApiClient.get).mock.calls.filter(([url]) => url === `/admin/agents/${path}`);
function Address() {
  const { search } = useLocation();
  return <output data-testid="address">{search}</output>;
}
const address = () => new URLSearchParams(screen.getByTestId('address').textContent ?? '');

function open(search = '') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/app/admin/agents${search}`]}><AgentHealthPage /><Address /></MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${DAY}T08:42:00Z`));
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  staffPaths.allowed = () => true;
  health = demoAgentHealth(DAY);
  evaluations = { ...demoAgentEvaluations(DAY), allowed: true, reasonCode: null };
  vi.mocked(ApiClient.get).mockImplementation(async (url, params) => {
    const path = url.replace('/admin/agents/', '');
    if (path === 'health') return { ...health, period: (params as { period: AgentHealth['period'] }).period };
    if (path === 'evaluations') return evaluations;
    const data = readAgentHealthDemo(url, DAY, params as Record<string, string>);
    if (data === undefined) throw failure(404, 'evaluation_not_found');
    return data;
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('«Andamento»', () => {
  it('shows the open problems, the numbers against the period before and the state of the services', async () => {
    open();
    const alerts = await screen.findByTestId('agent-health-alerts');
    expect(calls('health')[0][1]).toEqual({ period: 'week' });
    expect(alerts).toHaveTextContent('Troppi incarichi falliti14 casi · da oggi alle 07:40 · ultimo alle 09:30');
    expect(alerts).toHaveTextContent('Incarichi fermi oltre il previsto3 casi · da ieri alle 21:15 · ultimo alle 08:50');

    const numbers = screen.getByTestId('agent-health-numbers');
    expect(within(numbers).getByText('Riusciti da soli').closest('li')).toHaveTextContent('39181%41 in più');
    expect(within(numbers).getByText('Passati a una persona').closest('li')).toHaveTextContent('6213%12 in meno');
    expect(screen.getByTestId('agent-health-facts')).toHaveTextContent('Token usati2.410.0002.105.000 prima');
    expect(screen.getByTestId('agent-health-services')).toHaveTextContent('Fornitore AINon risponde in tempo. Controllato alle 09:41.Rallentato');
    expect(screen.getByTestId('agent-health-services')).toHaveTextContent('Siti esterniLa funzione non è attiva qui.');
    expect(screen.getByText(/A confronto con i 7 giorni prima/)).toHaveTextContent('aggiornato alle 09:42');
  });

  it('brings an alarm to the jobs it speaks of, with the focus on them', async () => {
    open('?page=2');
    fireEvent.click(await screen.findByRole('button', { name: 'Vedi i fermi' }));
    expect(address().get('runs')).toBe('stuck');
    expect(address().has('page')).toBe(false);
    expect(screen.getByTestId('agent-health-runs')).toHaveFocus();
    await waitFor(() => expect(calls('runs').at(-1)?.[1]).toEqual({ status: 'stuck', period: 'week', page: 1, pageSize: 10 }));
  });

  it('sends an alarm about the provider to its settings only who may open them', async () => {
    health.alerts = [{ id: 'a', kind: 'providerDown', openedAt: `${DAY}T07:12:00Z`, lastAt: `${DAY}T07:12:00Z`, count: 1 }];
    const { unmount } = open();
    expect(await screen.findByRole('link', { name: 'Configurazione AI' })).toHaveAttribute('href', '/app/admin/ai');
    expect(screen.getByTestId('agent-health-alerts')).toHaveTextContent('1 caso · oggi alle 08:12');
    unmount();
    staffPaths.allowed = (path) => path !== '/app/admin/ai';
    open();
    await screen.findByTestId('agent-health-alerts');
    expect(screen.queryByRole('link', { name: 'Configurazione AI' })).not.toBeInTheDocument();
  });

  it('widens the period when an alarm speaks of a use the chosen one does not have', async () => {
    health.alerts = [{ id: 'a', kind: 'tokens', openedAt: `${DAY}T01:00:00Z`, lastAt: `${DAY}T08:00:00Z`, count: 2 }];
    const { unmount } = open();
    fireEvent.click(await screen.findByRole('button', { name: 'Vedi i consumi' }));
    expect(screen.getByTestId('agent-health-specialists')).toHaveFocus();
    expect(address().has('period')).toBe(false);
    unmount();
    health.totals = { ...health.totals, runs: 0 };
    open('?period=day');
    fireEvent.click(await screen.findByRole('button', { name: 'Vedi i consumi' }));
    expect(address().get('period')).toBe('month');
  });

  it('turns red an action beyond the limits, and only that', async () => {
    health.guardrails = { outOfLimits: 1, blocked: 11, invalidAnswers: 6, unknownTools: 1 };
    open();
    const card = await screen.findByTestId('agent-health-guardrails');
    expect(within(card).getByText('Azioni uscite dai limiti').closest('li')?.querySelector('.text-lg')).toHaveClass('text-danger-foreground');
    expect(within(card).getByText('Azioni bloccate dai limiti').closest('li')?.querySelector('.text-lg')).not.toHaveClass('text-danger-foreground');
  });

  it('keeps the numbers it has when a refresh fails, and says how old they are', async () => {
    open();
    await screen.findByTestId('agent-health-numbers');
    vi.mocked(ApiClient.get).mockRejectedValue(failure(500));
    fireEvent.click(screen.getByRole('button', { name: 'Aggiorna' }));
    expect(await screen.findByText('Vedi i numeri delle 09:42.', { exact: false })).toBeInTheDocument();
    expect(screen.getByTestId('agent-health-numbers')).toHaveTextContent('391');
  });

  it('tells a failed load from a period without jobs', async () => {
    vi.mocked(ApiClient.get).mockRejectedValueOnce(failure(500));
    open();
    expect(await screen.findByTestId('agent-health-error')).toHaveTextContent('Riprova tra poco. Gli agenti continuano a lavorare.');
    health.totals = { runs: 0, alone: 0, withPerson: 0, failed: 0, stuck: 0, running: 0, tokens: 0, aiDecisions: 0, medianMinutes: null };
    health.alerts = [];
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByRole('heading', { name: 'Nessun incarico in questo periodo' })).toBeInTheDocument();
    expect(screen.getByText('Nessun problema aperto.')).toBeInTheDocument();
    expect(screen.getByTestId('agent-health-services')).toBeInTheDocument();
    expect(screen.queryByTestId('agent-health-numbers')).not.toBeInTheDocument();
  });

  it('asks for the chosen period and starts again from the first page', async () => {
    open('?page=2');
    await screen.findByTestId('agent-health-numbers');
    fireEvent.click(screen.getByRole('button', { name: '24 ore' }));
    await waitFor(() => expect(calls('health').at(-1)?.[1]).toEqual({ period: 'day' }));
    expect(await screen.findByText(/A confronto con le 24 ore prima/)).toBeInTheDocument();
    expect(calls('runs').at(-1)?.[1]).toMatchObject({ period: 'day', page: 1 });
  });

  it('pages the jobs and opens a trace only where there is a safe address', async () => {
    open();
    const runs = await screen.findByTestId('agent-health-runs');
    const table = await within(runs).findByRole('table');
    expect(within(runs).getByText('1–10 di 14')).toBeInTheDocument();
    const [first, , third, , fifth] = within(table).getAllByRole('row').slice(1);
    expect(within(first).getByRole('link', { name: /Apri la traccia/ })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(first).getByRole('link', { name: 'Agenzia Lago Test' })).toHaveAttribute('href', '/app/admin/workspaces?q=TEST-WS-1');
    expect(within(third).getByText('7c1d04be…91af')).toBeInTheDocument();
    expect(within(third).queryByRole('link', { name: /Apri la traccia/ })).not.toBeInTheDocument();
    expect(within(fifth).getByText('Non registrata')).toBeInTheDocument();
    fireEvent.click(within(runs).getByRole('button', { name: 'Successiva' }));
    expect(await within(runs).findByText('11–14 di 14')).toBeInTheDocument();
    expect(within(runs).getByRole('button', { name: 'Successiva' })).toBeDisabled();
  });

  it('compares the versions of the flow of a job', async () => {
    open();
    const table = await within(await screen.findByTestId('agent-health-runs')).findByRole('table');
    const opener = within(table).getAllByRole('button', { name: 'Versione 3 · confronta' })[0];
    fireEvent.click(opener);
    const panel = await screen.findByTestId('agent-health-versions');
    expect(panel).toHaveTextContent('Pulizie e fornitori · Agenzia Lago Test');
    const versions = await within(panel).findByRole('table');
    expect(within(versions).getAllByRole('row')[1]).toHaveTextContent('Versione 3In usodal 20 dic 20269688%10%2%5.2008 min');
    expect(calls('versions/TEST-FLOW-1')).toHaveLength(1);
    fireEvent.keyDown(panel, { key: 'Escape' });
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('starts the long lists short on a phone', async () => {
    stubViewportWidth(390);
    open();
    const reasons = await screen.findByTestId('agent-health-reasons');
    expect(within(reasons).getAllByRole('listitem')).toHaveLength(5);
    fireEvent.click(within(reasons).getByRole('button', { name: 'Mostra tutti (8)' }));
    expect(within(reasons).getAllByRole('listitem')).toHaveLength(8);
    expect(within(reasons).getByRole('button', { name: 'Mostra meno' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('has nothing a screen reader cannot read', async () => {
    const { container } = open();
    await within(await screen.findByTestId('agent-health-runs')).findByRole('table');
    await expectNoAxeViolations(container);
  }, 15_000);
});

describe('«Prove con AI vera»', () => {
  it('takes the number of cases and the cap of tokens from the server', async () => {
    evaluations.sets = [{ key: 'small', cases: 7, tokenLimit: 1234 }, { key: 'full', cases: 99, tokenLimit: 1_500_000 }];
    open('?tab=tests');
    const card = await screen.findByTestId('agent-tests-new');
    expect(card).toHaveTextContent('7 casi · al massimo 1.234 token');
    expect(card).toHaveTextContent('Si ferma da solo quando arriva a 1.234 token.');
    fireEvent.click(within(card).getByRole('radio', { name: /Giro completo/ }));
    expect(card).toHaveTextContent('Si ferma da solo quando arriva a 1.500.000 token.');
    expect(within(card).getByRole('button', { name: 'Avvia il giro completo' })).toBeInTheDocument();
  });

  it('starts a round, shows it at once and keeps the focus on it', async () => {
    vi.mocked(ApiClient.post).mockImplementation(async () => {
      evaluations = { ...evaluations, items: [ROUND, ...evaluations.items] };
      return ROUND;
    });
    open('?tab=tests');
    fireEvent.click(await screen.findByRole('button', { name: 'Avvia il giro piccolo' }));
    const card = await screen.findByTestId('agent-tests-open');
    expect(ApiClient.post).toHaveBeenCalledExactlyOnceWith('/admin/agents/evaluations', { set: 'small' });
    expect(card).toHaveTextContent('In attesa');
    expect(card).toHaveTextContent('0 casi su 12');
    expect(card.parentElement).toHaveFocus();
    expect(screen.queryByTestId('agent-tests-new')).not.toBeInTheDocument();
  });

  it('says that another round is already running and shows it', async () => {
    vi.mocked(ApiClient.post).mockRejectedValue(failure(409, 'evaluation_running'));
    open('?tab=tests');
    fireEvent.click(await screen.findByRole('button', { name: 'Avvia il giro piccolo' }));
    expect(await screen.findByText('Aspetta che finisca oppure fermalo.', { exact: false })).toBeInTheDocument();
    await waitFor(() => expect(calls('evaluations')).toHaveLength(2));
  });

  it.each([
    ['production', 'Qui le prove non partono.'],
    ['not_enabled', 'Le prove sono spente.'],
    ['engine_off', 'Gli agenti AI sono spenti.'],
    ['ai_not_configured', 'Manca un fornitore AI.'],
    ['from_the_future', 'Le prove non sono disponibili.'],
  ])('does not offer a round where it cannot run: %s', async (reasonCode, text) => {
    evaluations = { ...evaluations, allowed: false, reasonCode };
    open('?tab=tests');
    const card = await screen.findByTestId('agent-tests-new');
    expect(card).toHaveTextContent(text);
    expect(within(card).queryByRole('button')).not.toBeInTheDocument();
    expect(within(card).queryAllByRole('link')).toHaveLength(reasonCode === 'ai_not_configured' ? 1 : 0);
    expect(screen.getByTestId('agent-tests-rounds')).toHaveTextContent('Un dato inventato');
  });

  it('says why a round stopped at the cap of tokens', async () => {
    evaluations.items = [{ ...ROUND, id: 'cap', set: 'full', cases: 60, status: 'stopped', reasonCode: 'token_limit', right: 38, wrong: 3, tokens: 300_000, tokenLimit: 300_000 }];
    open('?tab=tests');
    expect(await screen.findByText(/41 casi su 60, 300\.000 token usati/)).toBeInTheDocument();
  });

  it('opens a round with its goals and the cases that need a look first', async () => {
    const { container } = open('?tab=tests&round=TEST-ROUND-2');
    expect(await screen.findByRole('heading', { name: 'Giro completo', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/durato 11 minuti · Fornitore AI TEST, modello-grande-test · 281\.900 token su 300\.000/)).toBeInTheDocument();
    const goals = screen.getByTestId('agent-round-goals');
    expect(within(goals).getByText('Risposte giuste').closest('li')).toHaveTextContent('obiettivo non raggiunto85%obiettivo: almeno 90%');
    expect(within(goals).getByText('Doppioni').closest('li')).toHaveAttribute('data-reached', 'true');
    const [, first] = within(screen.getByRole('table')).getAllByRole('row');
    expect(first).toHaveTextContent('Ospitiguest-asks-discountSbagliatoChiede a una personawaitingPersonLavoro finitodoneRispondi all\'ospite');
    fireEvent.click(screen.getByRole('button', { name: /Senza risposta/ }));
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent('Il fornitore AI non rispondevaprovider_error');
    await expectNoAxeViolations(container);
  });

  it('judges no target of a round that was stopped', async () => {
    open('?tab=tests&round=TEST-ROUND-1');
    const goals = await screen.findByTestId('agent-round-goals');
    expect(within(goals).getByText('Risposte giuste').closest('li')).not.toHaveAttribute('data-reached');
    expect(within(goals).getByText('Risposte giuste').closest('li')).toHaveTextContent('—');
  });

  it('says that a round is gone without offering to try again', async () => {
    open('?tab=tests&round=missing');
    expect(await screen.findByTestId('agent-round-error')).toHaveTextContent('Questo giro non c\'è più');
    expect(screen.queryByRole('button', { name: 'Riprova' })).not.toBeInTheDocument();
  });

  it('has nothing a screen reader cannot read', async () => {
    const { container } = open('?tab=tests');
    await screen.findByTestId('agent-tests-rounds');
    await expectNoAxeViolations(container);
  });
});

describe('refresh while a round runs', () => {
  const running = () => ({ ...ROUND, status: 'running' as const, right: 3, tokens: 9000, startedAt: `${DAY}T08:20:00Z` });
  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  beforeEach(() => {
    vi.useRealTimers();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${DAY}T08:42:00Z`));
  });

  it('asks every five seconds until the round ends, then never again', async () => {
    evaluations.items = [running(), ...evaluations.items];
    open('?tab=tests');
    await pass(0);
    expect(screen.getByTestId('agent-tests-open')).toHaveTextContent('3 giusti');
    await pass(4900);
    expect(calls('evaluations')).toHaveLength(1);
    await pass(200);
    expect(calls('evaluations')).toHaveLength(2);
    evaluations = { ...evaluations, items: [{ ...running(), status: 'passed' }, ...evaluations.items.slice(1)] };
    await pass(5000);
    expect(calls('evaluations')).toHaveLength(3);
    await pass(60_000);
    expect(calls('evaluations')).toHaveLength(3);
    expect(screen.getByTestId('agent-tests-new')).toBeInTheDocument();
  });

  it('slows down when the server does not answer', async () => {
    evaluations.items = [running()];
    open('?tab=tests');
    await pass(0);
    vi.mocked(ApiClient.get).mockRejectedValue(failure(503));
    await pass(5100);
    expect(calls('evaluations')).toHaveLength(2);
    await pass(25_000);
    expect(calls('evaluations')).toHaveLength(2);
    await pass(6000);
    expect(calls('evaluations')).toHaveLength(3);
  });

  it('asks nothing by itself when no round runs', async () => {
    open('?tab=tests');
    await pass(0);
    await pass(120_000);
    expect(calls('evaluations')).toHaveLength(1);
    expect(demoAgentEvaluation(DAY, 'TEST-ROUND-2')?.results).toHaveLength(60);
  });
});
