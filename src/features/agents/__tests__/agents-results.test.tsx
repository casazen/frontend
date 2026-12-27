import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AxiosError } from 'axios';
import { toast } from 'sonner';
import { agentsApi } from '@/api/agents.api';
import { bookingsApi } from '@/api/bookings.api';
import { calendarChangesApi } from '@/api/calendar-changes.api';
import { ownerMonthlyStatementApi } from '@/api/owner-monthly-statement.api';
import { downloadCsv } from '@/components/shared/list-view/list-csv';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { NO_LIGHTS } from '@/features/compliance/lib/compliance-light';
import i18n from '@/i18n/config';
import { saveBlobAs } from '@/lib/file-download';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { FLOWS, flowDetail } from '@/test/agents-fixtures';
import { COMPUTED_PRICES, HOMES_VENETO, filingRun, PRICE_CHANGE, PRICE_PREVIEW, RECEIPT_NAME, RESULT_URLS, runProposingPrices, specialistRun, VENETO_CONNECTED } from '@/test/agents-portals-fixtures';
import { expectNoAxeViolations } from '@/test/axe';
import { SHORT_RENT_ROLE_PERMISSIONS, workspacePredicateOf, type ShortRentRoleKey } from '@/test/host-roles';
import { contextOf } from '@/test/org-contexts';
import type { AgentQuestionInput, AgentRunDetail } from '@/types/agents.types';
import { AgentRunPage } from '../agent-run-page';
import { isAsking, type AskingRun } from '../agents-model';
import { AGENT_RUN_ROUTE, AGENTS_PATH } from '../agents-paths';
import { QuestionCard } from '../components/question-card';

const mocks = vi.hoisted(() => ({
  workspace: { value: undefined as unknown },
  agency: { isAgency: true, isLoading: false, failed: false, retry: () => undefined },
  cockpit: { value: undefined as unknown },
  home: { value: undefined as unknown },
  photos: { value: undefined as unknown },
  upload: vi.fn(),
}));

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => mocks.workspace.value }));
vi.mock('@/hooks/use-agency-plan', () => ({ useAgencyPlan: () => mocks.agency }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: { id: 'auth0|demo-e2e' }, org: { id: 'org-1' } }) }));
vi.mock('@/queries/use-properties', () => ({
  useProperties: () => ({ data: [{ id: 'home-1', name: 'Casa Laguna (TEST)' }], isPending: false, isError: false }),
  useProperty: () => mocks.home.value,
}));
vi.mock('@/queries/use-property-photos', () => ({ usePropertyPhotos: () => mocks.photos.value, useUploadOnePropertyPhoto: () => ({ mutateAsync: mocks.upload }) }));
vi.mock('@/features/compliance/use-cockpit', () => ({ useCockpit: () => mocks.cockpit.value }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: { search: vi.fn() } }));
vi.mock('@/api/calendar-changes.api', () => ({ calendarChangesApi: { preview: vi.fn() } }));
vi.mock('@/api/owner-monthly-statement.api', () => ({ ownerMonthlyStatementApi: { getStatement: vi.fn(), getPayoutSchedule: vi.fn() } }));
vi.mock('@/api/agents.api', () => ({ agentsApi: { report: vi.fn(), flows: { get: vi.fn() }, runs: { get: vi.fn(), answer: vi.fn() }, portals: { receipt: vi.fn() } } }));
vi.mock('@/lib/file-download', async (original) => ({ ...(await original<typeof import('@/lib/file-download')>()), saveBlobAs: vi.fn() }));
vi.mock('@/components/shared/list-view/list-csv', async (original) => ({ ...(await original<typeof import('@/components/shared/list-view/list-csv')>()), downloadCsv: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const api = vi.mocked(agentsApi, { deep: true });
const search = vi.mocked(bookingsApi.search);
const statement = vi.mocked(ownerMonthlyStatementApi.getStatement);
const schedule = vi.mocked(ownerMonthlyStatementApi.getPayoutSchedule);
const preview = vi.mocked(calendarChangesApi.preview);
const HOME = HOMES_VENETO[0];
const down = () => new AxiosError('', undefined, undefined, undefined, { status: 503, data: { code: 'x', message: '' }, statusText: '', headers: {}, config: {} as never });
const booking = (index: number) => ({
  id: `booking-${index}`, bookingCode: `TEST-${index}`, propertyId: 'home-1', propertyName: 'Casa Laguna (TEST)', guest: { firstName: 'Ospite', lastName: `Prova ${index}` },
  checkInDate: '2026-12-29', checkOutDate: '2027-01-02', status: 'Confirmed', channel: 'Direct', paymentState: 'Paid', totalPrice: 100,
});
const page = (count: number, total = count) => ({ items: Array.from({ length: count }, (_, index) => booking(index)), totalCount: total, page: 1, pageSize: 5 }) as never;

function signIn(role: ShortRentRoleKey, admin = true, accountRole = 'admin') {
  const contexts = [contextOf('short-rent', role, [...SHORT_RENT_ROLE_PERMISSIONS[role]]), ...(admin ? [contextOf('account', accountRole, [ORG_BILLING_ADMIN_PERMISSION])] : [])];
  mocks.workspace.value = { contexts, hasPermission: workspacePredicateOf(contexts) };
}

function inApp(element: ReactElement, flags: Partial<FeatureFlags> = {}, path = '/') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, agentEngine: true, agentBrowser: true, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

const STATEMENT_ON: Partial<FeatureFlags> = { agencyTier: true, ownerMonthlyStatement: true };

function openRun(run: AgentRunDetail, flags: Partial<FeatureFlags> = {}) {
  api.runs.get.mockResolvedValue(run);
  return inApp(<Routes><Route path={AGENT_RUN_ROUTE} element={<AgentRunPage />} /></Routes>, flags, `${AGENTS_PATH}/runs/${run.id}`);
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
  signIn('property_owner');
  mocks.agency.isAgency = true;
  mocks.home.value = { data: { id: HOME.id, name: HOME.name, address: 'Via di prova 1' }, isError: false };
  mocks.photos.value = { data: { photoUrls: [], maxPhotos: 30, maxFileSizeBytes: 10_000_000, allowedContentTypes: ['image/jpeg'] }, isError: false };
  api.flows.get.mockResolvedValue(flowDetail(FLOWS[0]));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('a list of bookings', () => {
  it('shows the first ones with the filters of the address, and exports them all', async () => {
    search.mockResolvedValueOnce(page(5, 7));
    openRun(specialistRun('bookings'));
    const result = within(await screen.findByTestId('agent-result-bookings'));
    expect(await result.findByText('7 prenotazioni')).toBeVisible();
    expect(result.getByText("Altre 2 sono nell'elenco e nel file.")).toBeVisible();
    expect(result.getByText('Ospite Prova 0')).toBeVisible();
    expect(result.getByRole('link', { name: "Apri l'elenco" })).toHaveAttribute('href', RESULT_URLS.bookings);
    expect(search).toHaveBeenCalledWith(expect.objectContaining({ view: 'upcoming', page: 1, pageSize: 5 }));
    await expectNoAxeViolations(screen.getByTestId('agent-result-bookings'));

    search.mockResolvedValueOnce(page(7));
    fireEvent.click(result.getByRole('button', { name: 'Esporta' }));
    await waitFor(() => expect(downloadCsv).toHaveBeenCalledTimes(1));
    expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'upcoming', page: 1, pageSize: 100 }));
    expect(vi.mocked(downloadCsv).mock.calls[0][1].trim().split(/\r?\n/)).toHaveLength(8);
  });

  it('says when nothing matches, when it cannot be read and when the file fails', async () => {
    search.mockResolvedValue(page(0));
    openRun(specialistRun('bookings'));
    expect(await screen.findByText('Nessuna prenotazione con questi filtri.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Esporta' })).toBeNull();
    cleanup();
    search.mockRejectedValue(down());
    openRun(specialistRun('bookings'));
    expect(await screen.findByTestId('agent-result-bookings-error')).toBeVisible();
    cleanup();
    search.mockResolvedValueOnce(page(1)).mockRejectedValueOnce(down());
    openRun(specialistRun('bookings'));
    fireEvent.click(await screen.findByRole('button', { name: 'Esporta' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(downloadCsv).not.toHaveBeenCalled();
  });
});

describe('the report of an owner', () => {
  const TOTALS = { currency: 'EUR', stay: 1200, channelCommission: 100, agencyCommission: 200, costs: 50, expenses: 30, adjustments: 0, ownerNet: 820, withholding: 0 };

  it('has the totals of the month and opens its page', async () => {
    statement.mockResolvedValue({ ownerName: 'Proprietaria (TEST)', totals: [TOTALS] } as never);
    openRun(specialistRun('statement'), STATEMENT_ON);
    const result = within(await screen.findByTestId('agent-result-statement'));
    expect(await result.findByText('Proprietaria (TEST), novembre 2026')).toBeVisible();
    expect(statement).toHaveBeenCalledWith('owner-test', '2026-11');
    expect(result.getByText('Al proprietario').parentElement).toHaveTextContent('820');
    expect(result.getByText('Commissioni').parentElement).toHaveTextContent('300');
    expect(result.getByRole('link', { name: 'Apri il report' })).toHaveAttribute('href', RESULT_URLS.statement);
    await expectNoAxeViolations(screen.getByTestId('agent-result-statement'));
  });

  it('says when the month is empty and when it cannot be read', async () => {
    statement.mockResolvedValue({ ownerName: 'Proprietaria (TEST)', totals: [] } as never);
    openRun(specialistRun('statement'), STATEMENT_ON);
    expect(await screen.findByText('In questo mese non ci sono movimenti.')).toBeVisible();
    cleanup();
    statement.mockRejectedValue(down());
    openRun(specialistRun('statement'), STATEMENT_ON);
    expect(await screen.findByTestId('agent-result-statement-error')).toBeVisible();
  });

  it.each<[string, () => void, Partial<FeatureFlags>]>([
    ['another plan', () => { mocks.agency.isAgency = false; }, STATEMENT_ON],
    ['another role', () => signIn('property_owner', false), STATEMENT_ON],
    ['who has not that page', () => undefined, {}],
  ])('is not read for %s', async (_, change, flags) => {
    change();
    openRun(specialistRun('statement'), flags);
    await screen.findByTestId('agent-run-story');
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(screen.queryByTestId('agent-result-statement')).toBeNull();
    expect(statement).not.toHaveBeenCalled();
  });
});

describe('the transfers to the owners', () => {
  const row = { payoutId: 'payout-1', ownerId: 'owner-test', ownerName: 'Proprietaria (TEST)', date: '2026-11-20', upcoming: true, currency: 'EUR', net: 820 };
  const TOTALS = [{ currency: 'EUR', upcoming: 820, past: 410, upcomingCount: 1, pastCount: 1 }];

  it('have the totals of the month and open their page', async () => {
    schedule.mockResolvedValue({ rows: [row], totals: TOTALS } as never);
    openRun(specialistRun('payouts'), STATEMENT_ON);
    const result = within(await screen.findByTestId('agent-result-payouts'));
    expect(result.getByRole('heading', { name: 'Bonifici ai proprietari, novembre 2026' })).toBeVisible();
    expect((await result.findByText('Da pagare')).parentElement).toHaveTextContent('820');
    expect(result.getByText('Già pagati').parentElement).toHaveTextContent('410');
    expect(result.getByText('Prossimo bonifico: 20 novembre, Proprietaria (TEST)')).toBeVisible();
    expect(schedule).toHaveBeenCalledWith({ from: '2026-11-01', to: '2026-11-30', ownerId: 'owner-test' });
    expect(result.getByRole('link', { name: 'Apri i bonifici' })).toHaveAttribute('href', RESULT_URLS.payouts);
    await expectNoAxeViolations(screen.getByTestId('agent-result-payouts'));
  });

  it('say when the month has none and when they cannot be read', async () => {
    schedule.mockResolvedValue({ rows: [], totals: [] } as never);
    openRun(specialistRun('payouts'), STATEMENT_ON);
    expect(await screen.findByText('In questo mese non ci sono bonifici.')).toBeVisible();
    cleanup();
    schedule.mockRejectedValue(down());
    openRun(specialistRun('payouts'), STATEMENT_ON);
    expect(await screen.findByTestId('agent-result-payouts-error')).toBeVisible();
  });

  it.each<[string, () => void]>([['another plan', () => { mocks.agency.isAgency = false; }], ['another role', () => signIn('property_owner', false)]])('are not read for %s', async (_, change) => {
    change();
    openRun(specialistRun('payouts'), STATEMENT_ON);
    await screen.findByTestId('agent-run-story');
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(screen.queryByTestId('agent-result-payouts')).toBeNull();
    expect(schedule).not.toHaveBeenCalled();
  });
});

describe('a file made for the person', () => {
  const file = new Blob(['TEST']);

  it('is downloaded with the session, under the name the server gave it', async () => {
    let finish: (answer: { blob: Blob; contentDisposition: string | null }) => void = () => undefined;
    api.report.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    openRun(specialistRun('report'), STATEMENT_ON);
    const result = within(await screen.findByTestId('agent-result-report'));
    expect(result.getByRole('heading', { name: 'Report dei proprietari' })).toBeVisible();
    expect(result.getByText('da novembre 2026 a dicembre 2026')).toBeVisible();
    expect(result.queryByRole('link')).toBeNull();
    await expectNoAxeViolations(screen.getByTestId('agent-result-report'));

    fireEvent.click(result.getByRole('button', { name: 'Scarica il report' }));
    await waitFor(() => expect(result.getByRole('button')).toHaveAttribute('aria-busy', 'true'));
    expect(api.report).toHaveBeenCalledWith(expect.objectContaining({ name: 'owner-payments', search: '?from=2026-11&to=2026-12&parts=payments&format=xlsx' }), 'it');
    finish({ blob: file, contentDisposition: 'attachment; filename=casazen-proprietari-TEST.xlsx' });
    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledWith(file, 'casazen-proprietari-TEST.xlsx'));
  });

  it('says when it cannot be downloaded, and can be asked again', async () => {
    api.report.mockRejectedValueOnce(down()).mockResolvedValueOnce({ blob: file, contentDisposition: null });
    openRun(specialistRun('report'), STATEMENT_ON);
    fireEvent.click(await screen.findByRole('button', { name: 'Scarica il report' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Riprova');
    fireEvent.click(screen.getByRole('button', { name: 'Scarica il report' }));
    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledWith(file, 'casazen-owner-payments-2026-11-2026-12.xlsx'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('is not offered to who does not see the money of the owners', async () => {
    signIn('property_owner', false);
    openRun(specialistRun('report'), STATEMENT_ON);
    await screen.findByTestId('agent-run-story');
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(screen.queryByTestId('agent-result-report')).toBeNull();
  });

  it('with the numbers of the month is for who works on the houses and reads their guests, also without the money of the owners', async () => {
    api.report.mockResolvedValueOnce({ blob: file, contentDisposition: 'attachment; filename=casazen-istat-TEST.csv' });
    signIn('property_manager', false);
    openRun(specialistRun('istatMonth', 'report'));
    const results = await screen.findAllByTestId('agent-result-report');
    expect(results).toHaveLength(1);
    const result = within(results[0]);
    expect(result.getByRole('heading', { name: 'File pronto' })).toBeVisible();
    expect(result.getByText('novembre 2026')).toBeVisible();

    fireEvent.click(result.getByRole('button', { name: 'Scarica il report' }));
    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledWith(file, 'casazen-istat-TEST.csv'));
    expect(api.report).toHaveBeenCalledWith(expect.objectContaining({ name: 'istat-month', search: '?from=2026-11&to=2026-11&format=csv' }), 'it');
  });

  it.each<ShortRentRoleKey>(['staff', 'accountant'])('with the numbers of the month is not offered to a role the server would refuse (%s), even with the money of the owners', async (role) => {
    signIn(role, true, 'org_admin');
    openRun(specialistRun('istatMonth', 'report'), STATEMENT_ON);
    const results = await screen.findAllByTestId('agent-result-report');
    expect(results).toHaveLength(1);
    expect(within(results[0]).getByRole('heading', { name: 'Report dei proprietari' })).toBeVisible();
  });
});

describe('the duties of the evening', () => {
  const tier = (...rows: object[]) => ({ rows });

  it('are the ones of their page, as they are now', async () => {
    mocks.cockpit.value = { summary: { isError: false }, model: { lights: { ...NO_LIGHTS, needs: 1, red: 1, lightsOn: true }, fine: tier({ id: 'row-1', title: 'Invio ISTAT di novembre (TEST)', detail: 'Entro il 5 gennaio' }), start: tier(), chore: tier() } };
    openRun(specialistRun('compliance'));
    expect(await screen.findByText('Invio ISTAT di novembre (TEST)')).toBeVisible();
    expect(screen.getByText('1 cosa da fare')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Apri gli adempimenti' })).toHaveAttribute('href', RESULT_URLS.compliance);
  });

  it.each([
    ['nothing is left', { summary: { isError: false }, model: { lights: NO_LIGHTS, fine: tier(), start: tier(), chore: tier() } }, "Non c'è niente da fare in questo momento."],
    ['they are being read', { summary: { isError: false }, model: null }, 'Caricamento…'],
  ])('have an answer when %s', async (_, value, text) => {
    mocks.cockpit.value = value;
    openRun(specialistRun('compliance'));
    expect(await within(await screen.findByTestId('agent-result-compliance')).findByText(text)).toBeInTheDocument();
  });

  it('can be read again after an error', async () => {
    const refetch = vi.fn();
    mocks.cockpit.value = { summary: { isError: true, error: down(), refetch }, model: null };
    openRun(specialistRun('compliance'));
    fireEvent.click(within(await screen.findByTestId('agent-result-compliance-error')).getByRole('button'));
    expect(refetch).toHaveBeenCalled();
  });
});

describe('a new home', () => {
  it('takes its photos here, one by one, and leads to its papers', async () => {
    let finish: () => void = () => undefined;
    mocks.upload.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
    openRun(specialistRun('home'));
    const result = within(await screen.findByTestId('agent-result-home'));
    expect(result.getByText('Non ci sono ancora foto.')).toBeVisible();
    expect(result.getByRole('link', { name: 'Aggiungi i documenti' })).toHaveAttribute('href', `${RESULT_URLS.home}?tab=documents`);
    const input = screen.getByTestId('agent-result-home').querySelector('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [new File(['x'], 'sala-TEST.jpg', { type: 'image/jpeg' }), new File(['x'], 'nota-TEST.txt', { type: 'text/plain' })] } });
    expect(await result.findByText('sala-TEST.jpg')).toBeVisible();
    expect(await result.findByRole('alert')).toBeVisible();
    expect(mocks.upload).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() => expect(result.queryByText('sala-TEST.jpg')).toBeNull());
    await expectNoAxeViolations(screen.getByTestId('agent-result-home'));
  });

  it('only shows where it is to who cannot change it, and says when it cannot be read', async () => {
    signIn('staff', false);
    openRun(specialistRun('home'));
    expect(await screen.findByText('Via di prova 1')).toBeVisible();
    expect(screen.queryByTestId('agent-result-dropzone')).toBeNull();
    cleanup();
    signIn('property_owner');
    mocks.home.value = { data: undefined, isError: true, error: down(), refetch: vi.fn() };
    openRun(specialistRun('home'));
    expect(await screen.findByTestId('agent-result-home-error')).toBeVisible();
  });
});

describe('new prices', () => {
  const run = runProposingPrices() as AskingRun;
  const card = () => inApp(<QuestionCard run={run} place="run" canAnswer />);

  it('are shown before and after, with what a channel cannot take, and change only with a yes', async () => {
    expect(isAsking(run)).toBe(true);
    preview.mockResolvedValue(PRICE_PREVIEW);
    api.runs.answer.mockResolvedValue(filingRun(VENETO_CONNECTED.id));
    card();
    const proposal = within(await screen.findByTestId('agent-price-proposal'));
    expect(proposal.getByRole('heading', { name: HOME.name })).toBeVisible();
    expect(proposal.getByText('2 notti cambiano · 1 notte è già prenotata')).toBeVisible();
    expect(proposal.getByText('Un canale non accetta prezzi sotto 100 € (TEST).')).toBeVisible();
    expect(proposal.getAllByText(/130/)).toHaveLength(2);
    expect(preview).toHaveBeenCalledWith(PRICE_CHANGE);
    await expectNoAxeViolations(screen.getByTestId('agent-price-proposal'));
    expect(api.runs.answer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('agent-answer-approve'));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith('run-prices', { waitId: 'wait-prices', option: 'approve' }));
  });

  it('say when nothing would change, and when they cannot be worked out', async () => {
    preview.mockResolvedValue({ ...PRICE_PREVIEW, changedDays: 0, properties: [] });
    card();
    expect(await screen.findByText(/I prezzi sono già questi/)).toBeVisible();
    cleanup();
    preview.mockRejectedValue(down());
    card();
    expect(await screen.findByTestId('agent-price-error')).toBeVisible();
  });
});

describe('prices worked out by CasaZen', () => {
  const run = (houses = COMPUTED_PRICES.houses) => runProposingPrices({ kind: 'priceProposal', value: { houses } }) as AskingRun;

  it('are the ones of the question, with why and with the channels left to update by hand', async () => {
    api.runs.answer.mockResolvedValue(filingRun(VENETO_CONNECTED.id));
    inApp(<QuestionCard run={run()} place="run" canAnswer />);
    const proposal = within(screen.getByTestId('agent-price-proposal'));
    expect(proposal.getByRole('heading', { name: HOME.name })).toBeVisible();
    expect(proposal.getByText('4 notti cambiano')).toBeVisible();
    expect(proposal.getByText('Giorno di festa')).toBeVisible();
    expect(proposal.getByText('Da aggiornare a mano').parentElement).toHaveTextContent('Calendario di prova (TEST)');
    expect(proposal.getByText('Si aggiorna da solo').parentElement).toHaveTextContent('Sito di prova (TEST)');
    expect(proposal.getByText('I prezzi cambiano solo se confermi.')).toBeVisible();
    expect(preview).not.toHaveBeenCalled();
    await expectNoAxeViolations(screen.getByTestId('agent-price-proposal'));
    fireEvent.click(screen.getByTestId('agent-answer-approve'));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith('run-prices', { waitId: 'wait-prices', option: 'approve' }));
  });

  it('show a few periods at first when there are many', () => {
    const changes = Array.from({ length: 9 }, (_, index) => ({ from: `2027-02-0${index + 1}`, to: `2027-02-0${index + 1}`, nights: 1, before: 100, after: 101 + index, why: 'asked' as const }));
    inApp(<QuestionCard run={run([{ ...COMPUTED_PRICES.houses[0], changes }])} place="run" canAnswer />);
    expect(screen.getAllByText('Come hai chiesto')).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: 'Vedi tutti i 9 periodi' }));
    expect(screen.getAllByText('Come hai chiesto')).toHaveLength(9);
    expect(screen.getByRole('button', { name: 'Vedi meno periodi' })).toHaveAttribute('aria-expanded', 'true');
  });

  it.each([
    ['worked out prices', { kind: 'priceProposal', value: COMPUTED_PRICES }],
    ['a change of the calendar', { kind: 'calendarChange', value: PRICE_CHANGE }],
    ['an answer in words', { kind: 'text' }],
  ] satisfies [string, AgentQuestionInput][])('from a list %s can only be opened', (_, input) => {
    inApp(<QuestionCard run={runProposingPrices(input) as AskingRun} place="list" canAnswer />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('link', { name: 'Apri' })).toHaveAttribute('href', `${AGENTS_PATH}/runs/run-prices`);
  });
});

describe('an answer in words', () => {
  const card = () => inApp(<QuestionCard run={runProposingPrices({ kind: 'text' }) as AskingRun} place="run" canAnswer />);

  it('goes on only with something written', async () => {
    api.runs.answer.mockResolvedValue(filingRun(VENETO_CONNECTED.id));
    card();
    const field = screen.getByLabelText('La tua risposta');
    fireEvent.change(field, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Accetta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Scrivi una risposta.');
    expect(field).toHaveAccessibleDescription('Scrivi una risposta.');
    expect(api.runs.answer).not.toHaveBeenCalled();
    await expectNoAxeViolations(screen.getByTestId('agent-question-run-prices'));
    fireEvent.change(field, { target: { value: ' Solo il sabato ' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Accetta' }));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith('run-prices', { waitId: 'wait-prices', option: 'approve', value: 'Solo il sabato' }));
  });

  it('can be refused without writing', async () => {
    api.runs.answer.mockResolvedValue(filingRun(VENETO_CONNECTED.id));
    card();
    fireEvent.click(screen.getByRole('button', { name: 'Rifiuta' }));
    fireEvent.click(screen.getByTestId('agent-reject-send'));
    await waitFor(() => expect(api.runs.answer).toHaveBeenCalledWith('run-prices', { waitId: 'wait-prices', option: 'reject' }));
  });
});

describe('a receipt', () => {
  it('is downloaded from the step that sent the data', async () => {
    const file = new Blob(['TEST']);
    api.portals.receipt.mockResolvedValueOnce(file);
    openRun(filingRun(VENETO_CONNECTED.id));
    fireEvent.click(await screen.findByRole('button', { name: 'Scarica la ricevuta' }));
    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledWith(file, RECEIPT_NAME));
    expect(api.portals.receipt).toHaveBeenCalledWith(VENETO_CONNECTED.id.replaceAll('-', ''), RECEIPT_NAME);
    api.portals.receipt.mockRejectedValueOnce(down());
    fireEvent.click(screen.getByRole('button', { name: 'Scarica la ricevuta' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });

  it('leaves no trace with the sites off', async () => {
    openRun(filingRun(VENETO_CONNECTED.id), { agentBrowser: false });
    await screen.findByText('Invii di dicembre fatti');
    expect(screen.queryByRole('button', { name: 'Scarica la ricevuta' })).toBeNull();
  });
});
