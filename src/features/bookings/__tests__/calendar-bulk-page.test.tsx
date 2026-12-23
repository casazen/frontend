import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';
import i18n from '@/i18n/config';
import { calendarChangesApi } from '@/api/calendar-changes.api';
import { calendarDaysApi } from '@/api/calendar-days.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { useProperties } from '@/queries/use-properties';
import { freezeClock } from '@/test/clock';
import type { CalendarChange, CalendarChangePreview } from '@/types/calendar-changes.types';
import { stubViewportWidth } from '@/test/viewport';
import { BulkChangeWizard, CalendarBulkPage } from '../calendar-bulk-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: { id: 'user-1' }, org: { id: 'org-1' } }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: vi.fn() }));
vi.mock('@/api/calendar-changes.api', () => ({ calendarChangesApi: { apply: vi.fn(), get: vi.fn(), retry: vi.fn(), list: vi.fn(), preview: vi.fn() } }));
vi.mock('@/api/calendar-days.api', () => ({ calendarDaysApi: { getDays: vi.fn() } }));
vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: ReactNode }) => createElement('div', null, children) }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));

const WAIT = { timeout: 5000 };

const PREVIEW: CalendarChangePreview = {
  days: 62,
  changedDays: 60,
  unchangedDays: 0,
  takenDays: 2,
  skippedPastDays: 0,
  estimatedQuotaUnits: 3,
  warnings: [{ code: 'property_not_mirrored', propertyId: 'p2', message: 'x' }],
  properties: [
    {
      propertyId: 'p1',
      name: 'Villa Mare',
      mirrored: true,
      days: 31,
      changedDays: 30,
      unchangedDays: 0,
      takenDays: 1,
      skippedPastDays: 0,
      estimatedQuotaUnits: 3,
      samples: [
        {
          date: '2026-09-12',
          before: { priceCents: 10000, minNights: 1, closedToArrival: false, closedToDeparture: false },
          after: { priceCents: 12050, minNights: 1, closedToArrival: false, closedToDeparture: false },
        },
      ],
    },
    { propertyId: 'p2', name: 'Casa Lago', mirrored: false, days: 31, changedDays: 30, unchangedDays: 0, takenDays: 1, skippedPastDays: 0, estimatedQuotaUnits: 0, samples: [] },
  ],
};

const CHANGE: CalendarChange = {
  id: 'c1',
  kind: 'Bulk',
  state: 'Queued',
  requestedAt: '2026-09-12T10:00:00Z',
  propertyCount: 2,
  dayCount: 62,
  quotaUnitsEstimated: 3,
  properties: [
    { propertyId: 'p1', state: 'Pending', chunkCount: 1 },
    { propertyId: 'p2', state: 'Skipped', chunkCount: 0 },
  ],
};

function problemError(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, { status, statusText: '', headers: {}, config, data });
}

function renderPage(permissions: string[] = ['property.read', 'property.write'], connector = true, plannerCompact = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const workspace = { hasPermission: (context: string, permission: string) => context === 'short-rent' && permissions.includes(permission) } as unknown as WorkspaceContextValue;
  render(
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, octorateConnector: connector, plannerCompact }, isLoading: false }}>
        <WorkspaceContext.Provider value={workspace}>
          <MemoryRouter initialEntries={['/app/short-rent/bookings/calendar/bulk']}>
            <Routes>
              <Route path="/app/short-rent/bookings/calendar/bulk" element={<CalendarBulkPage />} />
              <Route path="/app/short-rent/bookings/calendar" element={<CalendarProbe />} />
            </Routes>
          </MemoryRouter>
        </WorkspaceContext.Provider>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

function CalendarProbe() {
  return <p>calendar-page{useLocation().search}</p>;
}

function renderWizard() {
  const workspace = { hasPermission: () => true } as unknown as WorkspaceContextValue;
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, octorateConnector: true, plannerCompact: true }, isLoading: false }}>
        <WorkspaceContext.Provider value={workspace}>
          <MemoryRouter><BulkChangeWizard /></MemoryRouter>
        </WorkspaceContext.Provider>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

const next = () => fireEvent.click(screen.getByTestId('bulk-wizard-next'));
const label = (key: string) => screen.getByLabelText(i18n.t(key));

async function chooseProperties() {
  const boxes = await screen.findAllByTestId('bulk-property', undefined, WAIT);
  fireEvent.click(boxes[0]);
  fireEvent.click(boxes[1]);
}

async function toSummary() {
  await chooseProperties();
  next();
  await screen.findByTestId('bulk-period-step', undefined, WAIT);
  next();
  fireEvent.click(await screen.findByTestId('bulk-rule-price-Set', undefined, WAIT));
  fireEvent.change(await screen.findByTestId('bulk-rule-price-input'), { target: { value: '120,5' } });
  next();
  await screen.findByTestId('bulk-summary-preview', undefined, WAIT);
}

describe('CalendarBulkPage (E08/F05/US03/T03, NF-78, NF-05)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    await i18n.changeLanguage('it');
    freezeClock('2026-09-12T10:00:00Z');
    vi.mocked(useProperties).mockReturnValue({
      data: [
        { id: 'p1', name: 'Villa Mare', city: 'Rimini' },
        { id: 'p2', name: 'Casa Lago', city: 'Como' },
      ],
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useProperties>);
    vi.mocked(calendarDaysApi.getDays).mockResolvedValue({
      today: '2026-09-12',
      properties: [
        { propertyId: 'p1', timezone: 'Europe/Rome', currency: 'EUR', mirrored: true, days: [] },
        { propertyId: 'p2', timezone: 'Europe/Rome', currency: 'EUR', mirrored: false, days: [] },
      ],
    });
    vi.mocked(calendarChangesApi.preview).mockResolvedValue(PREVIEW);
    vi.mocked(calendarChangesApi.apply).mockResolvedValue(CHANGE);
    vi.mocked(calendarChangesApi.get).mockResolvedValue(CHANGE);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('CalendarBulkPage_PropertiesStep_OffersTheShortRentPropertiesWithTheirConnection', { timeout: 30_000 }, async () => {
    renderPage();

    const connections = await screen.findAllByTestId('bulk-property-connection', undefined, WAIT);
    expect(connections[0]).toHaveTextContent('Collegato al tuo channel manager');
    expect(connections[1]).toHaveTextContent('Non collegato al tuo channel manager: la modifica resta in CasaZen.');
    next();
    expect(await screen.findByTestId('bulk-properties-problem', undefined, WAIT)).toHaveTextContent('Scegli almeno un immobile.');
  });

  it('CalendarBulkPage_WithoutTheRightToReadProperties_SaysNothingOfTheConnection_AndAsksForNoDays', { timeout: 30_000 }, async () => {
    renderPage(['property.write']);

    await screen.findAllByTestId('bulk-property', undefined, WAIT);
    expect(screen.queryByTestId('bulk-property-connection')).not.toBeInTheDocument();
    expect(calendarDaysApi.getDays).not.toHaveBeenCalled();
  });

  it('CalendarBulkPage_ConnectorOff_SaysNothingOfTheChannelManagerInTheStepsAndTheSummary', { timeout: 30_000 }, async () => {
    renderPage(['property.read', 'property.write'], false);
    await toSummary();

    const words = screen.getByTestId('bulk-summary-words');
    expect(words).toHaveTextContent('Cambieremo il prezzo di 60 giorni in tutto su 2 immobili in CasaZen.');
    expect(words.textContent).not.toMatch(/channel manager/i);
    expect(screen.queryByTestId('bulk-summary-quota')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('bulk-wizard-back'));
    fireEvent.click(screen.getByTestId('bulk-wizard-back'));
    fireEvent.click(screen.getByTestId('bulk-wizard-back'));
    await screen.findAllByTestId('bulk-property', undefined, WAIT);
    expect(screen.queryByTestId('bulk-property-connection')).not.toBeInTheDocument();
  });

  it('CalendarBulkPage_ConnectorOff_TheResultAsksForNoStateAndSaysNothingOfTheChannelManager', { timeout: 30_000 }, async () => {
    vi.mocked(calendarChangesApi.apply).mockResolvedValue({ ...CHANGE, state: 'Applied', properties: [{ propertyId: 'p1', state: 'Skipped', chunkCount: 0 }, { propertyId: 'p2', state: 'Skipped', chunkCount: 0 }] });
    renderPage(['property.read', 'property.write'], false);
    await toSummary();
    fireEvent.click(screen.getByTestId('bulk-wizard-apply'));

    expect(await screen.findByText('Modifica salvata in CasaZen', undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByTestId('calendar-change-saved')).toHaveTextContent('Salvato in CasaZen');
    expect(screen.queryByTestId('calendar-change-property')).not.toBeInTheDocument();
    expect(calendarChangesApi.get).not.toHaveBeenCalled();
    expect(screen.getByTestId('wizard-done-primary')).toHaveTextContent('Salva ed esci');
    expect(document.body.textContent).not.toMatch(/channel manager/i);
  });

  it('CalendarBulkPage_PeriodEntirelyPast_IsRefusedWithAPlainSentence_AndNothingGoesOn', { timeout: 30_000 }, async () => {
    renderPage();
    await chooseProperties();
    next();
    await screen.findByTestId('bulk-period-step', undefined, WAIT);

    fireEvent.change(label('booking.calendar.bulk.period.from'), { target: { value: '2026-09-01' } });
    fireEvent.change(label('booking.calendar.bulk.period.to'), { target: { value: '2026-09-11' } });
    next();

    expect(await screen.findAllByText('Questi giorni sono già passati: scegli giorni da oggi in poi.', undefined, WAIT)).not.toHaveLength(0);
    expect(screen.getByTestId('bulk-period-step')).toBeInTheDocument();
  });

  it('CalendarBulkPage_ChangesStep_NeedsAtLeastOneValueToChange', { timeout: 30_000 }, async () => {
    renderPage();
    await chooseProperties();
    next();
    await screen.findByTestId('bulk-period-step', undefined, WAIT);
    next();
    await screen.findByTestId('bulk-changes-step', undefined, WAIT);
    next();

    expect(await screen.findByTestId('bulk-changes-problem', undefined, WAIT)).toHaveTextContent('Cambia almeno un valore');
    expect(calendarChangesApi.preview).not.toHaveBeenCalled();
  });

  it('CalendarBulkPage_PriceThatIsNotValid_IsRefusedNextToTheField', { timeout: 30_000 }, async () => {
    renderPage();
    await chooseProperties();
    next();
    await screen.findByTestId('bulk-period-step', undefined, WAIT);
    next();
    fireEvent.click(await screen.findByTestId('bulk-rule-price-Set', undefined, WAIT));
    fireEvent.change(await screen.findByTestId('bulk-rule-price-input'), { target: { value: '120.505' } });
    next();

    expect(await screen.findAllByText('Il prezzo può avere al massimo due decimali.', undefined, WAIT)).not.toHaveLength(0);
    expect(calendarChangesApi.preview).not.toHaveBeenCalled();
  });

  it('CalendarBulkPage_Summary_SaysInPlainWordsWhatWillHappen_AndSendsNothingBeforeApply', { timeout: 30_000 }, async () => {
    renderPage();
    await toSummary();

    expect(calendarChangesApi.preview).toHaveBeenCalledTimes(1);
    expect(vi.mocked(calendarChangesApi.preview).mock.calls[0][0]).toMatchObject({
      propertyIds: ['p1', 'p2'],
      from: '2026-09-12',
      to: '2026-10-11',
      price: { action: 'Set', value: 120.5 },
      minNights: { action: 'Keep' },
    });
    const words = screen.getByTestId('bulk-summary-words');
    expect(words).toHaveTextContent('Cambieremo il prezzo di 60 giorni in tutto su 2 immobili in CasaZen.');
    expect(words).toHaveTextContent('Per Villa Mare la modifica viene inviata anche al tuo channel manager (circa 3 chiamate).');
    expect(words).toHaveTextContent('Casa Lago non è collegato al tuo channel manager: la sua modifica resta in CasaZen.');
    expect(screen.getByTestId('bulk-summary-quota')).toHaveTextContent('è solo una stima');
    const cards = screen.getAllByTestId('bulk-summary-property');
    expect(cards[0]).toHaveTextContent('30 giorni cambiano');
    expect(cards[0]).toHaveTextContent(/120,50.*a notte/);
    expect(screen.getByTestId('bulk-wizard-apply')).toHaveTextContent('Conferma 60 notti');
    expect(within(cards[0]).getByTestId('bulk-summary-taken')).toHaveTextContent('1 notte occupata');
    expect((within(cards[0]).getByTestId('bulk-summary-sample').textContent ?? '').replace(/\s/g, ' ')).toContain('Prezzo: 100 € → 120,50 €');
    expect(calendarChangesApi.apply).not.toHaveBeenCalled();
    expect(screen.getAllByRole('link', { name: /Modifica/ }).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByTestId('bulk-wizard-apply')).toBeEnabled();
  });

  it.each([
    [20, 'Cambieremo il prezzo di 20 giorni su 1 immobile in CasaZen.'],
    [1, 'Cambieremo il prezzo di 1 giorno su 1 immobile in CasaZen.'],
  ])('CalendarBulkPage_Summary_TheHeadlineCountsTheDaysThatChange_%i_NotTheDaysOfThePeriod', { timeout: 30_000 }, async (changedDays, headline) => {
    vi.mocked(calendarChangesApi.preview).mockResolvedValue({
      ...PREVIEW,
      days: 31,
      changedDays,
      unchangedDays: 6,
      skippedPastDays: 5,
      warnings: [],
      properties: [{ ...PREVIEW.properties[0], days: 31, changedDays, unchangedDays: 6, skippedPastDays: 5 }],
    });
    renderPage();
    await toSummary();

    expect(screen.getByTestId('bulk-summary-headline')).toHaveTextContent(headline);
    expect(screen.getByTestId('bulk-summary-words').textContent).not.toContain('31 giorni');
  });

  it('CalendarBulkPage_Summary_WhenNoDayWouldChange_SaysSoAndHasNoHeadline', { timeout: 30_000 }, async () => {
    vi.mocked(calendarChangesApi.preview).mockResolvedValue({
      ...PREVIEW,
      changedDays: 0,
      unchangedDays: 62,
      warnings: [],
      properties: PREVIEW.properties.map((property) => ({ ...property, changedDays: 0, unchangedDays: 31, samples: [] })),
    });
    renderPage();
    await toSummary();

    expect(screen.getByTestId('bulk-summary-nothing')).toHaveTextContent('Nessun giorno cambierebbe');
    expect(screen.queryByTestId('bulk-summary-headline')).not.toBeInTheDocument();
    expect(screen.getByTestId('bulk-wizard-apply')).toBeDisabled();
  });

  it('CalendarBulkPage_Summary_TellsThePricesInTheCurrencyOfEachProperty_EvenWithoutTheDayLayer', { timeout: 30_000 }, async () => {
    // A property in Swiss francs: its prices are never told in euros because the day layer is not there (no right to read it asks nothing), as the list of the properties has the currency.
    vi.mocked(useProperties).mockReturnValue({
      data: [
        { id: 'p1', name: 'Villa Mare', city: 'Lugano', currency: 'CHF' },
        { id: 'p2', name: 'Casa Lago', city: 'Como', currency: 'EUR' },
      ],
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useProperties>);
    renderPage(['property.write']);
    await toSummary();

    expect(calendarDaysApi.getDays).not.toHaveBeenCalled();
    const sample = (within(screen.getAllByTestId('bulk-summary-property')[0]).getByTestId('bulk-summary-sample').textContent ?? '').replace(/\s/g, ' ');
    expect(sample).toContain('Prezzo: 100 CHF → 120,50 CHF');
    expect(sample).not.toContain('€');
  });

  it('CalendarBulkPage_PreviewThatFailed_SaysSo_AndTheLastButtonIsOff', { timeout: 30_000 }, async () => {
    vi.mocked(calendarChangesApi.preview).mockRejectedValue(problemError(422, { code: 'calendar_too_many_properties', detail: 'x y' }));
    renderPage();
    await chooseProperties();
    next();
    await screen.findByTestId('bulk-period-step', undefined, WAIT);
    next();
    fireEvent.click(await screen.findByTestId('bulk-rule-price-Set', undefined, WAIT));
    fireEvent.change(await screen.findByTestId('bulk-rule-price-input'), { target: { value: '99' } });
    next();

    const error = await screen.findByTestId('bulk-summary-error', undefined, WAIT);
    expect(error).toHaveTextContent('Una modifica può riguardare al massimo 50 immobili.');
    expect(screen.getByTestId('bulk-wizard-apply')).toBeDisabled();
    expect(calendarChangesApi.apply).not.toHaveBeenCalled();
  });

  it('CalendarBulkPage_Apply_SendsThePriceAsTypedAndSaysWhatHappenedToEachProperty', { timeout: 30_000 }, async () => {
    renderPage();
    await toSummary();
    fireEvent.click(screen.getByTestId('bulk-wizard-apply'));

    expect(await screen.findByText('Modifica salvata in CasaZen', undefined, WAIT)).toBeInTheDocument();
    expect(vi.mocked(calendarChangesApi.apply).mock.calls[0][0].price).toEqual({ action: 'Set', value: 120.5 });
    expect(screen.getByText('60 giorni in tutto su 2 immobili.')).toBeInTheDocument();
    expect(screen.getByTestId('calendar-change-saved')).toHaveTextContent('Salvato in CasaZen');
    const lines = screen.getAllByTestId('calendar-change-property');
    expect(lines[0]).toHaveAttribute('data-state', 'waiting');
    expect(lines[1]).toHaveAttribute('data-state', 'notConnected');
    expect(lines[1]).toHaveTextContent('la modifica resta in CasaZen');
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByTestId('wizard-done-primary')).toHaveTextContent('Salva ed esci');
    expect(document.body.textContent).not.toMatch(/pubblicat/i);
  });

  it('opens the panel above the planner from the old address when the planner is on', () => {
    renderPage(undefined, true, true);
    expect(screen.getByText('calendar-page?panel=bulk')).toBeInTheDocument();
    expect(screen.queryByTestId('bulk-wizard')).not.toBeInTheDocument();
  });

  it('closes the sale of the nights from the panel, with «Avanti» and «Applica» on a phone', { timeout: 30_000 }, async () => {
    stubViewportWidth(390);
    renderWizard();
    await chooseProperties();
    expect(screen.getByTestId('bulk-wizard-next')).toHaveTextContent('Avanti');
    next();
    await screen.findByTestId('bulk-period-step', undefined, WAIT);
    next();
    expect(await screen.findByTestId('bulk-rule-closedToSale', undefined, WAIT)).toHaveTextContent('Vendita chiusa');
    fireEvent.click(screen.getByTestId('bulk-rule-closedToSale-Set'));
    next();
    await screen.findByTestId('bulk-summary-preview', undefined, WAIT);
    expect(screen.getByTestId('bulk-wizard-apply')).toHaveTextContent('Applica');
    expect(vi.mocked(calendarChangesApi.preview).mock.lastCall?.[0]).toMatchObject({ closedToSale: { action: 'Set', value: true }, price: { action: 'Keep' } });
  });

  it('blocks confirmation if the preview omits a selected property', async () => {
    vi.mocked(calendarChangesApi.preview).mockResolvedValue({ ...PREVIEW, properties: [PREVIEW.properties[0]] });
    renderPage();
    await toSummary();
    expect(screen.getByTestId('bulk-wizard-apply')).toBeDisabled();
    expect(calendarChangesApi.apply).not.toHaveBeenCalled();
  });

  it('CalendarBulkPage_ApplyThatTheApiRefuses_KeepsTheWizardOnTheSummaryWithTheReason', { timeout: 30_000 }, async () => {
    vi.mocked(calendarChangesApi.apply).mockRejectedValue(problemError(403, { code: 'forbidden' }));
    renderPage();
    await toSummary();
    fireEvent.click(screen.getByTestId('bulk-wizard-apply'));

    expect(await screen.findByTestId('bulk-wizard-error', undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByTestId('bulk-summary-step')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('bulk-wizard-apply')).toBeEnabled());
  });

  it('CalendarBulkPage_SaveAndExit_ReturnsToTheCalendar', { timeout: 30_000 }, async () => {
    renderPage();
    await screen.findAllByTestId('bulk-property', undefined, WAIT);
    fireEvent.click(screen.getByTestId('bulk-save-and-exit'));

    expect(await screen.findByText('calendar-page', undefined, WAIT)).toBeInTheDocument();
  });

  it('CalendarBulkPage_FirstStep_HasNoCancel_TheOnlyWayOutIsSaveAndExit_WhichKeepsWhatWasChosen', { timeout: 30_000 }, async () => {
    renderPage();
    await chooseProperties();

    expect(screen.queryByTestId('wizard-exit')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Annulla' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button').filter((button) => /esci/i.test(button.textContent ?? ''))).toHaveLength(1);

    fireEvent.click(screen.getByTestId('bulk-save-and-exit'));
    expect(await screen.findByText('calendar-page', undefined, WAIT)).toBeInTheDocument();
    const saved = Object.keys(window.sessionStorage).filter((key) => key.includes('calendar-bulk'));
    expect(saved).toHaveLength(1);
    expect(JSON.parse(window.sessionStorage.getItem(saved[0]) ?? '{}').values.propertyIds).toEqual(['p1', 'p2']);
  });
});
