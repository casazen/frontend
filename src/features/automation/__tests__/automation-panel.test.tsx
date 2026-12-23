import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { bookingsApi } from '@/api/bookings.api';
import { routinesApi } from '@/api/routines.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import type { AssistantRules } from '@/types/assistant-settings.types';
import AutomationPanel from '../automation-panel';
import type { AutomationRequest } from '../automation-store';

const access = vi.hoisted(() => ({ ai: true, allowed: true }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => access.allowed }) }));
vi.mock('@/hooks/use-commercial-profile', async (original) => ({
  ...(await original<typeof import('@/hooks/use-commercial-profile')>()),
  useCommercialModule: () => access.ai,
}));
vi.mock('@/api/routines.api', () => ({
  routinesApi: { getAll: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), simulate: vi.fn(), setActive: vi.fn(), setTestMode: vi.fn(), draft: vi.fn(), getActionCatalog: vi.fn(), start: vi.fn() },
}));
vi.mock('@/features/onboarding/commercial-access', async (original) => ({
  ...(await original<typeof import('@/features/onboarding/commercial-access')>()), commercialRouteAllowed: () => access.ai,
}));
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

function open(request: AutomationRequest = {}) {
  const onClose = vi.fn();
  const flags = { ...DEFAULT_FEATURE_FLAGS, routines: true, dashboardPlanner: true, dashboardTodayCards: true, messageAssistant: true, assistantAutoSend: true };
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
