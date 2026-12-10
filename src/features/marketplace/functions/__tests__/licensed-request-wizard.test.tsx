import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import i18n from '@/i18n/config';
import { getMarketplaceEntry, requestLicensedFunctionForAll } from '@/api/marketplace.api';
import type { MarketplaceEntryDetail, MarketplaceFunctionBulkRequest } from '@/types';
import { PROPERTY_CONNECTION_JOURNEY_PATH } from '@/features/properties/properties-paths';
import { MARKETPLACE_MINE_PATH, MARKETPLACE_PATH } from '../../lib/marketplace-paths';
import { LicensedRequestWizardPage } from '../licensed-request-wizard-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/queries/use-users', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/queries/use-users')>()),
  useCurrentUser: () => ({ user: { id: 'user-1' }, org: { id: 'org-1' } }),
}));
vi.mock('@/api/marketplace.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/marketplace.api')>()),
  getMarketplaceEntry: vi.fn(),
  getLicensedFunctions: vi.fn(),
  requestLicensedFunctionForAll: vi.fn(),
}));

vi.setConfig({ testTimeout: 30_000 });

const WAIT = { timeout: 5000 };
const PATH = '/app/short-rent/marketplace/request/chat';
const RETURN_TO = '/app/short-rent/somewhere-else';

const ROSA = { id: 'prop-1', name: 'Casa Rosa' };
const AZZURRA = { id: 'prop-2', name: 'Casa Azzurra' };

function axiosError(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, { status, data, statusText: '', headers: {}, config });
}

function card(overrides: Partial<MarketplaceEntryDetail> = {}): MarketplaceEntryDetail {
  return {
    kind: 'LicensedFunction',
    code: 'chat',
    name: 'Chat con gli ospiti',
    logoUrl: null,
    status: 'NotActive',
    whatItDoes: "Riunisce in un'unica casella i messaggi degli ospiti dei tuoi canali.",
    audience: 'Per chi vuole aggiungere questa funzione alla licenza del proprio channel manager.',
    activation: { type: 'licenseRequest', requirements: [], needsOctoratePanel: false },
    cost: { text: null, invoicedBy: 'Unknown' },
    dataShared: [],
    deactivation: { text: '', guided: true },
    faq: [],
    actions: { canActivate: true, reason: null },
    ...overrides,
  };
}

function outcome(overrides: Partial<MarketplaceFunctionBulkRequest> = {}): MarketplaceFunctionBulkRequest {
  return { code: 'chat', name: 'Chat con gli ospiti', requested: [ROSA], alreadyActive: [], notLinked: [], notDone: [], ...overrides };
}

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
}

function renderWizard(url: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[url]}>
          <LocationProbe />
          <Routes>
            <Route path="/app/short-rent/marketplace/request/:moduleCode" element={<LicensedRequestWizardPage />} />
            <Route path={MARKETPLACE_PATH} element={<div data-testid="marketplace-marker" />} />
            <Route path={MARKETPLACE_MINE_PATH} element={<div data-testid="mine-marker" />} />
            <Route path={PROPERTY_CONNECTION_JOURNEY_PATH} element={<div data-testid="channels-marker" />} />
            <Route path="/app/short-rent/somewhere-else" element={<div data-testid="somewhere-else-marker" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

async function onStep(step: string) {
  await waitFor(() => expect(screen.getByTestId('licensed-wizard')).toHaveAttribute('data-step', step), WAIT);
}

function givenTheHost(options: { card?: MarketplaceEntryDetail; result?: MarketplaceFunctionBulkRequest | AxiosError } = {}) {
  const { card: detail = card(), result = outcome() } = options;
  vi.mocked(getMarketplaceEntry).mockResolvedValue(detail);
  if (result instanceof AxiosError) vi.mocked(requestLicensedFunctionForAll).mockRejectedValue(result);
  else vi.mocked(requestLicensedFunctionForAll).mockResolvedValue(result);
}

async function askAndFinish() {
  fireEvent.click(await screen.findByTestId('licensed-next', {}, WAIT));
  await onStep('ask');
  fireEvent.click(await screen.findByTestId('licensed-finish', {}, WAIT));
}

beforeEach(async () => {
  vi.clearAllMocks();
  sessionStorage.clear();
  await i18n.changeLanguage('it');
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
});

afterEach(() => {
  cleanup();
});

describe('the first step: the function', () => {
  it('FunctionStep_Opens_ExplainsWhatItDoesTheCostAndThatNoPropertyHasToBeChosen', async () => {
    givenTheHost();
    renderWizard(PATH);

    expect(await screen.findByTestId('licensed-what-it-does', {}, WAIT)).toHaveTextContent('Riunisce');
    expect(screen.getByTestId('licensed-cost')).toHaveTextContent(i18n.t('marketplace.licensed.function.costUnknown'));
    expect(screen.getByTestId('licensed-scope')).toHaveTextContent(i18n.t('marketplace.licensed.function.scope'));
    expect(screen.queryByTestId('licensed-already-active')).toBeNull();
    await onStep('function');
  });

  it('FunctionStep_CostSentByTheBackend_IsShownWithWhoInvoices', async () => {
    givenTheHost({ card: card({ cost: { text: '9 euro al mese', invoicedBy: 'ChannelManager' } }) });
    renderWizard(PATH);

    expect(await screen.findByTestId('licensed-cost', {}, WAIT)).toHaveTextContent('9 euro al mese');
    expect(screen.getByTestId('licensed-cost')).toHaveTextContent(i18n.t('marketplace.card.invoicedBy.ChannelManager'));
  });

  it('FunctionStep_FunctionThatIsOnAlready_IsToldInSimpleWordsWithTheWayBackToTheMarketplace', async () => {
    givenTheHost({ card: card({ status: 'Active' }) });
    renderWizard(PATH);

    expect(await screen.findByTestId('licensed-already-active', {}, WAIT)).toHaveTextContent(i18n.t('marketplace.licensed.function.alreadyActive'));
  });

  it('FunctionStep_CardTheOrganizationMayNotSee_IsToldAsNotAvailableForThem', async () => {
    givenTheHost();
    vi.mocked(getMarketplaceEntry).mockRejectedValue(axiosError(404, { code: 'marketplace_entry_not_found' }));
    renderWizard(PATH);

    expect(await screen.findByTestId('licensed-function-unavailable', {}, WAIT)).toHaveTextContent(i18n.t('marketplace.detail.notFoundDescription'));
  });
});

describe('the request', () => {
  it('Wizard_HasTwoStepsAndNeverAsksForAProperty', async () => {
    givenTheHost();
    renderWizard(PATH);

    await screen.findByTestId('licensed-what-it-does', {}, WAIT);
    fireEvent.click(screen.getByTestId('licensed-next'));
    await onStep('ask');
    expect(screen.queryByText(i18n.t('marketplace.licensed.ask.finish'))).toBeInTheDocument();
    expect(screen.queryByTestId('licensed-property-step')).toBeNull();
  });

  it('AskStep_TextToCopy_NamesTheFunctionAndTheCopyButtonCopiesIt', async () => {
    givenTheHost();
    renderWizard(`${PATH}?step=ask`);

    const text = await screen.findByTestId('licensed-guidance', {}, WAIT);
    const expected = i18n.t('marketplace.licensed.ask.text', { name: 'Chat con gli ospiti' });
    await waitFor(() => expect(text).toHaveValue(expected), WAIT);
    fireEvent.click(screen.getByTestId('licensed-copy'));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expected), WAIT);
    expect(screen.getByTestId('licensed-ask-step')).not.toHaveTextContent(/octorate/i);
  });

  it('AskStep_IMadeTheRequest_RecordsItOnceForTheWholeOrganizationAndListsTheProperties', async () => {
    givenTheHost({ result: outcome({ requested: [ROSA], alreadyActive: [AZZURRA] }) });
    renderWizard(PATH);
    await askAndFinish();

    expect(await screen.findByTestId('licensed-requested', {}, WAIT)).toBeInTheDocument();
    expect(requestLicensedFunctionForAll).toHaveBeenCalledTimes(1);
    expect(requestLicensedFunctionForAll).toHaveBeenCalledWith('chat', 'it');
    expect(screen.getByTestId('licensed-requested-status')).toHaveAttribute('data-outcome', 'requested');
    expect(screen.getByTestId('licensed-group-requested')).toHaveTextContent('Casa Rosa');
    expect(screen.getByTestId('licensed-group-active')).toHaveTextContent('Casa Azzurra');
    expect(screen.getByTestId('licensed-see-active')).toBeInTheDocument();
  });

  it('RequestedStep_PropertiesWithoutAListing_AreToldWithTheWayToLinkThem', async () => {
    givenTheHost({ result: outcome({ requested: [ROSA], notLinked: [AZZURRA] }) });
    renderWizard(PATH);
    await askAndFinish();

    expect(await screen.findByTestId('licensed-group-not-linked', {}, WAIT)).toHaveTextContent('Casa Azzurra');
    expect(screen.getByTestId('licensed-not-linked-note')).toHaveTextContent(i18n.t('marketplace.licensed.requested.notLinked'));
    expect(screen.getByTestId('licensed-channels-link')).toBeInTheDocument();
  });

  it('RequestedStep_ChannelManagerStoppedHalfway_SaysWhichPropertiesAreLeftToAskAgain', async () => {
    givenTheHost({ result: outcome({ notDone: [AZZURRA] }) });
    renderWizard(PATH);
    await askAndFinish();

    expect(await screen.findByTestId('licensed-group-not-done', {}, WAIT)).toHaveTextContent('Casa Azzurra');
    expect(screen.getByTestId('licensed-not-done-note')).toBeInTheDocument();
  });

  it('RequestedStep_EveryPropertyHasItOnAlready_IsToldItIsAlreadyActive', async () => {
    givenTheHost({ result: outcome({ requested: [], alreadyActive: [ROSA] }) });
    renderWizard(PATH);
    await askAndFinish();

    expect(await screen.findByTestId('licensed-requested-status', {}, WAIT)).toHaveAttribute('data-outcome', 'alreadyActive');
  });

  it('RequestedStep_NoPropertyIsLinkedAtAll_SaysThereIsNothingToAskFor', async () => {
    givenTheHost({ result: outcome({ requested: [], notLinked: [ROSA, AZZURRA] }) });
    renderWizard(PATH);
    await askAndFinish();

    expect(await screen.findByTestId('licensed-requested-status', {}, WAIT)).toHaveAttribute('data-outcome', 'nothingToAsk');
    expect(screen.getByTestId('licensed-group-not-linked')).toHaveTextContent('Casa Rosa');
  });

  it('AskStep_ChannelManagerNotConnected_SaysSoInSimpleWordsAndKeepsTheStep', async () => {
    givenTheHost({ result: axiosError(409, { code: 'marketplace_octorate_not_connected' }) });
    renderWizard(PATH);
    await askAndFinish();

    expect(await screen.findByTestId('licensed-finish-error', {}, WAIT)).toHaveTextContent(i18n.t('apiErrors.codes.marketplaceOctorateNotConnected'));
    await onStep('ask');
  });

  it('AskStep_AnyOtherFailure_SaysTheRequestWasNotRecorded', async () => {
    givenTheHost({ result: axiosError(500, {}) });
    renderWizard(PATH);
    await askAndFinish();

    expect(await screen.findByTestId('licensed-finish-error', {}, WAIT)).toHaveTextContent(i18n.t('marketplace.licensed.errors.requestFailed'));
  });
});

describe('the way out', () => {
  it('RequestedStep_DoneAndLater_BothGoBackToTheValidReturnTo', async () => {
    givenTheHost();
    renderWizard(`${PATH}?returnTo=${encodeURIComponent(RETURN_TO)}`);
    await askAndFinish();
    fireEvent.click(await screen.findByTestId('wizard-done-primary', {}, WAIT));
    expect(await screen.findByTestId('somewhere-else-marker', {}, WAIT)).toBeInTheDocument();

    cleanup();
    sessionStorage.clear();
    renderWizard(`${PATH}?returnTo=${encodeURIComponent(RETURN_TO)}`);
    await askAndFinish();
    fireEvent.click(await screen.findByTestId('wizard-done-secondary', {}, WAIT));
    expect(await screen.findByTestId('somewhere-else-marker', {}, WAIT)).toBeInTheDocument();
  });

  it('SaveAndExit_WithAReturnTo_GoesBackThere_AndWithoutOneToTheMarketplace', async () => {
    givenTheHost();
    renderWizard(`${PATH}?returnTo=${encodeURIComponent(RETURN_TO)}`);
    fireEvent.click(await screen.findByTestId('licensed-save-exit', {}, WAIT));
    expect(await screen.findByTestId('somewhere-else-marker', {}, WAIT)).toBeInTheDocument();

    cleanup();
    sessionStorage.clear();
    renderWizard(PATH);
    fireEvent.click(await screen.findByTestId('licensed-save-exit', {}, WAIT));
    expect(await screen.findByTestId('marketplace-marker', {}, WAIT)).toBeInTheDocument();
  });

  it('LicensedRequestWizardPage_CodeThatCouldCarryAPath_IsToldNotOpenedAndNothingIsRead', async () => {
    givenTheHost();
    renderWizard('/app/short-rent/marketplace/request/bad%20code');

    expect(await screen.findByText(i18n.t('marketplace.licensed.notFound.title'), {}, WAIT)).toBeInTheDocument();
    expect(getMarketplaceEntry).not.toHaveBeenCalled();
    expect(requestLicensedFunctionForAll).not.toHaveBeenCalled();
  });
});
