import { buildDemoProfile } from '@/lib/demo-profile';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AxiosError } from 'axios';
import { toast } from 'sonner';
import type { ContextBootstrapDto } from '@/api/contexts';
import { bookingsApi } from '@/api/bookings.api';
import { propertiesApi } from '@/api/properties.api';
import { propertyCleaningApi } from '@/api/property-cleaning.api';
import { routinesApi } from '@/api/routines.api';
import { ContextRouteGuard } from '@/components/auth/context-route-guard';
import { DEFAULT_FEATURE_FLAGS, isFeatureEnabled, parseFeatureFlags } from '@/config/feature-flags';
import {
  ROUTE_MANIFEST,
  getNavChildren,
  getSecondaryNavEntries,
  getVisibleNavEntries,
  hasEntryPermission,
  isEntryFeatureEnabled,
} from '@/config/route-manifest';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { useWorkspace } from '@/hooks/use-workspace';
import i18n from '@/i18n/config';
import { expectNoAxeViolations } from '@/test/axe';
import type { BookingListItem, Property, Routine, RoutineActionCatalogItem, RoutineExecution, RoutineSimulationResult } from '@/types';
import { RoutinesPage } from '../RoutinesPage';

vi.mock('@/api/routines.api', () => ({
  routinesApi: {
    suggestAction: vi.fn(),
    getAll: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    setActive: vi.fn(),
    setTestMode: vi.fn(),
    getActionCatalog: vi.fn(),
    getExecutions: vi.fn(),
    simulate: vi.fn(),
  },
}));
vi.mock('@/api/properties.api', () => ({ propertiesApi: { getAll: vi.fn() } }));
vi.mock('@/api/property-cleaning.api', () => ({ propertyCleaningApi: { get: vi.fn(), save: vi.fn(), saveBulk: vi.fn() } }));
vi.mock('@/hooks/use-empty-workspace-recovery', () => ({ useEmptyWorkspaceRecovery: () => false }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const ROUTINES_PATH = '/app/short-rent/automations';

const CATALOG: RoutineActionCatalogItem[] = [
  { type: 'MessageToGuest', available: false, code: 'routine_action_not_available' },
  { type: 'NotifyOwner', available: false, code: 'routine_action_not_available' },
  { type: 'NotifyStaff', available: false, code: 'routine_action_not_available' },
  { type: 'NotifyTeam', available: false, code: 'routine_action_not_available' },
  { type: 'CreateActivity', available: true, code: null },
  { type: 'CreateCleaningRequest', available: true, code: null },
  { type: 'SendAccessCode', available: false, code: 'routine_action_not_available' },
  { type: 'RequestReview', available: true, code: null },
  { type: 'AddTag', available: false, code: 'routine_action_not_available' },
  { type: 'Wait', available: true, code: null },
];

function routine(overrides: Partial<Routine> & { id: string }): Routine {
  return {
    orgId: 'org-1',
    name: 'Una routine',
    eventType: 'CheckoutOccurred',
    eventConfig: '{}',
    conditionJson: '{}',
    actionsJson: JSON.stringify([{ type: 'CreateActivity', config: { text: 'Prepara la pulizia' } }]),
    testMode: false,
    active: true,
    ...overrides,
  };
}

const CLEANING = routine({ id: 'r1', name: 'Pulizia al check-out' });
const IN_TEST = routine({
  id: 'r2',
  name: 'Istruzioni prima dell’arrivo',
  eventType: 'BeforeCheckin',
  eventConfig: '{"days":2,"hours":0}',
  actionsJson: JSON.stringify([{ type: 'MessageToGuest', config: { channel: 'email' } }]),
  testMode: true,
});
const OFF_WITH_NOTIFY = routine({
  id: 'r3',
  name: 'Avvisa il proprietario',
  eventType: 'BookingNew',
  actionsJson: JSON.stringify([{ type: 'NotifyOwner', config: {} }]),
  active: false,
});

function httpError(status: number, data: Record<string, unknown> = {}): AxiosError {
  return new AxiosError('failed', String(status), undefined, undefined, { status, data, statusText: '', headers: {}, config: {} as never });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData(['me'], buildDemoProfile('short-stay'));
  const view = render(
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, routines: true }, isLoading: false }}>
        <MemoryRouter initialEntries={[ROUTINES_PATH]}>
          <Routes>
            <Route path={ROUTINES_PATH} element={<RoutinesPage />} />
          </Routes>
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

async function routineMenuItem(id: string, action: string) {
  const card = await screen.findByTestId(`routine-card-${id}`);
  fireEvent.keyDown(within(card).getByRole('button', { name: /altre azioni/i }), { key: 'Enter' });
  return screen.findByTestId(`${action}-${id}`);
}

async function openCreateEditor() {
  fireEvent.click(await screen.findByTestId('create-routine-button'));
  return screen.findByTestId('routine-name-input');
}

describe('the routines page (E01/F04/US02/T01)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.mocked(routinesApi.getAll).mockResolvedValue([CLEANING, IN_TEST, OFF_WITH_NOTIFY]);
    vi.mocked(routinesApi.getActionCatalog).mockResolvedValue(CATALOG);
    vi.mocked(routinesApi.getExecutions).mockResolvedValue([]);
    vi.mocked(propertiesApi.getAll).mockResolvedValue([{ id: 'p1', name: 'Casa Mare' }, { id: 'p2', name: 'Casa Monti' }] as Property[]);
    vi.mocked(propertyCleaningApi.get).mockImplementation(async (propertyId) => ({
      propertyId,
      configured: false,
      cleanerKind: null,
      supplierOrgId: null,
      supplierName: null,
      supplierIsTrusted: false,
      staffUserId: null,
      priceCents: null,
      currency: 'EUR',
      startTime: null,
      effectiveStartTime: '10:00:00',
      durationMinutes: null,
      effectiveDurationMinutes: 120,
      active: false,
      updatedAt: null,
    }));
    await i18n.changeLanguage('it');
  });

  afterEach(() => cleanup());

  describe('the list', () => {
    it('RoutinesPage_RoutinesOfTheApi_AreListedInTheTabOfTheirState', async () => {
      renderPage();

      expect(await screen.findByTestId('routine-card-r1')).toHaveTextContent('Pulizia al check-out');
      expect(screen.getByTestId('active-tab')).toHaveAccessibleName(/^Attive.*1 elemento$/);
      expect(screen.getByTestId('test-tab')).toHaveAccessibleName(/^Test.*1 elemento$/);
      expect(screen.getByTestId('inactive-tab')).toHaveAccessibleName(/^Inattive.*1 elemento$/);
      expect(screen.getByTestId('routine-card-r1')).toHaveTextContent('Check-out effettuato');
      expect(screen.getByTestId('routine-card-r1')).toHaveTextContent('Crea un promemoria manuale');
      expect(screen.getByTestId('all-tab')).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByTestId('routine-card-r2')).toBeVisible();
      fireEvent.click(screen.getByTestId('active-tab'));
      expect(screen.queryByTestId('routine-card-r2')).not.toBeInTheDocument();

      fireEvent.click(screen.getByTestId('test-tab'));
      expect(screen.getByTestId('routine-card-r2')).toHaveTextContent('Istruzioni prima dell’arrivo');
      expect(screen.getByTestId('test-mode-badge')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('inactive-tab'));
      expect(screen.getByTestId('routine-card-r3')).toHaveTextContent('Avvisa il proprietario');
    });

    it('RoutinesPage_RoutineHoldingAnActionThatCannotRunYet_SaysSoOnItsCard', async () => {
      renderPage();

      fireEvent.click(await screen.findByTestId('inactive-tab'));

      expect(await screen.findByTestId('routine-unavailable-r3')).toHaveTextContent(
        'Contiene azioni non ancora disponibili (Notifica proprietario): finché non lo sono, funziona solo in modalità test.',
      );
    });

    it('RoutinesPage_NoRoutine_SaysWhatRoutinesAreAndOffersTheLibrary', async () => {
      vi.mocked(routinesApi.getAll).mockResolvedValue([]);
      renderPage();

      expect(await screen.findByTestId('routines-empty')).toHaveTextContent('Nessuna routine visibile');
      expect(screen.getByText(/provare ogni routine/)).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('open-library-button'));
      expect(await screen.findByTestId('library-template-0')).toBeInTheDocument();
    });

    it('RoutinesPage_ServerAnswers404BecauseItsFlagIsOff_IsACalmNoteAndNotAnError', async () => {
      vi.mocked(routinesApi.getAll).mockRejectedValue(httpError(404));
      vi.mocked(routinesApi.getActionCatalog).mockRejectedValue(httpError(404));
      renderPage();

      expect(await screen.findByTestId('routines-unavailable')).toHaveTextContent('Le automazioni non sono disponibili in questo momento');
      expect(screen.queryByTestId('routines-error')).not.toBeInTheDocument();
      expect(screen.queryByTestId('create-routine-button')).not.toBeInTheDocument();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('RoutinesPage_ReadingAgainFailsWithA404_NeverShowsTheOldRoutinesAsCurrent', async () => {
      const { client } = renderPage();
      expect(await screen.findByTestId('routine-card-r1')).toBeInTheDocument();

      vi.mocked(routinesApi.getAll).mockRejectedValue(httpError(404));
      await client.refetchQueries({ queryKey: ['routines'] });

      expect(await screen.findByTestId('routines-unavailable')).toBeInTheDocument();
      expect(screen.queryByTestId('routine-card-r1')).not.toBeInTheDocument();
    });

    it('RoutinesPage_ReadingFailsOtherwise_IsAnErrorWithARetry', async () => {
      vi.mocked(routinesApi.getAll).mockRejectedValue(httpError(500));
      renderPage();

      expect(await screen.findByTestId('routines-error')).toBeInTheDocument();
      expect(screen.queryByTestId('routines-unavailable')).not.toBeInTheDocument();
    });

    it('RoutinesPage_List_HasNoAccessibilityViolation', async () => {
      const { container } = renderPage();

      await screen.findByTestId('routine-card-r1');
      await expectNoAxeViolations(container);
    });
  });

  describe('the editor', () => {
    it('RoutineEditor_ActionThatTheCatalogSaysCannotRun_IsListedButDisabledWithTheNoteAndTheHint', async () => {
      renderPage();
      await openCreateEditor();

      fireEvent.click(screen.getByTestId('add-action-button'));
      const select = await screen.findByTestId('action-type-select-0');

      expect(within(select).getAllByRole('option')).toHaveLength(11);
      expect(within(select).getByRole('option', { name: 'Notifica proprietario · Non ancora disponibile' })).toBeDisabled();
      expect(within(select).getByRole('option', { name: 'Invia messaggio all\'ospite · Non ancora disponibile' })).toBeDisabled();
      expect(within(select).getByRole('option', { name: 'Crea un promemoria manuale' })).toBeEnabled();
      expect(within(select).getByRole('option', { name: 'Crea la pulizia' })).toBeEnabled();
      expect(within(select).getByRole('option', { name: 'Attendi' })).toBeEnabled();
      expect(screen.getByTestId('action-unavailable-hint')).toHaveTextContent('Le azioni non ancora disponibili non si possono scegliere');
      expect(select).toHaveValue('');
    });

    it('configures an autonomous cleaning from an instruction and saves its AI condition', async () => {
      vi.mocked(routinesApi.suggestAction).mockResolvedValue({ type: 'CreateCleaningRequest' });
      vi.mocked(routinesApi.create).mockResolvedValue(CLEANING);
      renderPage();
      fireEvent.change(await openCreateEditor(), { target: { value: 'Pulizia automatica' } });
      fireEvent.click(screen.getByTestId('add-action-button'));
      expect(screen.getByTestId('save-routine-button')).toBeDisabled();
      fireEvent.change(screen.getByLabelText('Oppure descrivi una singola operazione per l’AI'), { target: { value: 'Organizza la pulizia' } });
      fireEvent.click(screen.getByRole('button', { name: 'Trova operazione' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Usa «Crea la pulizia»' }));
      fireEvent.change(screen.getByLabelText('Condizione per l’agente AI (facoltativa)'), { target: { value: 'Almeno tre notti' } });
      fireEvent.click(screen.getByTestId('save-routine-button'));
      fireEvent.click(await screen.findByRole('button', { name: 'Conferma attivazione' }));
      await waitFor(() => expect(routinesApi.create).toHaveBeenCalledWith(expect.objectContaining({
        active: true, testMode: false, actions: [{ type: 'CreateCleaningRequest', config: { aiCondition: 'Almeno tre notti' } }],
      })));
    });

    it('RoutineEditor_EventPicker_NeverOffersTheWeeklyRecurrence', async () => {
      renderPage();
      await openCreateEditor();

      const options = within(screen.getByTestId('event-type-select')).getAllByRole('option');
      expect(options.map((option) => (option as HTMLOptionElement).value)).not.toContain('WeeklyRecurrence');
      expect(options.length).toBeGreaterThan(5);
    });

    it('RoutineEditor_RoutineHoldingAnActionThatCannotRun_CannotBeSwitchedOnAndTheEditorSaysSo', async () => {
      vi.mocked(routinesApi.update).mockResolvedValue(OFF_WITH_NOTIFY);
      renderPage();

      fireEvent.click(await screen.findByTestId('inactive-tab'));
      fireEvent.click(await screen.findByTestId('edit-routine-r3'));

      const active = await screen.findByTestId('active-switch');
      expect(active).toBeDisabled();
      expect(active).not.toBeChecked();
      expect(screen.getByTestId('active-blocked')).toHaveTextContent('contiene azioni non ancora disponibili');
      expect(screen.getByTestId('action-unavailable-0')).toHaveTextContent('Non ancora disponibile');

      fireEvent.click(screen.getByTestId('save-routine-button'));
      await waitFor(() => expect(routinesApi.update).toHaveBeenCalledTimes(1));
      expect(vi.mocked(routinesApi.update).mock.calls[0][1]).toMatchObject({ testMode: false, active: false });
    });

    it('RoutineEditor_TestModeOnARoutineThatHoldsAnActionThatCannotRun_LetsItBeSwitchedOn', async () => {
      renderPage();

      fireEvent.click(await screen.findByTestId('inactive-tab'));
      fireEvent.click(await screen.findByTestId('edit-routine-r3'));
      fireEvent.click(await screen.findByTestId('test-mode-switch'));

      expect(screen.getByTestId('active-switch')).toBeEnabled();
      expect(screen.queryByTestId('active-blocked')).not.toBeInTheDocument();
    });

    it('RoutineEditor_Condition_OffersOnlyTheFiveFieldsARoutineReadsAndWritesValuesOfTheKindTheOperatorTakes', async () => {
      vi.mocked(routinesApi.create).mockResolvedValue(CLEANING);
      renderPage();
      fireEvent.change(await openCreateEditor(), { target: { value: 'Solo per i diretti' } });

      expect(screen.getByTestId('condition-none')).toBeInTheDocument();
      fireEvent.click(screen.getByTestId('add-condition-button'));
      expect(within(screen.getByTestId('condition-field-0')).getAllByRole('option').map((option) => (option as HTMLOptionElement).value)).toEqual([
        'channel',
        'propertyId',
        'stayDuration',
        'guestCount',
        'bookingLeadTime',
      ]);

      fireEvent.change(screen.getByLabelText('Obiettivo dell’agente'), { target: { value: 'Valuta i soggiorni brevi' } });

      fireEvent.click(within(screen.getByTestId('condition-value-0')).getByLabelText('Sito diretto'));
      fireEvent.click(within(screen.getByTestId('condition-value-0')).getByLabelText('Inserita a mano'));

      fireEvent.click(screen.getByTestId('add-condition-button'));
      fireEvent.change(screen.getByTestId('condition-field-1'), { target: { value: 'stayDuration' } });
      fireEvent.change(screen.getByTestId('condition-operator-1'), { target: { value: 'between' } });
      fireEvent.change(screen.getByTestId('condition-low-1'), { target: { value: '2' } });
      fireEvent.change(screen.getByTestId('condition-high-1'), { target: { value: '5' } });
      fireEvent.change(screen.getByTestId('condition-match'), { target: { value: 'OR' } });

      fireEvent.click(screen.getByTestId('add-action-button'));
      fireEvent.change(screen.getByTestId('action-type-select-0'), { target: { value: 'CreateActivity' } });
      fireEvent.change(screen.getByTestId('activity-text-0'), { target: { value: 'Controlla la casa' } });
      fireEvent.change(screen.getByTestId('activity-due-0'), { target: { value: '1' } });
      fireEvent.click(screen.getByTestId('save-routine-button'));
      fireEvent.click(await screen.findByRole('button', { name: 'Conferma attivazione' }));

      await waitFor(() => expect(routinesApi.create).toHaveBeenCalledTimes(1));
      expect(routinesApi.create).toHaveBeenCalledWith({
        name: 'Solo per i diretti',
        agentObjective: 'Valuta i soggiorni brevi',
        eventType: 'BookingConfirmed',
        eventConfig: {},
        condition: {
          version: '1.0',
          groups: [
            {
              operator: 'OR',
              rules: [
                { fieldId: 'channel', operator: 'in', value: ['Direct', 'Manual'] },
                { fieldId: 'stayDuration', operator: 'between', value: [2, 5] },
              ],
            },
          ],
        },
        actions: [{ type: 'CreateActivity', config: { text: 'Controlla la casa', dueInDays: 1 } }],
        testMode: false,
        active: true,
      });
    });

    it('RoutineEditor_PropertyRule_ChoosesAmongThePropertiesOfTheHostAndSendsTheirIds', async () => {
      vi.mocked(routinesApi.create).mockResolvedValue(CLEANING);
      renderPage();
      fireEvent.change(await openCreateEditor(), { target: { value: 'Solo Casa Mare' } });
      expect(propertiesApi.getAll).not.toHaveBeenCalled();

      fireEvent.click(screen.getByTestId('add-condition-button'));
      fireEvent.change(screen.getByTestId('condition-field-0'), { target: { value: 'propertyId' } });
      expect(within(screen.getByTestId('condition-operator-0')).getAllByRole('option').map((option) => (option as HTMLOptionElement).value)).toEqual(['in', 'notIn']);

      fireEvent.click(await within(screen.getByTestId('condition-value-0')).findByLabelText('Casa Mare'));
      expect(propertiesApi.getAll).toHaveBeenCalledWith({ mode: 'short' });
      fireEvent.click(screen.getByTestId('add-action-button'));
      fireEvent.change(screen.getByTestId('action-type-select-0'), { target: { value: 'CreateActivity' } });
      fireEvent.change(screen.getByTestId('activity-text-0'), { target: { value: 'Controlla' } });
      fireEvent.click(screen.getByTestId('save-routine-button'));
      fireEvent.click(await screen.findByRole('button', { name: 'Conferma attivazione' }));

      await waitFor(() => expect(routinesApi.create).toHaveBeenCalledTimes(1));
      expect(vi.mocked(routinesApi.create).mock.calls[0][0]).toMatchObject({
        condition: { version: '1.0', groups: [{ operator: 'AND', rules: [{ fieldId: 'propertyId', operator: 'in', value: ['p1'] }] }] },
      });
    });

    it('RoutineEditor_ConditionNotCompleted_CannotBeSavedAndSaysWhy', async () => {
      renderPage();
      fireEvent.change(await openCreateEditor(), { target: { value: 'Incompleta' } });
      fireEvent.click(screen.getByTestId('add-action-button'));
      fireEvent.change(screen.getByTestId('action-type-select-0'), { target: { value: 'CreateActivity' } });
      fireEvent.change(screen.getByTestId('activity-text-0'), { target: { value: 'Qualcosa' } });
      expect(screen.getByTestId('save-routine-button')).toBeEnabled();

      fireEvent.click(screen.getByTestId('add-condition-button'));

      expect(screen.getByTestId('save-routine-button')).toBeDisabled();
      expect(screen.getByTestId('condition-problem')).toHaveTextContent('Completa il valore di ogni condizione.');
    });

    it('RoutineEditor_LeadTimeRule_SaysItDoesNotApplyToTheBookingsOfThePortals', async () => {
      renderPage();
      await openCreateEditor();
      fireEvent.click(screen.getByTestId('add-condition-button'));

      expect(screen.queryByTestId('condition-lead-time-note-0')).not.toBeInTheDocument();

      fireEvent.change(screen.getByTestId('condition-field-0'), { target: { value: 'bookingLeadTime' } });
      expect(screen.getByTestId('condition-lead-time-note-0')).toHaveTextContent(
        'Non vale per le prenotazioni dei portali (Airbnb, Booking.com): per quelle il dato non è noto e la regola non scatta mai.',
      );
      expect(screen.getByTestId('condition-field-0')).toHaveValue('bookingLeadTime');

      fireEvent.change(screen.getByTestId('condition-field-0'), { target: { value: 'guestCount' } });
      expect(screen.queryByTestId('condition-lead-time-note-0')).not.toBeInTheDocument();

      fireEvent.change(screen.getByTestId('condition-field-0'), { target: { value: 'bookingLeadTime' } });
      await i18n.changeLanguage('en');
      await waitFor(() =>
        expect(screen.getByTestId('condition-lead-time-note-0')).toHaveTextContent(
          'It does not apply to bookings from the portals (Airbnb, Booking.com): for those the figure is not known and the rule never triggers.',
        ),
      );
    });

    it('RoutineEditor_WaitAndTimeOfAnEvent_AreSentAsNumbers', async () => {
      vi.mocked(routinesApi.create).mockResolvedValue(CLEANING);
      renderPage();
      fireEvent.change(await openCreateEditor(), { target: { value: 'Prima dell’arrivo' } });
      fireEvent.change(screen.getByTestId('event-type-select'), { target: { value: 'BeforeCheckin' } });
      fireEvent.change(screen.getByTestId('timing-days-input'), { target: { value: '2' } });
      fireEvent.change(screen.getByTestId('timing-hours-input'), { target: { value: '6' } });

      fireEvent.click(screen.getByTestId('add-action-button'));
      fireEvent.change(screen.getByTestId('action-type-select-0'), { target: { value: 'Wait' } });
      fireEvent.change(screen.getByTestId('wait-days-0'), { target: { value: '0' } });
      fireEvent.change(screen.getByTestId('wait-hours-0'), { target: { value: '3' } });
      fireEvent.click(screen.getByTestId('save-routine-button'));
      fireEvent.click(await screen.findByRole('button', { name: 'Conferma attivazione' }));

      await waitFor(() => expect(routinesApi.create).toHaveBeenCalledTimes(1));
      expect(routinesApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'BeforeCheckin',
          eventConfig: { days: 2, hours: 6 },
          actions: [{ type: 'Wait', config: { days: 0, hours: 3 } }],
        }),
      );
    });

    it('RoutineEditor_TimeOfAnEventStoredInHours_IsShownInDaysAndWrittenBackAsTheSameOffset', async () => {
      const stored = routine({ id: 'r7', name: 'Dopo due giorni', eventType: 'AfterCheckout', eventConfig: '{"hours":50}' });
      vi.mocked(routinesApi.getAll).mockResolvedValue([stored]);
      vi.mocked(routinesApi.update).mockResolvedValue(stored);
      renderPage();

      fireEvent.click(await screen.findByTestId('edit-routine-r7'));
      expect(await screen.findByTestId('timing-days-input')).toHaveValue(2);
      expect(screen.getByTestId('timing-hours-input')).toHaveValue(2);

      fireEvent.click(screen.getByTestId('save-routine-button'));
      await waitFor(() => expect(routinesApi.update).toHaveBeenCalledTimes(1));
      expect(vi.mocked(routinesApi.update).mock.calls[0][1]).toMatchObject({ eventType: 'AfterCheckout', eventConfig: { days: 2, hours: 2 } });
    });

    it('RoutineEditor_WaitOfNothing_CannotBeSaved', async () => {
      renderPage();
      fireEvent.change(await openCreateEditor(), { target: { value: 'Attesa' } });
      fireEvent.click(screen.getByTestId('add-action-button'));
      fireEvent.change(screen.getByTestId('action-type-select-0'), { target: { value: 'Wait' } });
      fireEvent.change(screen.getByTestId('wait-days-0'), { target: { value: '0' } });
      fireEvent.change(screen.getByTestId('wait-hours-0'), { target: { value: '0' } });

      expect(screen.getByTestId('save-routine-button')).toBeDisabled();
      expect(screen.getByTestId('action-problem-0')).toHaveTextContent('L\'attesa deve durare da 1 ora a 365 giorni.');
    });

    it('RoutineEditor_ConditionThatTheEditorCannotShowWhole_IsLeftAsItIsOnSave', async () => {
      const twoGroups = routine({
        id: 'r9',
        name: 'Con due gruppi',
        conditionJson: JSON.stringify({
          version: '1.0',
          groups: [
            { operator: 'AND', rules: [{ fieldId: 'guestCount', operator: 'greaterThan', value: 2 }] },
            { operator: 'OR', rules: [{ fieldId: 'stayDuration', operator: 'lessThan', value: 7 }] },
          ],
        }),
      });
      vi.mocked(routinesApi.getAll).mockResolvedValue([twoGroups]);
      vi.mocked(routinesApi.update).mockResolvedValue(twoGroups);
      renderPage();

      fireEvent.click(await screen.findByTestId('edit-routine-r9'));
      expect(await screen.findByTestId('condition-unsupported')).toBeInTheDocument();
      fireEvent.click(screen.getByTestId('save-routine-button'));

      await waitFor(() => expect(routinesApi.update).toHaveBeenCalledTimes(1));
      expect(vi.mocked(routinesApi.update).mock.calls[0][1]).not.toHaveProperty('condition');
    });

    it('RoutineEditor_StoredCondition_IsShownAndWrittenBackAsItWas', async () => {
      const stored = routine({
        id: 'r8',
        name: 'Solo gruppi grandi',
        conditionJson: JSON.stringify({ version: '1.0', groups: [{ operator: 'AND', rules: [{ fieldId: 'guestCount', operator: 'greaterThan', value: 4 }] }] }),
      });
      vi.mocked(routinesApi.getAll).mockResolvedValue([stored]);
      vi.mocked(routinesApi.update).mockResolvedValue(stored);
      renderPage();

      fireEvent.click(await screen.findByTestId('edit-routine-r8'));
      expect(await screen.findByTestId('condition-field-0')).toHaveValue('guestCount');
      expect(screen.getByTestId('condition-operator-0')).toHaveValue('greaterThan');
      expect(screen.getByTestId('condition-value-0')).toHaveValue(4);

      fireEvent.click(screen.getByTestId('save-routine-button'));
      await waitFor(() => expect(routinesApi.update).toHaveBeenCalledTimes(1));
      expect(vi.mocked(routinesApi.update).mock.calls[0][1]).toMatchObject({
        condition: { version: '1.0', groups: [{ operator: 'AND', rules: [{ fieldId: 'guestCount', operator: 'greaterThan', value: 4 }] }] },
      });
    });
  });

  describe('switching a routine on', () => {
    it('RoutinesPage_ServerRefusesToSwitchOnBecauseOfAnAction_ShowsTheMessageAndLeavesTheSwitchOff', async () => {
      vi.mocked(routinesApi.setActive).mockRejectedValue(httpError(422, { code: 'routine_action_not_available', actions: ['NotifyOwner'] }));
      renderPage();

      fireEvent.click(await screen.findByTestId('inactive-tab'));
      const toggle = await screen.findByTestId('toggle-active-r3');
      expect(toggle).not.toBeChecked();
      fireEvent.click(toggle);
      expect(routinesApi.setActive).not.toHaveBeenCalled();
      fireEvent.click(await screen.findByRole('button', { name: 'Conferma attivazione' }));

      await waitFor(() => expect(routinesApi.setActive).toHaveBeenCalledWith('r3', true));
      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          'Non si può attivare: contiene azioni non ancora disponibili (Notifica proprietario). Puoi provarla in modalità test.',
        ),
      );
      expect(screen.getByTestId('toggle-active-r3')).not.toBeChecked();
      expect(toast.success).not.toHaveBeenCalled();
    });

    it('previews live actions when leaving simulation and permits cancellation or a single confirmed write', async () => {
      const pending = deferred<Routine>();
      vi.mocked(routinesApi.setTestMode).mockReturnValue(pending.promise);
      renderPage();
      const mode = await routineMenuItem('r2', 'toggle-test-mode');
      fireEvent.click(mode);
      const preview = await screen.findByRole('dialog', { name: 'Attivare le azioni reali?' });
      expect(preview).toHaveTextContent('2 giorni prima del check-in');
      expect(preview).toHaveTextContent(i18n.t('routines.actionTypes.messageToGuest'));
      fireEvent.click(within(preview).getByRole('button', { name: i18n.t('shared.cancel') }));
      expect(routinesApi.setTestMode).not.toHaveBeenCalled();
      fireEvent.click(await routineMenuItem('r2', 'toggle-test-mode'));
      const confirm = await screen.findByRole('button', { name: 'Conferma attivazione' });
      fireEvent.click(confirm);
      fireEvent.click(confirm);
      await waitFor(() => expect(routinesApi.setTestMode).toHaveBeenCalledTimes(1));
      expect(routinesApi.setTestMode).toHaveBeenCalledWith('r2', false);
      pending.resolve({ ...IN_TEST, testMode: false });
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('RoutinesPage_RefusalWithNoNamesOfActions_SaysItInTheWordsOfTheCode', async () => {
      vi.mocked(routinesApi.setActive).mockRejectedValue(httpError(422, { code: 'routine_action_not_available' }));
      renderPage();

      fireEvent.click(await screen.findByTestId('inactive-tab'));
      fireEvent.click(await screen.findByTestId('toggle-active-r3'));
      fireEvent.click(await screen.findByRole('button', { name: 'Conferma attivazione' }));

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          'Questa routine contiene azioni non ancora disponibili: non si può attivare, ma puoi provarla in modalità test.',
        ),
      );
    });

    it('RoutinesPage_ChangeNeedingTheWholeOrganization_ToldInWords', async () => {
      vi.mocked(routinesApi.setActive).mockRejectedValue(httpError(403, { code: 'routines_need_org_scope' }));
      renderPage();

      fireEvent.click(await screen.findByTestId('inactive-tab'));
      fireEvent.click(await screen.findByTestId('toggle-active-r3'));
      fireEvent.click(await screen.findByRole('button', { name: 'Conferma attivazione' }));

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith('Le routine valgono per tutti gli immobili dell’organizzazione: per cambiarle serve poterli vedere tutti.'),
      );
      expect(screen.getByRole('dialog')).toBeVisible();
      expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('serve poterli vedere tutti');
      expect(screen.getByTestId('toggle-active-r3')).not.toBeChecked();
    });

    it('RoutinesPage_WriteOnACardInFlight_DisablesEveryControlOfThatCardAndOnlyOfThatCard', async () => {
      const pending = deferred<Routine>();
      vi.mocked(routinesApi.getAll).mockResolvedValue([CLEANING, routine({ id: 'r5', name: 'Altra routine' })]);
      vi.mocked(routinesApi.setActive).mockReturnValue(pending.promise);
      renderPage();

      fireEvent.click(await screen.findByTestId('toggle-active-r1'));

      await waitFor(() => expect(screen.getByTestId('edit-routine-r1')).toBeDisabled());
      expect(screen.getByTestId('toggle-active-r1')).toBeDisabled();
      expect(await routineMenuItem('r1', 'toggle-test-mode')).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByTestId('delete-routine-r1')).toHaveAttribute('aria-disabled', 'true');
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
      expect(screen.getByTestId('toggle-active-r5')).toBeEnabled();
      expect(screen.getByTestId('edit-routine-r5')).toBeEnabled();

      pending.resolve({ ...CLEANING, active: false });
      await waitFor(() => expect(screen.getByTestId('edit-routine-r1')).toBeEnabled());
    });

    it('RoutinesPage_WritesOnTwoCardsInFlightAtOnce_KeepEachCardWaitingUntilItsOwnAnswer', async () => {
      const first = deferred<Routine>();
      const second = deferred<Routine>();
      const other = routine({ id: 'r5', name: 'Altra routine' });
      vi.mocked(routinesApi.getAll).mockResolvedValue([CLEANING, other]);
      vi.mocked(routinesApi.setActive).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
      renderPage();

      fireEvent.click(await screen.findByTestId('toggle-active-r1'));
      await waitFor(() => expect(screen.getByTestId('edit-routine-r1')).toBeDisabled());
      fireEvent.click(screen.getByTestId('toggle-active-r5'));
      await waitFor(() => expect(screen.getByTestId('edit-routine-r5')).toBeDisabled());

      for (const control of ['toggle-active-r1', 'edit-routine-r1']) {
        expect(screen.getByTestId(control), control).toBeDisabled();
      }

      second.resolve({ ...other, active: false });
      await waitFor(() => expect(screen.getByTestId('edit-routine-r5')).toBeEnabled());
      for (const control of ['toggle-active-r1', 'edit-routine-r1']) {
        expect(screen.getByTestId(control), control).toBeDisabled();
      }

      first.resolve({ ...CLEANING, active: false });
      await waitFor(() => expect(screen.getByTestId('edit-routine-r1')).toBeEnabled());
      expect(await routineMenuItem('r1', 'delete-routine')).not.toHaveAttribute('aria-disabled', 'true');
    });

    it('RoutinesPage_WritesOfDifferentKindsOnTwoCards_KeepEachCardWaitingUntilItsOwnAnswer', async () => {
      const activation = deferred<Routine>();
      const testMode = deferred<Routine>();
      const other = routine({ id: 'r5', name: 'Altra routine' });
      vi.mocked(routinesApi.getAll).mockResolvedValue([CLEANING, other]);
      vi.mocked(routinesApi.setActive).mockReturnValueOnce(activation.promise);
      vi.mocked(routinesApi.setTestMode).mockReturnValueOnce(testMode.promise);
      renderPage();

      fireEvent.click(await screen.findByTestId('toggle-active-r1'));
      await waitFor(() => expect(screen.getByTestId('edit-routine-r1')).toBeDisabled());
      fireEvent.click(await routineMenuItem('r5', 'toggle-test-mode'));
      await waitFor(() => expect(screen.getByTestId('edit-routine-r5')).toBeDisabled());
      expect(screen.getByTestId('edit-routine-r1')).toBeDisabled();

      testMode.resolve({ ...other, testMode: true });
      await waitFor(() => expect(screen.getByTestId('edit-routine-r5')).toBeEnabled());
      expect(screen.getByTestId('edit-routine-r1')).toBeDisabled();

      activation.resolve({ ...CLEANING, active: false });
      await waitFor(() => expect(screen.getByTestId('edit-routine-r1')).toBeEnabled());
    });
  });

  describe('the library', () => {
    it.each([
      [0, 'Pulizia al check-out', 'CheckinOccurred', 0, 'CreateCleaningRequest'],
      [1, "Istruzioni prima dell'arrivo", 'BeforeCheckin', 2, 'MessageToGuest'],
      [2, 'Richiesta di recensione', 'AfterCheckout', 1, 'RequestReview'],
      [3, "Promemoria documenti prima dell'arrivo", 'BeforeCheckin', 3, 'MessageToGuest'],
    ])('reviews template %s before saving it paused and preserves its authorized event and actions', async (index, name, eventType, days, type) => {
      vi.mocked(routinesApi.create).mockResolvedValue(routine({ id: 'draft', active: false, testMode: true }));
      renderPage();
      fireEvent.click(await screen.findByTestId('open-library-button'));
      const card = await screen.findByTestId(`library-template-${index}`);
      expect(card).toHaveTextContent(String(name));
      fireEvent.click(screen.getByTestId(`configure-template-${index}`));
      expect(await screen.findByTestId('routine-name-input')).toHaveValue(name);
      expect(routinesApi.create).not.toHaveBeenCalled();
      expect(routinesApi.setActive).not.toHaveBeenCalled();
      fireEvent.click(screen.getByTestId('save-routine-button'));
      await waitFor(() => expect(routinesApi.create).toHaveBeenCalledTimes(1));
      expect(routinesApi.create).toHaveBeenCalledWith(expect.objectContaining({
        name, eventType, eventConfig: eventType === 'CheckinOccurred' ? {} : { days, hours: 0 }, actions: [expect.objectContaining({ type })],
        agentObjective: expect.any(String), active: false, testMode: true, condition: {},
      }));
      await waitFor(() => expect(screen.getByTestId('inactive-tab')).toHaveAttribute('aria-pressed', 'true'));
    });

    it('shows unavailable actions and document reminder scope before configuration', async () => {
      renderPage();
      fireEvent.click(await screen.findByTestId('open-library-button'));
      expect(await screen.findByTestId('template-unavailable-1')).toHaveTextContent('soltanto in simulazione');
      expect(screen.getByTestId('library-template-3')).toHaveTextContent('Chi li ha già mandati non riceve nulla');
      expect(screen.getByTestId('library-template-2')).toHaveTextContent('1 giorno');
      expect(screen.getByTestId('template-note-0')).toHaveTextContent('gli altri restano come ora');
      expect(routinesApi.create).not.toHaveBeenCalled();
    });

    it('RoutineLibrary_SetupCleaners_OpensTheLayerOverTheLibraryWithTheProperties', async () => {
      vi.mocked(useWorkspace).mockReturnValue({
        contexts: [],
        activeContext: 'short-rent',
        isReady: true,
        setActiveContext: vi.fn(),
        hasPermission: () => false,
        getDefaultRoute: () => '/app/short-rent',
      });
      renderPage();

      fireEvent.click(await screen.findByTestId('open-library-button'));
      fireEvent.click(await screen.findByTestId('setup-cleaners-0'));

      expect(await screen.findByTestId('bulk-cleaning-dialog')).toBeInTheDocument();
      expect(await screen.findByTestId('bulk-cleaning-property-p1')).toBeInTheDocument();
      expect(screen.getByTestId('library-template-0')).toBeInTheDocument();
      expect(screen.queryByTestId('setup-cleaners-1')).not.toBeInTheDocument();
    });

    it('keeps the configured template open when the server refuses to save it', async () => {
      vi.mocked(routinesApi.create).mockRejectedValue(httpError(403, { code: 'routines_need_org_scope' }));
      renderPage();
      fireEvent.click(await screen.findByTestId('open-library-button'));
      fireEvent.click(await screen.findByTestId('configure-template-2'));
      fireEvent.click(await screen.findByTestId('save-routine-button'));
      await waitFor(() => expect(toast.error).toHaveBeenCalled());
      expect(screen.getByTestId('routine-name-input')).toHaveValue('Richiesta di recensione');
      expect(toast.success).not.toHaveBeenCalled();
    });
  });

  describe('previewing a booking', () => {
    function bookingAccess(allowed: boolean) {
      vi.mocked(useWorkspace).mockReturnValue({
        activeContext: 'short-rent', contexts: [], isReady: true, setActiveContext: vi.fn(),
        getDefaultRoute: () => ROUTINES_PATH, hasPermission: () => allowed,
      });
    }
    it('does not request a booking list without booking.read', async () => {
      bookingAccess(false);
      const search = vi.spyOn(bookingsApi, 'search');
      try {
        renderPage();
        fireEvent.click(await screen.findByTestId('simulate-r1'));
        expect(screen.getByRole('dialog')).toHaveTextContent(i18n.t('routines.flow.noBookingAccess'));
        expect(search).not.toHaveBeenCalled();
        expect(routinesApi.simulate).not.toHaveBeenCalled();
      } finally { search.mockRestore(); }
    });

    it('shows a refused preview and a blocked action without activating or running the routine', async () => {
      bookingAccess(true);
      const search = vi.spyOn(bookingsApi, 'search').mockResolvedValue({
        page: 1, pageSize: 25, totalCount: 1,
        items: [{ id: 'stay', bookingCode: 'ROMA1-00200', checkInDate: '2026-11-18' } as BookingListItem],
      });
      vi.mocked(routinesApi.simulate)
        .mockRejectedValueOnce(httpError(403, { code: 'routines_need_org_scope' }))
        .mockResolvedValue({ routineId: 'r1', routineName: CLEANING.name, conditionsMatched: true, wouldExecute: true,
          actions: [{ index: 0, type: 'CreateActivity', wouldBlock: true, code: 'routine_action_not_available' }] });
      try {
        renderPage();
        fireEvent.click(await screen.findByTestId('simulate-r1'));
        fireEvent.change(await screen.findByLabelText(i18n.t('routines.flow.chooseBooking')), { target: { value: 'stay' } });
        const simulate = screen.getByRole('button', { name: i18n.t('routines.flow.try') });
        fireEvent.click(simulate);
        expect(await screen.findByRole('alert')).toHaveTextContent('serve poterli vedere tutti');
        fireEvent.click(simulate);
        expect(await screen.findByText(i18n.t('routines.flow.blocked'))).toBeVisible();
        expect(routinesApi.simulate).toHaveBeenCalledWith('r1', { bookingId: 'stay' });
        expect(routinesApi.setActive).not.toHaveBeenCalled();
        expect(routinesApi.setTestMode).not.toHaveBeenCalled();
      } finally { search.mockRestore(); }
    });

    async function simulateWith(result: RoutineSimulationResult) {
      bookingAccess(true);
      const search = vi.spyOn(bookingsApi, 'search').mockResolvedValue({
        page: 1, pageSize: 25, totalCount: 1,
        items: [{ id: 'stay', bookingCode: 'ROMA1-00200', checkInDate: '2026-11-18' } as BookingListItem],
      });
      vi.mocked(routinesApi.simulate).mockResolvedValue(result);
      renderPage();
      fireEvent.click(await screen.findByTestId('simulate-r1'));
      fireEvent.change(await screen.findByLabelText(i18n.t('routines.flow.chooseBooking')), { target: { value: 'stay' } });
      fireEvent.click(screen.getByRole('button', { name: i18n.t('routines.flow.try') }));
      await screen.findByText(i18n.t('routines.flow.result'));
      return search;
    }

    const supplierCleaning = {
      kind: 'Supplier' as const, name: 'Pulizie Rapide Srl', trustedSupplier: true, scheduledStartUtc: '2026-11-21T09:00:00Z', timeZone: 'Europe/Rome',
      durationMinutes: 120, priceCents: 7500, currency: 'EUR', supplierMustAccept: true, backupSuppliers: true, mustAcceptCode: 'auto_accept_off',
    };

    it('names the supplier a real event would ask, and says it has to accept', async () => {
      const search = await simulateWith({ routineId: 'r1', routineName: CLEANING.name, conditionsMatched: true, wouldExecute: true,
        actions: [{ index: 0, type: 'CreateCleaningRequest', wouldBlock: false, code: null, cleaning: supplierCleaning }], testMode: false, active: true });
      try {
        const action = screen.getByTestId('simulation-action-0');
        expect(action).toHaveTextContent(i18n.t('routines.flow.possible'));
        const cleaning = screen.getByTestId('simulation-cleaning');
        expect(cleaning).toHaveTextContent(i18n.t('routines.flow.cleaning.supplier', { name: 'Pulizie Rapide Srl' }));
        expect(cleaning).toHaveTextContent(i18n.t('routines.flow.cleaning.trusted'));
        expect(cleaning).toHaveTextContent(i18n.t('routines.flow.cleaning.mustAccept'));
        expect(cleaning).toHaveTextContent(i18n.t('routines.flow.cleaning.mustAcceptWhy.off'));
        expect(cleaning).toHaveTextContent(i18n.t('routines.flow.cleaning.backups'));
        expect(screen.queryByTestId('simulation-cleaning-auto-accept')).not.toBeInTheDocument();
        expect(cleaning).toHaveTextContent('10:00');
        expect(cleaning).toHaveTextContent('75,00');
        expect(screen.queryByTestId('simulation-test-mode')).not.toBeInTheDocument();
      } finally { search.mockRestore(); }
    });

    it('says a trusted supplier with a free time takes the cleaning at once', async () => {
      const search = await simulateWith({ routineId: 'r1', routineName: CLEANING.name, conditionsMatched: true, wouldExecute: true,
        actions: [{ index: 0, type: 'CreateCleaningRequest', wouldBlock: false, code: null,
          cleaning: { ...supplierCleaning, supplierMustAccept: false, backupSuppliers: false, mustAcceptCode: null } }], testMode: false, active: true });
      try {
        const cleaning = screen.getByTestId('simulation-cleaning');
        expect(screen.getByTestId('simulation-cleaning-auto-accept')).toHaveTextContent(i18n.t('routines.flow.cleaning.autoAccept'));
        expect(cleaning).not.toHaveTextContent(i18n.t('routines.flow.cleaning.mustAccept'));
        expect(cleaning).not.toHaveTextContent(i18n.t('routines.flow.cleaning.backups'));
      } finally { search.mockRestore(); }
    });

    it('says a marketplace supplier always has to accept', async () => {
      const search = await simulateWith({ routineId: 'r1', routineName: CLEANING.name, conditionsMatched: true, wouldExecute: true,
        actions: [{ index: 0, type: 'CreateCleaningRequest', wouldBlock: false, code: null,
          cleaning: { ...supplierCleaning, trustedSupplier: false, mustAcceptCode: 'auto_accept_not_trusted' } }], testMode: false, active: true });
      try {
        const cleaning = screen.getByTestId('simulation-cleaning');
        expect(cleaning).toHaveTextContent(i18n.t('routines.flow.cleaning.marketplace'));
        expect(cleaning).toHaveTextContent(i18n.t('routines.flow.cleaning.mustAcceptWhy.notTrusted'));
      } finally { search.mockRestore(); }
    });

    it('says why the cleaning would not start, instead of promising it', async () => {
      const search = await simulateWith({ routineId: 'r1', routineName: CLEANING.name, conditionsMatched: true, wouldExecute: true,
        actions: [{ index: 0, type: 'CreateCleaningRequest', wouldBlock: true, code: 'cleaning_supplier_currency_mismatch', cleaning: null }] });
      try {
        expect(screen.getByText(i18n.t('routines.flow.matchedWithIssues'))).toBeVisible();
        const action = screen.getByTestId('simulation-action-0');
        expect(action).toHaveTextContent(i18n.t('routines.flow.blocked'));
        expect(action).toHaveTextContent(i18n.t('routines.flow.why.cleaningSupplierCurrencyMismatch'));
        expect(action).not.toHaveTextContent(i18n.t('routines.flow.possible'));
        expect(screen.queryByTestId('simulation-cleaning')).not.toBeInTheDocument();
      } finally { search.mockRestore(); }
    });

    it('tells that a routine in test mode or switched off would do nothing for real', async () => {
      const search = await simulateWith({ routineId: 'r1', routineName: CLEANING.name, conditionsMatched: true, wouldExecute: true,
        actions: [{ index: 0, type: 'CreateCleaningRequest', wouldBlock: false, code: null, cleaning: { ...supplierCleaning, name: 'Anna', trustedSupplier: false, supplierMustAccept: false, backupSuppliers: false } }],
        testMode: true, active: false });
      try {
        expect(screen.getByTestId('simulation-test-mode')).toHaveTextContent(i18n.t('routines.flow.testModeNotice'));
        expect(screen.getByTestId('simulation-inactive')).toHaveTextContent(i18n.t('routines.flow.inactiveNotice'));
        expect(screen.getByTestId('simulation-action-0')).toHaveTextContent(i18n.t('routines.flow.simulatedOnly'));
        const cleaning = screen.getByTestId('simulation-cleaning');
        expect(cleaning).toHaveTextContent(i18n.t('routines.flow.cleaning.supplier', { name: 'Anna' }));
        expect(cleaning).toHaveTextContent(i18n.t('routines.flow.cleaning.autoAccept'));
        expect(cleaning).not.toHaveTextContent(i18n.t('routines.flow.cleaning.mustAccept'));
      } finally { search.mockRestore(); }
    });

    it('says the routine would not run without the AI module', async () => {
      const search = await simulateWith({ routineId: 'r1', routineName: CLEANING.name, conditionsMatched: true, wouldExecute: false,
        actions: [{ index: 0, type: 'CreateCleaningRequest', wouldBlock: false, code: null }], code: 'routine_ai_subscription_required' });
      try {
        expect(screen.getByText(i18n.t('routines.flow.why.aiModuleRequired'))).toBeVisible();
        expect(screen.getByTestId('simulation-action-0')).toHaveTextContent(i18n.t('routines.flow.skippedAction'));
      } finally { search.mockRestore(); }
    });
  });

  describe('the log and the deletion', () => {
    it('ExecutionLog_ActionsOfARunInTestMode_AreToldAsSimulatedAndAWaitIsNotAFailure', async () => {
      const waiting: RoutineExecution = {
        id: 'e1',
        orgId: 'org-1',
        routineId: 'r1',
        eventId: 'ev-1',
        startedAt: '2026-11-10T08:00:00Z',
        completedAt: null,
        outcome: 'Waiting',
        resumeAt: '2026-11-11T08:00:00Z',
        resultJson: JSON.stringify({ actions: [{ index: 0, type: 'Wait', outcome: 'waiting' }], nextActionIndex: 1 }),
      };
      const simulated: RoutineExecution = {
        id: 'e2',
        orgId: 'org-1',
        routineId: 'r1',
        eventId: 'ev-2',
        startedAt: '2026-11-09T08:00:00Z',
        completedAt: '2026-11-09T08:00:01Z',
        outcome: 'Success',
        resumeAt: null,
        resultJson: JSON.stringify({ actions: [{ index: 0, type: 'CreateActivity', outcome: 'simulated' }], nextActionIndex: 1 }),
      };
      const blocked: RoutineExecution = {
        ...simulated,
        id: 'e3',
        eventId: 'ev-3',
        outcome: 'Failed',
        resultJson: JSON.stringify({ actions: [{ index: 0, type: 'SendAccessCode', outcome: 'failed', code: 'routine_action_not_available' }], nextActionIndex: 0 }),
      };
      vi.mocked(routinesApi.getExecutions).mockResolvedValue([waiting, simulated, blocked]);
      renderPage();

      fireEvent.click(await screen.findByTestId('show-log-r1'));

      const waitingRow = await screen.findByTestId('execution-e1');
      expect(waitingRow).toHaveTextContent('In attesa');
      expect(waitingRow).toHaveTextContent('Riprende il');
      expect(screen.getByTestId('execution-actions-e2')).toHaveTextContent('Crea un promemoria manuale: Simulata: non è stato fatto nulla');
      expect(screen.getByTestId('execution-e3')).toHaveTextContent('Non riuscita');
      expect(screen.getByTestId('execution-actions-e3')).toHaveTextContent('L\'azione non è ancora disponibile: non ha fatto nulla.');
      for (const row of [waitingRow, screen.getByTestId('execution-e2'), screen.getByTestId('execution-e3')]) {
        expect(row).not.toHaveTextContent(/Success|Failed|Waiting|routine_action_not_available/);
      }
    });

    it('ExecutionLog_ActionsThatHadNothingToDoOrCouldNotRun_AreToldInWordsAndNeverAsARawCode', async () => {
      const run = (id: string, outcome: string, action: { type: string; outcome: string; code: string }): RoutineExecution => ({
        id,
        orgId: 'org-1',
        routineId: 'r1',
        eventId: `ev-${id}`,
        startedAt: '2026-11-09T08:00:00Z',
        completedAt: '2026-11-09T08:00:01Z',
        outcome,
        resumeAt: null,
        resultJson: JSON.stringify({ actions: [{ index: 0, ...action }], nextActionIndex: 1 }),
      });
      vi.mocked(routinesApi.getExecutions).mockResolvedValue([
        run('k1', 'Success', { type: 'RequestReview', outcome: 'skipped', code: 'not_direct' }),
        run('k2', 'Failed', { type: 'RequestReview', outcome: 'failed', code: 'review_invite_not_sent' }),
        run('k3', 'Success', { type: 'CreateCleaningRequest', outcome: 'blocked', code: 'routine_cleaning_not_configured' }),
        run('k4', 'Failed', { type: 'CreateCleaningRequest', outcome: 'failed', code: 'service_request_supplier_inactive' }),
        run('k5', 'Failed', { type: 'RequestReview', outcome: 'failed', code: 'routine_review_needs_booking' }),
        run('k6', 'Success', { type: 'RequestReview', outcome: 'skipped', code: 'already_invited' }),
        run('k7', 'Failed', { type: 'CreateCleaningRequest', outcome: 'failed', code: 'supplier_commitment_conflict' }),
      ]);
      renderPage();

      fireEvent.click(await screen.findByTestId('show-log-r1'));

      const skipped = await screen.findByTestId('execution-outcome-k1');
      expect(skipped).toHaveTextContent('Nulla da fare');
      expect(skipped).toHaveAttribute('data-tone', 'neutral');
      expect(screen.getByTestId('execution-actions-k1')).toHaveTextContent(
        "Richiedi recensione: Saltata: non c'era niente da fare - La prenotazione non arriva dal tuo sito di prenotazione",
      );
      expect(screen.getByTestId('execution-actions-k6')).toHaveTextContent("L'invito per questa prenotazione è già stato inviato");
      expect(screen.getByTestId('execution-outcome-k2')).toHaveTextContent('Non riuscita');
      expect(screen.getByTestId('execution-actions-k2')).toHaveTextContent("L'email di invito non è partita");
      expect(screen.getByTestId('execution-actions-k2')).toHaveTextContent('a mano');
      expect(screen.getByTestId('execution-outcome-k3')).toHaveTextContent('Bloccata');
      expect(screen.getByTestId('execution-actions-k3')).toHaveTextContent('Crea la pulizia: Bloccata - Questo immobile non ha chi pulisce');
      expect(screen.getByTestId('execution-actions-k4')).toHaveTextContent('Il fornitore scelto per le pulizie è sospeso o non è attivo');
      expect(screen.getByTestId('execution-actions-k4')).toHaveTextContent('Pulizia da richiedere');
      expect(screen.getByTestId('execution-actions-k7')).toHaveTextContent('La pulizia non si è potuta creare');
      expect(screen.getByTestId('execution-actions-k7')).toHaveTextContent('Pulizia da richiedere');
      expect(screen.getByTestId('execution-actions-k5')).toHaveTextContent('La richiesta di recensione si fa per una prenotazione');
      for (const id of ['k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7']) {
        expect(screen.getByTestId(`execution-${id}`)).not.toHaveTextContent(
          /not_direct|review_invite_not_sent|routine_cleaning_not_configured|service_request_supplier_inactive|routine_review_needs_booking|already_invited|supplier_commitment_conflict|skipped/,
        );
      }
    });

    it('ExecutionLog_RunThatDidNothingForReal_IsNotAGreenCompleted', async () => {
      const run = (id: string, actions: Array<{ type: string; outcome: string; code?: string }>): RoutineExecution => ({
        id,
        orgId: 'org-1',
        routineId: 'r1',
        eventId: `ev-${id}`,
        startedAt: '2026-11-09T08:00:00Z',
        completedAt: '2026-11-09T08:00:01Z',
        outcome: 'Success',
        resumeAt: null,
        resultJson: JSON.stringify({ actions: actions.map((action, index) => ({ index, ...action })), nextActionIndex: actions.length }),
      });
      vi.mocked(routinesApi.getExecutions).mockResolvedValue([
        run('d1', [{ type: 'CreateActivity', outcome: 'done' }]),
        run('s1', [{ type: 'CreateActivity', outcome: 'simulated' }]),
        run('b1', [{ type: 'MessageToGuest', outcome: 'blocked', code: 'airbnb_not_confirmed' }]),
      ]);
      renderPage();

      fireEvent.click(await screen.findByTestId('show-log-r1'));

      const done = await screen.findByTestId('execution-outcome-d1');
      expect(done).toHaveTextContent('Completata');
      expect(done).toHaveAttribute('data-tone', 'success');
      const simulated = screen.getByTestId('execution-outcome-s1');
      expect(simulated).toHaveTextContent('Simulata');
      expect(simulated).not.toHaveTextContent('Completata');
      expect(simulated).toHaveAttribute('data-tone', 'neutral');
      const blocked = screen.getByTestId('execution-outcome-b1');
      expect(blocked).toHaveTextContent('Bloccata');
      expect(blocked).not.toHaveTextContent('Completata');
      expect(blocked).toHaveAttribute('data-tone', 'neutral');
    });

    it('RoutinesPage_DeleteAfterConfirming_DeletesTheRoutineAndSaysThatItsLogGoesToo', async () => {
      vi.mocked(routinesApi.delete).mockResolvedValue(undefined);
      renderPage();

      fireEvent.click(await routineMenuItem('r1', 'delete-routine'));

      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveTextContent('Vuoi eliminare la routine «Pulizia al check-out»?');
      expect(dialog).toHaveTextContent('Si cancella anche il registro delle sue esecuzioni.');
      expect(routinesApi.delete).not.toHaveBeenCalled();

      fireEvent.click(within(dialog).getByRole('button', { name: 'Elimina' }));
      await waitFor(() => expect(routinesApi.delete).toHaveBeenCalledWith('r1'));
    });
  });
});

describe('the route of the routines page (E01/F04/US02/T01, behind the flag routines)', () => {
  const entry = ROUTE_MANIFEST.find((candidate) => candidate.path === ROUTINES_PATH);
  const holding =
    (...granted: string[]) =>
    (_context: string, permission: string) =>
      granted.includes(permission);

  const ON = { routines: true };

  it('RoutinesRoute_Manifest_IsASettingOfTheAdministratorsThatNeedsToWriteTheProperties', () => {
    expect(entry).toBeDefined();
    expect(entry?.context).toBe('short-rent');
    expect(entry?.requiredPermissions).toEqual(['property.write']);
    expect(entry?.featureFlag).toBe('routines');
    expect(entry?.navKey).toBe('nav.routines');
    expect(entry?.navParent).toBe('/app/short-rent/settings');
    expect(entry?.orgBillingAdmin).toBe(true);
    expect(entry?.adminOnly).toBe(true);
    expect(entry?.navPlacement).toBeUndefined();
    expect(entry?.navGroup).toBeUndefined();
    expect(i18n.getFixedT('it')('nav.routines')).toBe('Routine AI');
    expect(i18n.getFixedT('en')('nav.routines')).toBe('AI routines');
  });

  it('RoutinesRoute_Flag_IsOffByDefaultWhileLoadingAndWhenTheAnswerIsNotTrue', () => {
    expect(DEFAULT_FEATURE_FLAGS.routines).toBe(false);
    expect(parseFeatureFlags(undefined).routines).toBe(false);
    expect(parseFeatureFlags({ routines: 'true' }).routines).toBe(false);
    expect(parseFeatureFlags({ routines: true }).routines).toBe(true);
    expect(isFeatureEnabled(undefined, 'routines')).toBe(false);
  });

  it('RoutinesRoute_FlagOff_TheEntryIsInNoMenuForAnyone', () => {
    const everything = holding('property.read', 'property.write', 'booking.read', 'booking.write', 'approval.decide', 'org.billing.admin');

    for (const features of [undefined, {}, { routines: false }]) {
      expect(entry && isEntryFeatureEnabled(entry, features)).toBe(false);
      expect(getVisibleNavEntries('short-rent', everything, features).map((page) => page.path)).not.toContain(ROUTINES_PATH);
      expect(getSecondaryNavEntries('short-rent', everything, features).map((page) => page.path)).not.toContain(ROUTINES_PATH);
      expect(getNavChildren('/app/short-rent/settings/ai', everything, features).map((page) => page.path)).not.toContain(ROUTINES_PATH);
    }
  });

  it('RoutinesRoute_FlagOn_IsInTheSettingsOnlyForTheAdministratorsWhoMayWriteTheProperties', () => {
    const admin = holding('property.read', 'property.write', 'booking.read', 'org.billing.admin');
    const writer = holding('property.read', 'property.write', 'booking.read');
    const reader = holding('property.read', 'booking.read', 'org.billing.admin');

    expect(entry && isEntryFeatureEnabled(entry, ON)).toBe(true);
    expect(entry && hasEntryPermission(entry, admin)).toBe(true);
    expect(entry && hasEntryPermission(entry, writer)).toBe(false);
    expect(entry && hasEntryPermission(entry, reader)).toBe(false);
    expect(getNavChildren('/app/short-rent/settings', admin, ON).map((page) => page.path)).toContain(ROUTINES_PATH);
    for (const denied of [writer, reader]) {
      expect(getNavChildren('/app/short-rent/settings', denied, ON).map((page) => page.path)).not.toContain(ROUTINES_PATH);
    }
    for (const user of [admin, writer, reader]) {
      expect(getVisibleNavEntries('short-rent', user, ON).map((page) => page.path)).not.toContain(ROUTINES_PATH);
      expect(getSecondaryNavEntries('short-rent', user, ON).map((page) => page.path)).not.toContain(ROUTINES_PATH);
    }
  });

  it('RoutinesRoute_LoadsAPageThatIsAComponent', async () => {
    const loaded = await entry!.component();

    expect(typeof loaded.default).toBe('function');
  }, 30_000);

  describe('as the app builds it: the page of the manifest behind its guard (permissions and flag)', () => {
    const shortRent: ContextBootstrapDto = {
      contextKey: 'short-rent',
      displayName: 'Affitti brevi',
      roleKey: 'property_owner',
      permissions: ['property.read', 'property.write'],
      defaultRoute: '/app/short-rent',
    };

    function Address() {
      const { pathname } = useLocation();
      return <p data-testid="address">{pathname}</p>;
    }

    function renderRoute(flags: { routines: boolean; isLoading?: boolean }, permissions: string[] = ['property.read', 'property.write']) {
      vi.mocked(useWorkspace).mockReturnValue({
        contexts: [{ ...shortRent, permissions }],
        activeContext: 'short-rent',
        isReady: true,
        setActiveContext: vi.fn(),
        hasPermission: (_context, permission) => permissions.includes(permission),
        getDefaultRoute: () => '/app/short-rent',
      });
      return render(
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, routines: flags.routines }, isLoading: flags.isLoading ?? false }}>
          <MemoryRouter initialEntries={[ROUTINES_PATH]}>
            <Routes>
              <Route path="/app/short-rent" element={<p>home of the area</p>} />
              <Route
                path={ROUTINES_PATH}
                element={
                  <ContextRouteGuard contextKey="short-rent" requiredPermissions={entry!.requiredPermissions} featureFlag={entry!.featureFlag}>
                    <p>routines page</p>
                  </ContextRouteGuard>
                }
              />
            </Routes>
            <Address />
          </MemoryRouter>
        </FeatureFlagsContext.Provider>,
      );
    }

    beforeEach(() => vi.clearAllMocks());
    afterEach(() => cleanup());

    it('RoutinesRoute_FlagOn_OpensThePage', () => {
      renderRoute({ routines: true });

      expect(screen.getByText('routines page')).toBeInTheDocument();
    });

    it('RoutinesRoute_FlagOff_NoPageAndTheAddressGoesToTheHomeOfTheArea', () => {
      renderRoute({ routines: false });

      expect(screen.queryByText('routines page')).not.toBeInTheDocument();
      expect(screen.getByTestId('address')).toHaveTextContent('/app/short-rent');
      expect(screen.getByText('home of the area')).toBeInTheDocument();
      expect(routinesApi.getAll).not.toHaveBeenCalled();
    });

    it('RoutinesRoute_FlagStillLoading_WaitsBeforeDeciding', () => {
      renderRoute({ routines: false, isLoading: true });

      expect(screen.queryByText('routines page')).not.toBeInTheDocument();
      expect(screen.queryByText('home of the area')).not.toBeInTheDocument();
    });

    it('RoutinesRoute_FlagOnButNoPermissionToWrite_NoPage', () => {
      renderRoute({ routines: true }, ['property.read']);

      expect(screen.queryByText('routines page')).not.toBeInTheDocument();
    });
  });
});
