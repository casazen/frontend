import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { bookingsApi } from '@/api/bookings.api';
import { messageHubApi } from '@/api/message-hub.api';
import { routinesApi } from '@/api/routines.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import type { AssistantRules } from '@/types/assistant-settings.types';
import type { ProposedAction, RoutineProposal } from '@/types';
import AutomationPanel from '../automation-panel';
import type { AutomationRequest } from '../automation-store';

const access = vi.hoisted(() => ({ ai: true, allowed: true }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => access.allowed }) }));
vi.mock('@/hooks/use-commercial-profile', async (original) => ({
  ...(await original<typeof import('@/hooks/use-commercial-profile')>()),
  useCommercialModule: () => access.ai,
}));
vi.mock('@/api/routines.api', () => ({
  routinesApi: { getAll: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), simulate: vi.fn(), setActive: vi.fn(), setTestMode: vi.fn(), draft: vi.fn(), propose: vi.fn(), getActionCatalog: vi.fn(), start: vi.fn() },
}));
vi.mock('@/features/onboarding/commercial-access', async (original) => ({
  ...(await original<typeof import('@/features/onboarding/commercial-access')>()), commercialRouteAllowed: () => access.ai,
}));
vi.mock('@/api/message-hub.api', () => ({ messageHubApi: { listTemplates: vi.fn(async () => []), createTemplate: vi.fn(), deleteTemplate: vi.fn() } }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: { search: vi.fn() } }));
const assistant = vi.hoisted(() => ({ rules: undefined as unknown, save: vi.fn() }));
vi.mock('@/queries/use-assistant-settings', () => ({
  useAssistantRules: () => ({ data: assistant.rules, isError: false, refetch: vi.fn() }),
  useSaveAssistantRules: () => ({ mutate: assistant.save, isPending: false, isError: false }),
}));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [{ id: 'p1', name: 'Villa Test' }, { id: 'p2', name: 'Torre Test' }] }) }));

const rules: AssistantRules = {
  enabled: false, tone: 'Friendly', languages: ['it'], signature: null, hoursFrom: null, hoursTo: null, allowedTopics: ['Parking'], forbiddenTopics: [],
  confidenceThreshold: 0.85, autoSend: false, instructionVersion: 3,
};

function open(request: AutomationRequest = {}, more: Partial<typeof DEFAULT_FEATURE_FLAGS> = {}) {
  const onClose = vi.fn();
  const flags = { ...DEFAULT_FEATURE_FLAGS, routines: true, dashboardPlanner: true, dashboardTodayCards: true, messageAssistant: true, assistantAutoSend: true, ...more };
  const view = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
        <MemoryRouter><AutomationPanel request={request} onClose={onClose} /></MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
  return { ...view, onClose };
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  access.ai = true;
  access.allowed = true;
  assistant.rules = rules;
  vi.mocked(routinesApi.getAll).mockResolvedValue([]);
  vi.mocked(routinesApi.create).mockResolvedValue({ id: 'new' } as never);
  vi.mocked(routinesApi.delete).mockResolvedValue(undefined as never);
  vi.mocked(routinesApi.simulate).mockResolvedValue({
    routineId: 'new', routineName: 'x', conditionsMatched: true, wouldExecute: true,
    actions: [{ index: 0, type: 'CreateCleaningRequest', wouldBlock: false, cleaning: { name: 'Pulizie Test' } as never }],
  });
  vi.mocked(bookingsApi.search).mockResolvedValue({ items: [{ id: 'b1', bookingCode: 'TEST-1', propertyName: 'Villa Test', checkInDate: '2026-12-20' }], totalCount: 1 } as never);
});

const next = () => fireEvent.click(screen.getByTestId('automation-next'));

describe('AutomationPanel', () => {
  it('lists what can be handed over, AI apart from CasaZen', async () => {
    open();
    expect(screen.getByTestId('automation-pick-replies')).toBeInTheDocument();
    expect(screen.getByTestId('automation-pick-custom')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('automation-pick-alloggiati'));
    fireEvent.change(screen.getByTestId('automation-property'), { target: { value: 'p2' } });
    expect(screen.getByRole('link', { name: 'Continua con questa casa' })).toHaveAttribute('href', expect.stringContaining('/app/short-rent/compliance/sender?property=p2'));
  });

  it('tries the cleaning on real bookings before it is switched on', async () => {
    open({ kind: 'cleaning' });
    await waitFor(() => expect(screen.getByTestId('automation-next')).toBeEnabled());
    next();
    expect(await screen.findByText('Chiederebbe la pulizia a Pulizie Test')).toBeInTheDocument();
    expect(routinesApi.create).toHaveBeenCalledWith(expect.objectContaining({ testMode: true, active: false }));
    expect(routinesApi.setActive).not.toHaveBeenCalled();
    next();
    fireEvent.click(screen.getByTestId('automation-activate'));
    expect(await screen.findByText('Da ora ci pensa l’AI')).toBeInTheDocument();
    expect(routinesApi.setTestMode).toHaveBeenCalledWith('new', false);
    expect(routinesApi.setActive).toHaveBeenCalledWith('new', true);
  });

  it.each([[true, 'Ha già cominciato da questa: pulizia richiesta.'], [false, 'La routine è attiva, ma questa pulizia non è partita: resta nel Cruscotto.']])(
    'starts from the cleaning of the card and says how it went (%s)', async (done, said) => {
      vi.mocked(routinesApi.start).mockResolvedValue({ done, outcome: 'x', code: null });
      open({ kind: 'cleaning', subjectId: 'b1', subject: 'Ospite Test' });
      await waitFor(() => expect(screen.getByTestId('automation-next')).toBeEnabled());
      next();
      await screen.findByTestId('automation-trial');
      next();
      expect(screen.getByLabelText('Comincia da questa: Ospite Test')).toBeChecked();
      fireEvent.click(screen.getByTestId('automation-activate'));
      expect(await screen.findByText(said)).toBeInTheDocument();
      expect(routinesApi.start).toHaveBeenCalledWith('new', 'b1');
    });

  it('takes the trial away when the person leaves, and keeps it once it is on', async () => {
    const left = open({ kind: 'cleaning' });
    await waitFor(() => expect(screen.getByTestId('automation-next')).toBeEnabled());
    next();
    await screen.findByTestId('automation-trial');
    left.unmount();
    expect(routinesApi.delete).toHaveBeenCalledWith('new');
  });

  const mine = { id: 'mine', eventType: 'CheckinOccurred', conditionJson: '{}', agentObjective: 'Solo in estate', actionsJson: '[{"type":"CreateCleaningRequest"}]', active: false, testMode: false };

  it('tries on a copy: the routine of the organization changes only with «Attiva»', async () => {
    vi.mocked(routinesApi.getAll).mockResolvedValue([mine] as never);
    const view = open({ kind: 'cleaning' });
    await waitFor(() => expect(screen.getByTestId('automation-text')).toHaveValue('Solo in estate'));
    fireEvent.change(screen.getByTestId('automation-text'), { target: { value: 'Sempre' } });
    next();
    await screen.findByTestId('automation-trial');
    expect(routinesApi.simulate).toHaveBeenCalledWith('new', { bookingId: 'b1' });
    expect(routinesApi.update).not.toHaveBeenCalled();
    next();
    fireEvent.click(screen.getByTestId('automation-activate'));
    await screen.findByTestId('automation-done');
    expect(routinesApi.update).toHaveBeenCalledWith('mine', { agentObjective: 'Sempre' });
    expect(routinesApi.setActive).toHaveBeenCalledWith('mine', true);
    expect(routinesApi.delete).toHaveBeenCalledExactlyOnceWith('new');
    view.unmount();
    expect(routinesApi.delete).toHaveBeenCalledTimes(1);
  });

  it('says it is already on, and makes no second routine', async () => {
    vi.mocked(routinesApi.getAll).mockResolvedValue([{ ...mine, active: true }] as never);
    open({ kind: 'cleaning' });
    expect(await screen.findByTestId('automation-already')).toBeInTheDocument();
    expect(screen.getByTestId('automation-next')).toBeDisabled();
  });

  it.each<[string, Partial<typeof DEFAULT_FEATURE_FLAGS>, string]>([
    ['the page of the routines', {}, 'Routine AI'],
    ['«Agenti AI», once it has taken the place of that page', { agentEngine: true }, 'Agenti AI'],
  ])('names the place where the routine is kept: %s', async (_, flags, place) => {
    vi.mocked(routinesApi.getAll).mockResolvedValue([{ ...mine, active: true }] as never);
    const already = open({ kind: 'cleaning' }, flags);
    expect(await screen.findByTestId('automation-already')).toHaveTextContent(`L’AI chiede già la pulizia per te. La gestisci in ${place}.`);
    already.unmount();

    vi.mocked(routinesApi.getAll).mockResolvedValue([]);
    open({ kind: 'cleaning' }, flags);
    await waitFor(() => expect(screen.getByTestId('automation-next')).toBeEnabled());
    next();
    await screen.findByTestId('automation-trial');
    next();
    expect(screen.getByText(`La trovi in Impostazioni › ${place}. La metti in pausa quando vuoi.`)).toBeInTheDocument();
  });

  it('names that place in English too', async () => {
    await i18n.changeLanguage('en');
    vi.mocked(routinesApi.getAll).mockResolvedValue([{ ...mine, active: true }] as never);
    open({ kind: 'cleaning' }, { agentEngine: true });
    expect(await screen.findByTestId('automation-already')).toHaveTextContent('AI already asks for the cleaning for you. Manage it in AI agents.');
  });

  it('takes away a trial that was still being made when the person left', async () => {
    let made: (routine: never) => void = () => undefined;
    vi.mocked(routinesApi.create).mockReturnValue(new Promise((resolve) => { made = resolve; }));
    const view = open({ kind: 'cleaning' });
    await waitFor(() => expect(screen.getByTestId('automation-next')).toBeEnabled());
    next();
    view.unmount();
    made({ id: 'late' } as never);
    await waitFor(() => expect(routinesApi.delete).toHaveBeenCalledWith('late'));
    expect(routinesApi.simulate).not.toHaveBeenCalled();
  });

  it('keeps a routine that was switched on even when the answer got lost', async () => {
    const view = open({ kind: 'cleaning' });
    await waitFor(() => expect(screen.getByTestId('automation-next')).toBeEnabled());
    next();
    await screen.findByTestId('automation-trial');
    next();
    vi.mocked(routinesApi.setActive).mockRejectedValueOnce(new Error('network'));
    vi.mocked(routinesApi.getAll).mockResolvedValue([{ ...mine, id: 'new', active: true }] as never);
    fireEvent.click(screen.getByTestId('automation-activate'));
    await screen.findByTestId('automation-done');
    view.unmount();
    expect(routinesApi.delete).not.toHaveBeenCalled();
  });

  it('reads the words of the host into steps, and leaves them to the host when it cannot', async () => {
    vi.mocked(routinesApi.draft).mockResolvedValueOnce({ eventType: 'BookingConfirmed', days: null, action: 'NotifyTeam', minNights: null, minGuests: 6, directOnly: false });
    const first = open({ kind: 'custom', text: 'Avvisa il team per 6 o più ospiti' });
    expect(await screen.findByTestId('automation-event')).toHaveValue('BookingConfirmed');
    expect(screen.getByLabelText('Almeno quanti ospiti')).toHaveValue(6);
    expect(screen.getByTestId('automation-next')).toBeEnabled();
    first.unmount();
    vi.mocked(routinesApi.draft).mockRejectedValueOnce(new Error('503'));
    open({ kind: 'custom', text: 'Avvisa il team' });
    expect(await screen.findByText('Non sono riuscita a preparare i passi. Sceglili tu qui sotto.')).toBeInTheDocument();
    expect(screen.getByTestId('automation-next')).toBeDisabled();
  });

  it('turns the replies on without touching the other rules', () => {
    open({ kind: 'replies' });
    next();
    expect(screen.getByText('Invia da sola quando è sicura almeno al 85%')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('automation-activate'));
    expect(assistant.save.mock.calls[0][0]).toMatchObject({ base: rules, request: { enabled: true, autoSend: true, tone: 'Friendly', allowedTopics: ['Parking'], confidenceThreshold: 0.85 } });
  });

  it('without the AI module shows the steps and the price, and sends nothing', () => {
    access.ai = false;
    open({ kind: 'cleaning' });
    expect(screen.getByTestId('automation-flow')).toBeInTheDocument();
    expect(screen.getByTestId('automation-module')).toHaveTextContent('9 € al mese, IVA esclusa');
    expect(screen.queryByTestId('automation-next')).not.toBeInTheDocument();
    expect(routinesApi.create).not.toHaveBeenCalled();
  });

  it('offers nothing to who may not automate', () => {
    access.allowed = false;
    open({ kind: 'cleaning' });
    expect(screen.queryByTestId('automation-flow')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Non ci sono automazioni disponibili');
  });
});

describe('«Crea la tua routine» in the words of the host', () => {
  const ASK = 'Invia il link per il portale ospiti automaticamente dopo la conferma della prenotazione.';
  const talk = (text?: string) => open({ kind: 'custom', text }, { routineProposals: true });
  const answer = (extra: Partial<RoutineProposal>): RoutineProposal => ({ outcome: 'Unclear', message: null, reason: null, options: [], routine: null, recurring: [], ...extra });
  const step = (extra: Partial<ProposedAction>): ProposedAction => ({ type: 'NotifyTeam', text: null, dueInDays: null, days: null, hours: null, tag: null, body: null, language: null, ...extra });
  const portal = answer({
    outcome: 'Proposal',
    routine: {
      name: 'Link del portale (TEST)', summary: 'Quando una prenotazione è confermata, mando il link del portale.', eventType: 'BookingConfirmed', days: null, hours: null, propertyId: null, propertyName: null,
      channels: [], minNights: null, maxNights: null, minGuests: null, maxGuests: null, notCovered: null, checkInLinkDays: null,
      actions: [step({ type: 'MessageToGuest', body: 'Ciao {{guest_name}}: {{guest_portal_link}}', language: 'it' })],
    },
  });
  const propose = vi.mocked(routinesApi.propose);

  beforeEach(() => {
    propose.mockReset();
    vi.mocked(messageHubApi.createTemplate).mockReset().mockResolvedValue({ id: 'template' } as never);
    vi.mocked(messageHubApi.deleteTemplate).mockReset().mockResolvedValue(undefined as never);
  });

  it('proposes the whole routine, saves its message for the trial and keeps both once it is on', async () => {
    propose.mockResolvedValue(portal);
    const view = talk(ASK);
    expect(await screen.findByTestId('routine-proposal')).toHaveTextContent('Prenotazione confermata');
    expect(screen.getByTestId('automation-message-read')).toHaveTextContent('Ciao Nome dell');
    expect(screen.getByTestId('automation-message-read')).toHaveTextContent('Link del portale ospiti');
    fireEvent.click(screen.getByTestId('automation-message-edit'));
    fireEvent.change(screen.getByTestId('automation-message'), { target: { value: 'Benvenuto: {{guest_portal_link}}' } });
    next();
    await screen.findByTestId('automation-trial');
    expect(messageHubApi.createTemplate).toHaveBeenCalledExactlyOnceWith({ name: 'Link del portale (TEST)', language: 'it', body: 'Benvenuto: {{guest_portal_link}}' });
    expect(routinesApi.create).toHaveBeenCalledWith(expect.objectContaining({ eventType: 'BookingConfirmed', testMode: true, active: false, actions: [{ type: 'MessageToGuest', config: { channel: 'email', templateId: 'template' } }] }));
    next();
    fireEvent.click(screen.getByTestId('automation-activate'));
    await screen.findByTestId('automation-done');
    view.unmount();
    expect(routinesApi.delete).not.toHaveBeenCalled();
    expect(messageHubApi.deleteTemplate).not.toHaveBeenCalled();
  });

  it('takes the trial and its message away when the person leaves', async () => {
    propose.mockResolvedValue(portal);
    const view = talk(ASK);
    await screen.findByTestId('routine-proposal');
    next();
    await screen.findByTestId('automation-trial');
    view.unmount();
    await waitFor(() => expect(messageHubApi.deleteTemplate).toHaveBeenCalledWith('template'));
    expect(routinesApi.delete).toHaveBeenCalledWith('new');
  });

  it('never writes over a message of the host with the same name', async () => {
    propose.mockResolvedValue(portal);
    vi.mocked(messageHubApi.createTemplate).mockRejectedValueOnce({ isAxiosError: true, response: { status: 409 } });
    talk(ASK);
    await screen.findByTestId('routine-proposal');
    next();
    await screen.findByTestId('automation-trial');
    expect(messageHubApi.createTemplate).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Link del portale (TEST) (2)' }));
  });

  it('asks what is missing and goes on with the answer', async () => {
    propose.mockResolvedValueOnce(answer({ outcome: 'Question', message: 'Quanti giorni prima?', options: ['Un giorno prima', 'Tre giorni prima'] })).mockResolvedValueOnce(portal);
    talk('Scrivi prima dell’arrivo');
    fireEvent.click(await screen.findByRole('button', { name: 'Tre giorni prima' }));
    await screen.findByTestId('routine-proposal');
    expect(propose).toHaveBeenLastCalledWith([
      { from: 'host', text: 'Scrivi prima dell’arrivo' },
      { from: 'casazen', text: 'Quanti giorni prima?\nUn giorno prima\nTre giorni prima' },
      { from: 'host', text: 'Tre giorni prima' },
    ]);
    expect(screen.getByText('Quanti giorni prima?')).toBeInTheDocument();
    expect(screen.queryByText(/Un giorno prima/)).not.toBeInTheDocument();
  });

  it('says what it cannot do, offers what comes close and has nothing to try', async () => {
    propose.mockResolvedValue(answer({ outcome: 'Impossible', reason: 'SupplierPayment', message: 'Una routine non può pagare i fornitori.', options: ['Avvisa il team quando un fornitore finisce'] }));
    talk('Paga i fornitori in automatico');
    expect(await screen.findByTestId('automation-limit')).toHaveTextContent('Questo non posso farloUna routine non può pagare i fornitori.');
    expect(screen.getByRole('button', { name: 'Avvisa il team quando un fornitore finisce' })).toBeInTheDocument();
    expect(screen.queryByTestId('automation-next')).not.toBeInTheDocument();
  });

  it('handles a whole case: shows its limits, sends them as they are and tries it as if the guest had asked', async () => {
    propose.mockResolvedValue({ ...portal, routine: {
      ...portal.routine!, name: 'Una notte in più (TEST)', summary: 'Quando un ospite chiede una notte in più, allungo il soggiorno.', eventType: 'StayChangeRequested',
      actions: [step({ type: 'ApplyStayChange', kinds: ['Extend'], maxExtraNights: 1, maxPriceDrop: 0 })],
    } });
    vi.mocked(routinesApi.simulate).mockResolvedValue({
      conditionsMatched: true, wouldExecute: true, code: null, actions: [{ index: 0, type: 'ApplyStayChange', wouldBlock: false, code: null }],
    } as never);
    talk('Se un ospite vuole aggiungere una notte allunga il soggiorno');
    expect(await screen.findByTestId('stay-change-case')).toHaveTextContent('controlla il planning');
    for (const limit of ['Notti in più', 'Al massimo 1 notte in più', 'Se il soggiorno costa meno, chiede a te']) expect(screen.getByText(limit)).toBeInTheDocument();
    expect(screen.getByTestId('routine-proposal')).toHaveTextContent('la richiesta resta a te');
    next();
    expect((await screen.findAllByTestId('automation-trial-booking'))[0]).toHaveTextContent('Se l’ospite lo chiedesse: Cambia il soggiorno da sola');
    expect(routinesApi.create).toHaveBeenCalledWith(expect.objectContaining({
      eventType: 'StayChangeRequested', actions: [{ type: 'ApplyStayChange', config: { kinds: ['Extend'], maxExtraNights: 1, maxPriceDrop: 0 } }],
    }));
  });

  it('says what stays with the host and that a link would expire', async () => {
    propose.mockResolvedValue({ ...portal, routine: { ...portal.routine!, notCovered: 'Telefonare all’ospite.', checkInLinkDays: 7 } });
    talk(ASK);
    await screen.findByTestId('routine-proposal');
    const limits = screen.getAllByTestId('automation-limit');
    expect(limits[0]).toHaveTextContent('Resta a teTelefonare all’ospite.');
    expect(limits[1]).toHaveTextContent('Il link dura 7 giorni');
  });

  it('shows the work that comes back and opens the automation for it', async () => {
    propose.mockResolvedValue(answer({ outcome: 'Recurring', recurring: [
      { activityType: 'CleaningDue', count: 14, automation: 'Cleaning' }, { activityType: 'BookingOverlap', count: 2, automation: null },
    ] }));
    talk('Ho troppe attività da fare, possiamo automatizzarne qualcuna?');
    const list = await screen.findByTestId('automation-recurring');
    expect(list).toHaveTextContent('Comparsa 14 volte');
    expect(list).toHaveTextContent('Comparsa 2 volte · Resta a te');
    await waitFor(() => expect(screen.getByTestId('automation-recurring-CleaningDue')).toBeEnabled());
    fireEvent.click(screen.getByTestId('automation-recurring-CleaningDue'));
    expect(screen.getByTestId('automation-panel')).toHaveAttribute('data-kind', 'cleaning');
  });

  it('without an answer the steps can be chosen by hand, message included', async () => {
    propose.mockRejectedValue(new Error('503'));
    talk('Saluta gli ospiti');
    fireEvent.click(await screen.findByTestId('automation-manual'));
    fireEvent.change(screen.getByTestId('automation-event'), { target: { value: 'BookingConfirmed' } });
    fireEvent.change(screen.getByTestId('automation-action'), { target: { value: 'MessageToGuest' } });
    fireEvent.change(screen.getByTestId('automation-template'), { target: { value: 'new' } });
    expect(screen.getByTestId('automation-next')).toBeDisabled();
    fireEvent.change(screen.getByTestId('automation-message'), { target: { value: 'Ciao {{guest_name}}' } });
    next();
    await screen.findByTestId('automation-trial');
    expect(messageHubApi.createTemplate).toHaveBeenCalledWith({ name: 'Saluta gli ospiti', language: 'it', body: 'Ciao {{guest_name}}' });
  });
});
