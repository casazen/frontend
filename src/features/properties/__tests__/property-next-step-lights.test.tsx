import { buildDemoProfile } from '@/lib/demo-profile';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { fetchComplianceSummary } from '@/api/compliance.api';
import type { AppContextKey } from '@/config/route-manifest';
import i18n from '@/i18n/config';
import { expectNoAxeViolations } from '@/test/axe';
import { freezeClock, NOON_UTC } from '@/test/clock';
import type { PropertyStatus } from '@/lib/status-dictionary';
import type { PropertyDetailDto } from '@/types';
import type { ComplianceCockpitAction, ComplianceSummaryItem, ComplianceSummaryResult } from '@/types/compliance.types';
import { PropertyNextStep } from '../components/property-next-step';

vi.mock('@/api/compliance.api', () => ({ fetchComplianceSummary: vi.fn(), fetchComplianceActivation: vi.fn() }));
const workspace = vi.hoisted(() => ({ granted: [] as string[] }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({
    hasPermission: (contextKey: AppContextKey, permission: string) => contextKey === 'short-rent' && workspace.granted.includes(permission),
  }),
}));

const PROPERTY_ID = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
const HOST = ['property.read', 'property.write', 'booking.read', 'booking.write', 'alloggiati.submit', 'org.billing.admin'];
const PHOTO = 'https://ref.supabase.co/storage/v1/object/public/casazen-test-public/properties/p/photos/a.jpg';

const property = (photos: string[] = [PHOTO]): PropertyDetailDto =>
  ({
    id: PROPERTY_ID,
    name: 'Casa Como',
    cinStatus: 'Valid',
    photoUrls: photos,
    pausedAt: null,
    bookingsSummary: { nextCheckIn: null },
  }) as unknown as PropertyDetailDto;

function httpError(status: number): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, { status, data: undefined, statusText: '', headers: {}, config });
}

const empty = { count: 0, items: [] };
const summaryOf = (parts: Partial<ComplianceSummaryResult>): ComplianceSummaryResult => ({
  propertiesPending: empty,
  guestCheckInsIncomplete: empty,
  checkoutsDue: empty,
  alloggiatiFailures: empty,
  alloggiatiManualRequired: empty,
  turnoversPending: empty,
  ...parts,
});
const item = (action: ComplianceCockpitAction, light: ComplianceSummaryItem['light'], reason: string, extra: Partial<ComplianceSummaryItem> = {}): ComplianceSummaryItem => ({
  id: PROPERTY_ID,
  label: 'Casa Como',
  action,
  propertyId: PROPERTY_ID,
  bookingId: null,
  light,
  reason,
  ...extra,
});
const section = (...items: ComplianceSummaryItem[]) => ({ count: items.length, items });

function renderStep(options: { status?: PropertyStatus; photos?: string[]; canWrite?: boolean } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['me'], buildDemoProfile('short-stay'));
  return render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(
        MemoryRouter,
        { initialEntries: [`/app/short-rent/properties/${PROPERTY_ID}`] },
        createElement(PropertyNextStep, {
          property: property(options.photos),
          status: options.status ?? 'Active',
          canWrite: options.canWrite ?? true,
          canReadBookings: workspace.granted.includes('booking.read'),
          onReactivate: vi.fn(),
          onEditCin: vi.fn(),
          reactivating: false,
        }),
      ),
    ),
  );
}

beforeEach(async () => {
  freezeClock(NOON_UTC);
  workspace.granted = HOST;
  await i18n.changeLanguage('it');
  vi.mocked(fetchComplianceSummary).mockResolvedValue(summaryOf({}));
});

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  cleanup();
});

describe('PropertyNextStep and the compliance lights of the property', () => {
  it('PropertyNextStep_RedEnterMunicipalityTaxRate_OpensTheFormOfTheRateOnThePage', async () => {
    vi.mocked(fetchComplianceSummary).mockResolvedValue(summaryOf({ connectionsToFix: section(item('EnterMunicipalityTaxRate', 'Red', 'municipality_rate_missing')) }));
    renderStep();

    const block = await screen.findByTestId('property-next-step');
    await waitFor(() => expect(block).toHaveAttribute('data-next-step', 'compliance'));
    expect(block).toHaveTextContent("Inserisci l'imposta di soggiorno del comune: Casa Como");
    expect(block).toHaveTextContent("Non conosciamo l'imposta di soggiorno del comune: inseriscila dalla pagina dell'immobile o nel check-in guidato di un soggiorno (non vale zero).");
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('property-next-compliance')).toHaveAttribute('href', `/app/short-rent/properties/${PROPERTY_ID}?taxRate=1`);
    expect(block).toHaveTextContent('Tocca a te');
  });

  it('PropertyNextStep_RedActivateOctorateSend_OffersTheButtonThatOpensTheSenderWizard', async () => {
    vi.mocked(fetchComplianceSummary).mockResolvedValue(summaryOf({ connectionsToFix: section(item('ActivateOctorateSend', 'Red', 'connection_inactive')) }));
    renderStep();

    const block = await screen.findByTestId('property-next-step');
    await waitFor(() => expect(block).toHaveAttribute('data-next-step', 'compliance'));
    expect(block).toHaveTextContent("Attiva l'invio automatico alla Questura: Casa Como");
    expect(block).toHaveTextContent("L'invio automatico non è attivo: attivalo oppure invia tu.");
    expect(screen.getByTestId('property-next-compliance')).toHaveAttribute('href', `/app/short-rent/compliance/sender?property=${PROPERTY_ID}`);
    expect(block).toHaveTextContent('Tocca a te');
  });

  it('PropertyNextStep_ItemWhosePlaceIsAnotherTab_KeepsItsButtonAndSaysItIsTheHostsTurn', async () => {
    vi.mocked(fetchComplianceSummary).mockResolvedValue(summaryOf({ connectionsToFix: section(item('RenewPoliceCredentials', 'Red', 'credentials_refused')) }));
    renderStep();

    const block = await screen.findByTestId('property-next-step');
    await waitFor(() => expect(block).toHaveAttribute('data-next-step', 'compliance'));
    expect(screen.getByTestId('property-next-compliance')).toHaveAttribute('href', `/app/short-rent/properties/${PROPERTY_ID}?tab=documents&section=police-credentials`);
    expect(block).toHaveTextContent('Tocca a te');
  });



  it('PropertyNextStep_RedMonthOfIstatPastItsDeadline_IsRedAsTheDeadlineAndOpensTheArchive', async () => {
    vi.mocked(fetchComplianceSummary).mockResolvedValue(
      summaryOf({ periodItems: section(item('UploadIstatProof', 'Red', 'deadline_overdue', { period: '2026-08', dueAt: '2026-09-10T00:00:00Z' })) }),
    );
    renderStep();

    const block = await screen.findByTestId('property-next-step');
    await waitFor(() => expect(block).toHaveAttribute('data-next-step', 'compliance'));
    expect(block).toHaveTextContent('Carica la prova ISTAT di agosto 2026: Casa Como');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('property-next-compliance')).toHaveAttribute(
      'href',
      `/app/short-rent/alloggiati/reports?kind=IstatProof&property=${PROPERTY_ID}&period=2026-08&upload=1`,
    );
  });

  it('PropertyNextStep_SeveralItems_AreOneNeutralRowThatCountsThemAndLeadsToTheAdempimenti', async () => {
    vi.mocked(fetchComplianceSummary).mockResolvedValue(
      summaryOf({
        connectionsToFix: section(item('ActivateOctorateSend', 'Red', 'connection_inactive'), item('RenewPoliceCredentials', 'Yellow', 'connection_unverified')),
        ticinoNotifications: section(
          item('NotifyTicinoPolice', 'Red', 'deadline_overdue', { period: '2026-08-01' }),
          item('NotifyTicinoPolice', 'Red', 'deadline_overdue', { period: '2026-08-02' }),
        ),
      }),
    );
    renderStep();

    const row = await screen.findByTestId('property-next-compliance-row');
    expect(screen.getAllByTestId('property-next-compliance-row')).toHaveLength(1);
    expect(row).toHaveTextContent('4 adempimenti da seguire');
    expect(within(row).getByRole('link', { name: 'Apri' })).toHaveAttribute('href', '/app/short-rent/compliance');
    expect(screen.queryByTestId('compliance-lines')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('property-next-step')).not.toHaveTextContent('Tutto in ordine');
  });

  it('PropertyNextStep_EveryItemInOrder_KeepsTheStep', async () => {
    vi.mocked(fetchComplianceSummary).mockResolvedValue(summaryOf({ connectionsToFix: section(item('ActivateOctorateSend', 'Green', 'receipt_archived')) }));
    renderStep();

    await waitFor(() => expect(screen.getByTestId('property-next-step')).toHaveAttribute('data-next-step', 'allInOrder'));
    expect(screen.queryByTestId('property-next-compliance-row')).not.toBeInTheDocument();
  });

  it('PropertyNextStep_NoItemsOrNoLight_IsTheCardOfAlways', async () => {
    vi.mocked(fetchComplianceSummary).mockResolvedValue(summaryOf({ connectionsToFix: section(item('ActivateOctorateSend', undefined, '')) }));
    renderStep();

    await waitFor(() => expect(fetchComplianceSummary).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId('property-next-step')).toHaveAttribute('data-next-step', 'allInOrder'));
    expect(screen.queryByTestId('compliance-lines')).not.toBeInTheDocument();
  });

  it('PropertyNextStep_RedItemAndNoPhotos_ShowsBothTheStepAndTheItem', async () => {
    vi.mocked(fetchComplianceSummary).mockResolvedValue(summaryOf({ connectionsToFix: section(item('RenewPoliceCredentials', 'Red', 'credentials_refused')) }));
    renderStep({ photos: [] });

    expect(await screen.findByTestId('property-next-compliance-row')).toHaveTextContent('Aggiorna le credenziali della Questura: Casa Como');
    expect(screen.getByTestId('property-next-step')).toHaveAttribute('data-next-step', 'addPhotos');
  });

  it('PropertyNextStep_WithoutTheRightToReadTheBookings_NeverAsksTheSummary', async () => {
    workspace.granted = ['property.read', 'property.write'];
    renderStep();

    await waitFor(() => expect(screen.getByTestId('property-next-step')).toHaveAttribute('data-next-step', 'allInOrder'));
    expect(fetchComplianceSummary).not.toHaveBeenCalled();
  });

  it.each(['Pending', 'Suspended'] as const)('PropertyNextStep_%sProperty_NeverAsksTheSummary', async (status) => {
    renderStep({ status });

    await screen.findByTestId('property-next-step');
    expect(fetchComplianceSummary).not.toHaveBeenCalled();
  });

  it('PropertyNextStep_LightsStillLoading_DoesNotSayAllInOrderAndTakeItBack', async () => {
    let answer: (summary: ComplianceSummaryResult) => void = () => {};
    vi.mocked(fetchComplianceSummary).mockReturnValue(new Promise<ComplianceSummaryResult>((resolve) => (answer = resolve)));
    renderStep();

    expect(await screen.findByTestId('property-next-step-loading')).toBeInTheDocument();
    expect(screen.getByTestId('property-next-step')).not.toHaveTextContent('Tutto in ordine');

    answer(summaryOf({ connectionsToFix: section(item('ActivateOctorateSend', 'Red', 'connection_inactive')) }));

    await waitFor(() => expect(screen.getByTestId('property-next-step')).toHaveAttribute('data-next-step', 'compliance'));
  });

  it.each([
    ['a server error', () => httpError(500)],
    ['a 403', () => httpError(403)],
    ['the network', () => new Error('Network Error')],
  ])('PropertyNextStep_SummaryFailsWith%s_SaysItDoesNotKnowNeverAllInOrderAndOffersToTryAgain', async (_what, failure) => {
    vi.mocked(fetchComplianceSummary).mockRejectedValueOnce(failure());
    renderStep();

    const block = await screen.findByTestId('property-next-step');
    await waitFor(() => expect(block).toHaveAttribute('data-next-step', 'complianceUnavailable'));
    expect(block).toHaveTextContent('Non riusciamo a controllare gli adempimenti');
    expect(block).not.toHaveTextContent('Tutto in ordine');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    vi.mocked(fetchComplianceSummary).mockResolvedValue(summaryOf({ connectionsToFix: section(item('RenewPoliceCredentials', 'Red', 'credentials_refused')) }));
    fireEvent.click(within(block).getByRole('button', { name: 'Riprova' }));

    await waitFor(() => expect(screen.getByTestId('property-next-step')).toHaveAttribute('data-next-step', 'compliance'));
    expect(fetchComplianceSummary).toHaveBeenCalledTimes(2);
  });

  it('PropertyNextStep_SummaryNotFound_IsTheTrafficLightOffAndTheCardIsWhatItWas', async () => {
    vi.mocked(fetchComplianceSummary).mockRejectedValue(httpError(404));
    renderStep();

    await waitFor(() => expect(screen.getByTestId('property-next-step')).toHaveAttribute('data-next-step', 'allInOrder'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Riprova' })).not.toBeInTheDocument();
  });

  it('PropertyNextStep_SummaryFailsAndAStepAsksSomething_SaysThatStepAsItIs', async () => {
    vi.mocked(fetchComplianceSummary).mockRejectedValue(httpError(500));
    renderStep({ photos: [] });

    expect(await screen.findByTestId('property-next-step')).toHaveAttribute('data-next-step', 'addPhotos');
  });

  it('PropertyNextStep_UserWhoMayNotWriteTheProperty_IsLedToThePageNotToldToDoIt', async () => {
    workspace.granted = ['property.read', 'booking.read'];
    vi.mocked(fetchComplianceSummary).mockResolvedValue(summaryOf({ periodItems: section(item('UploadIstatProof', 'Red', 'deadline_overdue', { period: '2026-08' })) }));
    renderStep({ canWrite: false });

    const action = await screen.findByTestId('property-next-compliance');
    expect(action).toHaveTextContent('Apri');
    expect(screen.getByTestId('property-next-step')).not.toHaveTextContent('Tocca a te');
  });

  it('PropertyNextStep_IstatProofForWhoMayWriteTheBookingsButNotSubmitTheAlloggiati_IsLedToTheArchiveNotToldToUpload', async () => {
    // The archive lets only who may submit the Alloggiati upload a proof: `booking.write` alone opens the page («Apri») and the block does not say it is their turn.
    workspace.granted = ['property.read', 'property.write', 'booking.read', 'booking.write'];
    vi.mocked(fetchComplianceSummary).mockResolvedValue(summaryOf({ periodItems: section(item('UploadIstatProof', 'Red', 'deadline_overdue', { period: '2026-08' })) }));
    renderStep();

    const action = await screen.findByTestId('property-next-compliance');
    expect(action).toHaveTextContent('Apri');
    expect(screen.getByTestId('property-next-step')).not.toHaveTextContent('Tocca a te');
  });

  it('PropertyNextStep_WithLights_HasNoAccessibilityViolation', async () => {
    vi.mocked(fetchComplianceSummary).mockResolvedValue(
      summaryOf({ connectionsToFix: section(item('ActivateOctorateSend', 'Red', 'connection_inactive'), item('RenewPoliceCredentials', 'Yellow', 'connection_unverified')) }),
    );
    const { container } = renderStep();

    await screen.findByTestId('property-next-compliance-row');
    await expectNoAxeViolations(container);
  });
});
