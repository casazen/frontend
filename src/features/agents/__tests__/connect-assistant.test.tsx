import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { agentsApi } from '@/api/agents.api';
import i18n from '@/i18n/config';
import { useUiStore } from '@/store/ui-store';
import { expectNoAxeViolations } from '@/test/axe';
import type { AgentAssistantLink } from '@/types/agents.types';
import { ConnectAssistantPage } from '../assistant/connect-assistant-page';

const { workspace } = vi.hoisted(() => ({ workspace: { approves: true } }));

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ contexts: [], hasPermission: (_context: string, permission: string) => permission === 'approval.decide' && workspace.approves }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/agents.api', () => ({ agentsApi: { assistant: { get: vi.fn(), allow: vi.fn() } } }));

const api = vi.mocked(agentsApi, { deep: true }).assistant;
const URL = 'https://api.example.com/mcp';
const ON: AgentAssistantLink = { available: true, url: URL, canAct: false, allowed: true, canManage: false, reasonCode: null };
const ORG_OFF: AgentAssistantLink = { ...ON, available: false, url: null, allowed: false, reasonCode: 'org_off' };
const failure = (status: number) => new AxiosError('', undefined, undefined, undefined, { status, data: {}, statusText: '', headers: {}, config: {} as never });

function show(link?: AgentAssistantLink) {
  if (link) api.get.mockResolvedValue(link);
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><ConnectAssistantPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

const next = () => fireEvent.click(screen.getByTestId('assistant-next'));

beforeEach(async () => {
  await i18n.changeLanguage('it');
  workspace.approves = true;
  useUiStore.setState({ openWizards: 0 });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('connecting an assistant', () => {
  it('takes one step at a time, from the choice to the first question', async () => {
    const { container } = show(ON);
    const steps = await screen.findByTestId('assistant-steps');
    expect(within(steps).getByRole('radio', { name: 'Claude' })).toBeChecked();
    expect(screen.queryByTestId('assistant-address')).toBeNull();
    expect(useUiStore.getState().openWizards).toBe(1);
    await expectNoAxeViolations(container);

    next();
    expect(screen.getByRole('heading', { name: "Copia l'indirizzo e incollalo in Claude" })).toHaveFocus();
    expect(screen.getByTestId('assistant-address')).toHaveValue(URL);
    expect(screen.getByRole('link', { name: /Connettori di Claude/ })).toHaveAttribute('href', 'https://claude.ai/customize/connectors');
    expect(screen.getByRole('link', { name: /guida di Claude/ })).toHaveAttribute('href', expect.stringMatching(/^https:\/\/support\.claude\.com\/it\//));
    await expectNoAxeViolations(container);

    next();
    expect(screen.getByRole('heading', { name: 'Accedi con CasaZen' })).toHaveFocus();
    expect(screen.getByTestId('assistant-steps')).toHaveTextContent('Entra con la stessa email che usi qui.');
    fireEvent.click(screen.getByRole('button', { name: 'Indietro' }));
    expect(screen.getByTestId('assistant-address')).toBeVisible();
    next();
    next();
    expect(screen.getByRole('heading', { name: 'Ora chiedi al tuo assistente' })).toHaveFocus();
    expect(useUiStore.getState().openWizards).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Rivedi i passi' }));
    expect(screen.getByRole('heading', { name: 'Quale assistente usi?' })).toHaveFocus();
  });

  it('gives the steps of the assistant that was chosen, in the language of the app', async () => {
    await i18n.changeLanguage('en');
    show(ON);
    fireEvent.click(await screen.findByRole('radio', { name: /ChatGPT/ }));
    next();
    const steps = screen.getByTestId('assistant-steps');
    expect(steps).toHaveTextContent('Confirm and press Create as a plugin.');
    expect(steps).not.toHaveTextContent('Add custom connector');
    expect(screen.getByRole('link', { name: /ChatGPT guide/ })).toHaveAttribute('href', expect.stringMatching(/^https:\/\/help\.openai\.com\/en\//));
    for (const link of within(steps).getAllByRole('link')) {
      expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
      expect(link).toHaveAccessibleName(expect.stringContaining('(opens in a new tab)'));
    }
  });

  it('copies the address', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    show(ON);
    await screen.findByTestId('assistant-steps');
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Copia indirizzo' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Copiato.'));
    expect(writeText).toHaveBeenCalledWith(URL);
    vi.unstubAllGlobals();
  });

  it('says whether it only reads or can ask for actions, and who confirms them', async () => {
    const reads = show(ON);
    const can = await screen.findByTestId('assistant-can');
    expect(can).toHaveTextContent('Solo lettura');
    expect(can).toHaveTextContent('Non cambia niente in CasaZen.');
    expect(can).toHaveTextContent('Non riceve contatti, documenti, IBAN e codici di accesso.');
    expect(within(can).queryByRole('link')).toBeNull();
    expect(screen.getByTestId('assistant-disconnect')).toHaveTextContent('premi «Scollega»');
    reads.unmount();

    const acts = show({ ...ON, canAct: true });
    expect(await screen.findByTestId('assistant-can')).toHaveTextContent('Può chiedere azioni');
    expect(screen.getByRole('link', { name: 'Da approvare' })).toHaveAttribute('href', '/app/short-rent/approval-queue');
    acts.unmount();

    workspace.approves = false;
    show({ ...ON, canAct: true });
    expect(await screen.findByTestId('assistant-can')).toHaveTextContent('finché chi approva non la conferma in Da approvare');
    expect(screen.queryByRole('link', { name: 'Da approvare' })).toBeNull();
  });
});

describe('the choice of the administrator', () => {
  it('starts off: the steps come only after a yes that says what leaves CasaZen', async () => {
    api.allow.mockResolvedValue({ ...ON, canManage: true });
    const { container } = show({ ...ORG_OFF, canManage: true });
    const allow = await screen.findByRole('switch', { name: /^Permetti di collegare Claude o ChatGPT/ });
    expect(allow).not.toBeChecked();
    expect(allow).toHaveAccessibleDescription(expect.stringContaining('compresi i nomi degli ospiti, esce da CasaZen'));
    expect(screen.queryByTestId('assistant-steps')).toBeNull();
    expect(screen.queryByText('Solo lettura')).toBeNull();
    expect(screen.getByTestId('assistant-before')).toHaveTextContent('non parte niente senza una conferma in Da approvare');
    await expectNoAxeViolations(container);

    fireEvent.click(allow);
    const dialog = await screen.findByRole('dialog', { name: 'Permettere di collegare Claude o ChatGPT?' });
    expect(api.allow).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Annulla' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.allow).not.toHaveBeenCalled();

    fireEvent.click(allow);
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Permetti' }));
    expect(await screen.findByTestId('assistant-steps')).toBeVisible();
    expect(api.allow).toHaveBeenCalledWith(true);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('switch')).toBeChecked();
  });

  it('is taken back at once, and the steps go with it', async () => {
    api.allow.mockResolvedValue({ ...ORG_OFF, canManage: true });
    show({ ...ON, canManage: true });
    const allow = await screen.findByRole('switch');
    expect(allow).toHaveAccessibleDescription(expect.stringContaining('smettono subito di leggere'));
    fireEvent.click(allow);
    await waitFor(() => expect(screen.queryByTestId('assistant-steps')).toBeNull());
    expect(api.allow).toHaveBeenCalledWith(false);
    expect(screen.getByRole('switch')).not.toBeChecked();
    expect(toast.success).toHaveBeenCalledWith('Spento. Gli assistenti collegati non leggono più niente.');
  });

  it('leaves everything as it was when it cannot be saved', async () => {
    api.allow.mockRejectedValue(failure(500));
    show({ ...ON, canManage: true });
    fireEvent.click(await screen.findByRole('switch'));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getByRole('switch')).toBeChecked();
    expect(screen.getByTestId('assistant-steps')).toBeVisible();
  });

  it('is not for a colleague, who reads whom to ask', async () => {
    const off = show(ORG_OFF);
    expect(await screen.findByTestId('assistant-org-off')).toHaveTextContent('Lo attiva un amministratore');
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByTestId('assistant-steps')).toBeNull();
    off.unmount();
    show(ON);
    expect(await screen.findByTestId('assistant-steps')).toBeVisible();
    expect(screen.queryByRole('switch')).toBeNull();
  });
});

describe('when there is no address yet', () => {
  it.each([
    ['off', 'assistant-off', 'Non è ancora attivo'],
    ['not_configured', 'assistant-not-configured', "L'indirizzo non è ancora pronto"],
  ] as const)('%s says so without steps or a switch, to the administrator too', async (reasonCode, testId, title) => {
    show({ ...ORG_OFF, canManage: true, reasonCode });
    expect(within(await screen.findByTestId(testId)).getByRole('heading', { name: title })).toBeVisible();
    expect(screen.queryByTestId('assistant-steps')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('looks again on request, after an error too', async () => {
    api.get.mockRejectedValueOnce(failure(503)).mockResolvedValueOnce({ ...ORG_OFF, reasonCode: 'not_configured' }).mockResolvedValue(ON);
    show();
    fireEvent.click(within(await screen.findByTestId('assistant-error')).getByRole('button', { name: 'Riprova' }));
    fireEvent.click(within(await screen.findByTestId('assistant-not-configured')).getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByTestId('assistant-steps')).toBeVisible();
  });
});
