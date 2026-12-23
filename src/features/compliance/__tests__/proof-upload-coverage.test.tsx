import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import axios from '@/lib/axios';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { FeatureFlagsProvider } from '@/contexts/feature-flags-provider';
import { BookingComplianceSection } from '@/features/bookings/booking-compliance-section';
import i18n from '@/i18n/config';
import { COMPLIANCE_ARCHIVE_KEY } from '@/queries/compliance-archive';
import { freezeClock } from '@/test/clock';
import type { ComplianceArchiveEntry, ComplianceBookingArchive, ComplianceProofKind, ReceiptCoverage } from '@/types';
import type { AlloggiatiChannelManagerDto, AlloggiatiStatusDto } from '@/types/alloggiati.types';
import { ProofUploadDialog, type ProofUploadPrefill, type ProofUploadProperty } from '../components/proof-upload-dialog';

// The receipt of the Alloggiati communication covers the flats the host chooses (E20/F02/US02/T01, decision O3). What goes to the server is the proof here: these tests run the
// real api module and the real hooks over a stub of the axios instance, so what they read is the request as it leaves the page (the form fields and the query string).
vi.mock('@/lib/axios', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/axios')>()), default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

const stay = vi.hoisted(() => ({ status: undefined as AlloggiatiStatusDto | undefined, granted: [] as string[] }));
vi.mock('@/queries/use-alloggiati', () => ({ useAlloggiatiStatus: () => ({ data: stay.status, isLoading: false }) }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (context: string, permission: string) => context === 'short-rent' && stay.granted.includes(permission) }),
}));

const A = '3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b';
const B = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const C = '5d1e2f3a-4b5c-4d6e-8f70-81920a1b2c3d';
const D = '7e8f9a0b-1c2d-4e3f-9a4b-5c6d7e8f9a0b';
const E = '2c3d4e5f-6a7b-4c8d-9e0f-a1b2c3d4e5f6';
const BOOKING_ID = '11111111-1111-4111-8111-111111111111';
const NAMES: Record<string, string> = { [A]: 'Casa Como', [B]: 'Villa Rosa', [C]: 'Attico Lecco', [D]: 'Chalet Lugano', [E]: 'Villa Lunga' };
const STAYS: Record<string, number> = { [A]: 2, [B]: 1, [C]: 3, [D]: 0 };
const PROPERTIES: ProofUploadProperty[] = [
  { id: A, name: NAMES[A], rentalMode: 'Short' },
  { id: B, name: NAMES[B], rentalMode: 'Short' },
  { id: C, name: NAMES[C], rentalMode: 'Short' },
  { id: D, name: NAMES[D], rentalMode: 'Short' },
  { id: E, name: NAMES[E], rentalMode: 'Long' },
];
const DAY = '2026-11-14';
const PORTAL = 'https://portal.example.test/ricevute/';

const asked = { coverage: [] as URLSearchParams[], properties: [] as unknown[] };
const server = { flags: (): Promise<Record<string, boolean>> => Promise.resolve({}) };
const onClose = vi.fn();

function newClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
}

function problem(status: number, code?: string): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, { status, data: code ? { code } : {}, statusText: '', headers: {}, config });
}

function coverageOf(params: URLSearchParams): ReceiptCoverage {
  const ids = params.getAll('propertyIds');
  const properties = ids.map((id) => ({ propertyId: id, propertyName: NAMES[id], stays: STAYS[id] }));
  return { day: params.get('day') ?? '', stays: properties.reduce((sum, flat) => sum + flat.stays, 0), properties };
}

function serverSays(params: URLSearchParams): ReceiptCoverage {
  const ids = params.getAll('propertyIds');
  if (ids.length > 1 && ids.includes(D)) throw problem(422, 'compliance_proof_coverage_invalid');
  return coverageOf(params);
}

function saved(ids: string[], coveredStays: number | null, kind: ComplianceProofKind = 'AlloggiatiReceipt'): ComplianceArchiveEntry {
  return {
    id: 'proof-1',
    kind,
    propertyId: ids[0],
    propertyName: NAMES[ids[0]],
    day: kind === 'AlloggiatiReceipt' ? DAY : '2026-10-01',
    period: kind === 'AlloggiatiReceipt' ? null : '2026-10',
    source: 'manual_upload',
    receivedAt: '2026-11-15T10:00:00Z',
    retainUntil: '2031-11-15T10:00:00Z',
    contentType: 'application/pdf',
    downloadPath: '/api/compliance/archive/proof-1/download',
    coveredProperties: ids.map((id) => ({ id, name: NAMES[id] })),
    coveredStays,
  };
}

function archiveOf(change: Partial<ComplianceBookingArchive> = {}): ComplianceBookingArchive {
  return { bookingId: BOOKING_ID, propertyId: A, proofs: [], sendLog: [], ...change };
}

interface Answers {
  coverage?: (params: URLSearchParams) => ReceiptCoverage | Promise<ReceiptCoverage>;
  booking?: ComplianceBookingArchive;
}

function answer({ coverage = serverSays, booking = archiveOf() }: Answers = {}) {
  vi.mocked(axios.get).mockImplementation((async (url: string, config?: { params?: unknown }) => {
    if (url === '/compliance/archive/proofs/coverage') {
      const params = config?.params as URLSearchParams;
      asked.coverage.push(params);
      return { data: await coverage(params) };
    }
    if (url === '/public/features') return { data: await server.flags() };
    if (url === '/properties') {
      asked.properties.push(config?.params);
      return { data: PROPERTIES };
    }
    if (url === '/compliance/archive') return { data: { items: [], page: 1, pageSize: 1, totalCount: 0, alloggiatiPortalUrl: PORTAL } };
    if (url === `/bookings/${BOOKING_ID}/compliance`) return { data: booking };
    throw new Error(`unexpected GET ${url}`);
  }) as never);
}

function posted(): FormData {
  expect(axios.post).toHaveBeenCalledTimes(1);
  const [url, body] = vi.mocked(axios.post).mock.calls[0];
  expect(url).toBe('/compliance/archive/proofs');
  return body as FormData;
}

interface RenderOptions {
  flags?: Partial<FeatureFlags>;
  prefill?: ProofUploadPrefill;
  kinds?: readonly ComplianceProofKind[];
  client?: QueryClient;
  properties?: ProofUploadProperty[];
}

function renderDialog({
  flags = {},
  prefill = { propertyId: A, kind: 'AlloggiatiReceipt', day: DAY },
  kinds = ['AlloggiatiReceipt', 'IstatProof'],
  client = newClient(),
  properties = PROPERTIES,
}: RenderOptions = {}) {
  render(
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <ProofUploadDialog open onClose={onClose} properties={properties} kinds={kinds} prefill={prefill} alloggiatiPortalUrl={PORTAL} />
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
  return client;
}

const pdf = (name = 'ricevuta.pdf') => new File(['%PDF-1.4'], name, { type: 'application/pdf' });
const chooseFile = (file = pdf()) => fireEvent.change(screen.getByTestId('proof-upload-file'), { target: { files: [file] } });
const total = () => screen.findByTestId('proof-upload-coverage-total', undefined, { timeout: 5000 });
const lastCoverage = () => asked.coverage[asked.coverage.length - 1];

beforeEach(async () => {
  vi.clearAllMocks();
  asked.coverage.length = 0;
  asked.properties.length = 0;
  server.flags = () => Promise.resolve({});
  freezeClock('2026-11-15T12:00:00Z');
  await i18n.changeLanguage('it');
  answer();
  vi.mocked(axios.post).mockResolvedValue({ data: saved([A], 2) });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('the receipt covers the flats the host chose', () => {
  it('dialog_ReceiptForSeveralFlats_SendsExactlyTheChosenFlatsAndAsksTheSummaryAboutTheSameOnes', async () => {
    vi.mocked(axios.post).mockResolvedValue({ data: saved([A, B], 3) });
    renderDialog();

    expect(await total()).toHaveTextContent('Diventano in regola: 2 soggiorni');
    expect(asked.coverage[0].get('day')).toBe(DAY);
    expect(asked.coverage[0].getAll('propertyIds')).toEqual([A]);
    expect([...new Set(asked.coverage[0].keys())]).toEqual(['day', 'propertyIds']);

    const flats = screen.getByTestId('proof-upload-flats');
    expect(within(flats).getAllByRole('checkbox').map((box) => box.getAttribute('data-testid'))).toEqual([`proof-upload-flat-${A}`, `proof-upload-flat-${B}`, `proof-upload-flat-${C}`, `proof-upload-flat-${D}`]);
    expect(screen.getByTestId(`proof-upload-flat-${A}`)).toBeDisabled();
    expect(screen.getByTestId(`proof-upload-flat-${A}`)).toHaveAttribute('aria-checked', 'true');
    expect(within(flats).getByText('Casa Como (questo immobile)')).toBeInTheDocument();
    expect(screen.queryByTestId('proof-upload-flats-all')).not.toBeInTheDocument();
    expect(within(flats).getByText(/solo se sono tutti in Italia/)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId(`proof-upload-flat-${B}`));

    await waitFor(() => expect(screen.getByTestId('proof-upload-coverage-total')).toHaveTextContent('Diventano in regola: 3 soggiorni'));
    expect(lastCoverage().getAll('propertyIds')).toEqual([A, B]);
    expect(screen.getByTestId('proof-upload-coverage-flats')).toHaveTextContent('Casa Como: 2 soggiorni');
    expect(screen.getByTestId('proof-upload-coverage-flats')).toHaveTextContent('Villa Rosa: 1 soggiorno');

    chooseFile();
    fireEvent.click(screen.getByTestId('proof-upload-submit'));

    const form = await waitFor(() => posted());
    expect(form.get('propertyId')).toBe(A);
    expect(form.get('kind')).toBe('AlloggiatiReceipt');
    expect(form.get('day')).toBe(DAY);
    expect(form.getAll('propertyIds')).toEqual([A, B]);
    expect((form.get('file') as File).name).toBe('ricevuta.pdf');

    const outcome = await screen.findByTestId('proof-upload-outcome');
    expect(within(outcome).getByTestId('proof-upload-outcome-flats')).toHaveTextContent('Casa Como');
    expect(within(outcome).getByTestId('proof-upload-outcome-flats')).toHaveTextContent('Villa Rosa');
    expect(within(outcome).getByTestId('proof-upload-outcome-stays')).toHaveTextContent('3 soggiorni sono ora in regola.');
    expect(screen.queryByTestId('proof-upload-submit')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('proof-upload-outcome-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('dialog_AnotherReceipt_KeepsTheFlatsAndAsksOnlyDayAndFile', async () => {
    vi.mocked(axios.post).mockResolvedValue({ data: saved([A, B], 3) });
    renderDialog();
    await total();
    fireEvent.click(screen.getByTestId(`proof-upload-flat-${B}`));
    await waitFor(() => expect(lastCoverage().getAll('propertyIds')).toEqual([A, B]));
    chooseFile();
    fireEvent.click(screen.getByTestId('proof-upload-submit'));

    fireEvent.click(await screen.findByTestId('proof-upload-outcome-another'));

    expect(await screen.findByTestId(`proof-upload-flat-${B}`)).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('proof-upload-submit')).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('dialog_ReceiptForOneFlat_SendsNoListOfFlatsNeverEveryFlat', async () => {
    renderDialog();
    expect(await total()).toHaveTextContent('Diventano in regola: 2 soggiorni');

    chooseFile();
    fireEvent.click(screen.getByTestId('proof-upload-submit'));

    const form = await waitFor(() => posted());
    expect(form.get('propertyId')).toBe(A);
    expect(form.getAll('propertyIds')).toEqual([]);
    expect(asked.coverage.every((params) => params.getAll('propertyIds').join() === A)).toBe(true);
  });

  // The flats are a choice of the receipt of the Alloggiati communication only: the server refuses a list for another kind of proof, so none is ever sent for it (a flat ticked and then
  // left by changing the kind or the flat of the request is not sent either).
  it('dialog_FlatsTickedThenTheKindChanged_AreNotSentWithAProofThatCoversOneFlat', async () => {
    renderDialog();
    await total();
    fireEvent.click(screen.getByTestId(`proof-upload-flat-${B}`));
    await waitFor(() => expect(screen.getByTestId('proof-upload-coverage-total')).toHaveTextContent('Diventano in regola: 3 soggiorni'));

    fireEvent.change(screen.getByTestId('proof-upload-kind'), { target: { value: 'IstatProof' } });
    expect(screen.queryByTestId('proof-upload-flats')).not.toBeInTheDocument();
    expect(screen.queryByTestId('proof-upload-coverage')).not.toBeInTheDocument();
    fireEvent.change(screen.getByTestId('proof-upload-month'), { target: { value: '2026-10' } });
    vi.mocked(axios.post).mockResolvedValue({ data: saved([A], null, 'IstatProof') });
    chooseFile();
    fireEvent.click(screen.getByTestId('proof-upload-submit'));

    const form = await waitFor(() => posted());
    expect(form.get('kind')).toBe('IstatProof');
    expect(form.get('day')).toBe('2026-10-01');
    expect(form.getAll('propertyIds')).toEqual([]);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('dialog_FlatOutsideItalyTicked_SummaryRefusalSaysWhatAReceiptCoversAndHowToTakeTheFlatOffThenTheSaveComesBack', async () => {
    renderDialog({ flags: { purgeDocumentsAfterReceipt: true } });
    expect(await total()).toHaveTextContent('Diventano in regola: 2 soggiorni');
    chooseFile();

    fireEvent.click(screen.getByTestId(`proof-upload-flat-${D}`));

    const refusal = await screen.findByTestId('proof-upload-coverage-error', undefined, { timeout: 5000 });
    expect(refusal).toHaveTextContent('Una ricevuta può valere per più immobili solo se sono tutti in Italia');
    expect(refusal).toHaveTextContent('Togli la spunta agli immobili che non sono in Italia');
    expect(within(refusal).queryByTestId('proof-upload-coverage-retry')).not.toBeInTheDocument();
    expect(screen.queryByTestId('proof-upload-coverage')).not.toBeInTheDocument();
    expect(lastCoverage().getAll('propertyIds')).toEqual([A, D]);
    expect(screen.queryByTestId('proof-upload-coverage-go-on')).not.toBeInTheDocument();
    expect(screen.getByTestId('proof-upload-submit')).toBeDisabled();

    fireEvent.click(screen.getByTestId(`proof-upload-flat-${D}`));

    expect(await total()).toHaveTextContent('Diventano in regola: 2 soggiorni');
    expect(screen.queryByTestId('proof-upload-coverage-error')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('proof-upload-submit')).toBeEnabled());
  });

  it('dialog_UploadRefusedBecauseAFlatIsOutsideItaly_SaysSoAndTheHostCanTakeTheFlatOffAndSaveAgain', async () => {
    vi.mocked(axios.post).mockRejectedValueOnce(problem(422, 'compliance_proof_coverage_invalid'));
    renderDialog();
    await total();
    fireEvent.click(screen.getByTestId(`proof-upload-flat-${D}`));
    chooseFile();
    fireEvent.click(screen.getByTestId('proof-upload-submit'));

    const error = await screen.findByTestId('proof-upload-error');
    expect(error).toHaveTextContent('Una ricevuta può valere per più immobili solo se sono tutti in Italia');
    expect(error).toHaveTextContent('Togli la spunta agli immobili che non sono in Italia');
    expect(screen.getByTestId('proof-upload-dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId(`proof-upload-flat-${D}`));

    await waitFor(() => expect(screen.queryByTestId('proof-upload-error')).not.toBeInTheDocument());
    expect(screen.getByTestId('proof-upload-submit')).toBeEnabled();
    fireEvent.click(screen.getByTestId('proof-upload-submit'));
    expect(await screen.findByTestId('proof-upload-outcome')).toBeInTheDocument();
    expect(vi.mocked(axios.post)).toHaveBeenCalledTimes(2);
    expect((vi.mocked(axios.post).mock.calls[1][1] as FormData).getAll('propertyIds')).toEqual([]);
  });

  it('dialog_FlatOfTheRequestChanged_IsCoveredOnceAndTheOldOneIsOfferedAgain', async () => {
    renderDialog();
    await total();
    fireEvent.click(screen.getByTestId(`proof-upload-flat-${B}`));
    await waitFor(() => expect(lastCoverage().getAll('propertyIds')).toEqual([A, B]));

    // B becomes the flat of the request: it is covered once, A (no longer the request's) is not covered unless the host ticks it again.
    fireEvent.change(screen.getByTestId('proof-upload-property'), { target: { value: B } });

    await waitFor(() => expect(lastCoverage().getAll('propertyIds')).toEqual([B]));
    expect(screen.getByTestId(`proof-upload-flat-${B}`)).toBeDisabled();
    expect(screen.getByTestId(`proof-upload-flat-${A}`)).not.toBeDisabled();
    expect(screen.getByTestId(`proof-upload-flat-${A}`)).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(screen.getByTestId(`proof-upload-flat-${A}`));
    await waitFor(() => expect(lastCoverage().getAll('propertyIds')).toEqual([B, A]));
  });

  // A flat let long-term owes no Alloggiati communication: it is not offered to cover, nor to file the receipt under, even when the list handed to the dialog is not filtered. (The backend
  // hides a receipt from a collaborator who does not reach every flat it covers, so a flat that has no business there would take it away from the short-rent team.)
  it('dialog_FlatLetLongTerm_IsNeverOfferedToCoverNorToFileTheReceiptUnder', async () => {
    renderDialog();
    await total();

    expect(screen.queryByTestId(`proof-upload-flat-${E}`)).not.toBeInTheDocument();
    expect(within(screen.getByTestId('proof-upload-property')).getAllByRole('option').map((option) => option.textContent)).toEqual([
      "Scegli l'immobile",
      NAMES[A],
      NAMES[B],
      NAMES[C],
      NAMES[D],
    ]);
    expect(screen.getByTestId('proof-upload-flats')).not.toHaveTextContent(NAMES[E]);
  });

  it('dialog_MoreFlatsThanASummaryCanCarry_CannotBeTickedAndTheLimitIsSaid', { timeout: 30_000 }, async () => {
    const many: ProofUploadProperty[] = Array.from({ length: 102 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
      name: `Casa ${index}`,
      rentalMode: 'Short' as const,
    }));
    answer({ coverage: (params) => ({ day: DAY, stays: 0, properties: params.getAll('propertyIds').map((id) => ({ propertyId: id, propertyName: id, stays: 0 })) }) });
    renderDialog({ properties: many, prefill: { propertyId: many[0].id, kind: 'AlloggiatiReceipt', day: DAY } });
    await total();
    expect(screen.getByTestId('proof-upload-flats')).toHaveTextContent('al massimo 100');
    expect(screen.queryByTestId('proof-upload-flats-limit')).not.toBeInTheDocument();

    for (const flat of many.slice(1, 100)) fireEvent.click(screen.getByTestId(`proof-upload-flat-${flat.id}`));

    await waitFor(() => expect(lastCoverage().getAll('propertyIds')).toHaveLength(100));
    expect(await screen.findByTestId('proof-upload-flats-limit')).toHaveTextContent('al massimo per 100 immobili');
    expect(screen.getByTestId(`proof-upload-flat-${many[100].id}`)).toBeDisabled();
    expect(screen.getByTestId(`proof-upload-flat-${many[101].id}`)).toBeDisabled();
    expect(screen.getByTestId(`proof-upload-flat-${many[99].id}`)).toBeEnabled();
    expect(lastCoverage().toString().length).toBeLessThan(8 * 1024 - 512);

    fireEvent.click(screen.getByTestId(`proof-upload-flat-${many[99].id}`));
    await waitFor(() => expect(screen.queryByTestId('proof-upload-flats-limit')).not.toBeInTheDocument());
    expect(screen.getByTestId(`proof-upload-flat-${many[100].id}`)).toBeEnabled();
  });

  it('dialog_FileDroppedOnTheStep_IsTheFileOfTheReceipt', async () => {
    renderDialog();
    await total();

    fireEvent.drop(screen.getByTestId('proof-upload-drop'), { dataTransfer: { files: [pdf('dal-portale.pdf')], types: ['Files'] } });

    expect(screen.getByTestId('proof-upload-drop')).toHaveTextContent('File scelto: dal-portale.pdf');
    expect(screen.getByTestId('proof-upload-submit')).toBeEnabled();
  });
});

describe('what the host is told before saving and after', () => {
  const nothingYet = () => {
    let resolve!: (value: ReceiptCoverage) => void;
    const promise = new Promise<ReceiptCoverage>((done) => {
      resolve = done;
    });
    return { promise, resolve };
  };

  it('dialog_DeletionAfterTheReceiptOn_TellsItBeforeSavingAndWaitsForTheSummary', async () => {
    const pending = nothingYet();
    answer({ coverage: () => pending.promise });
    renderDialog({ flags: { purgeDocumentsAfterReceipt: true } });
    chooseFile();

    expect(await screen.findByTestId('proof-upload-coverage-loading')).toBeInTheDocument();
    expect(screen.getByTestId('proof-upload-submit')).toBeDisabled();

    pending.resolve(coverageOf(new URLSearchParams({ day: DAY, propertyIds: A })));

    const warning = await screen.findByTestId('proof-upload-purge-warning');
    expect(warning).toHaveTextContent('cancella le foto dei documenti degli ospiti di questi soggiorni');
    expect(warning).toHaveTextContent('Non si può annullare');
    await waitFor(() => expect(screen.getByTestId('proof-upload-submit')).toBeEnabled());
  });

  it('dialog_DeletionAfterTheReceiptOn_TellsItAfterSavingToo', async () => {
    renderDialog({ flags: { purgeDocumentsAfterReceipt: true } });
    await total();
    chooseFile();
    await waitFor(() => expect(screen.getByTestId('proof-upload-submit')).toBeEnabled());
    fireEvent.click(screen.getByTestId('proof-upload-submit'));

    expect(await screen.findByTestId('proof-upload-outcome-purge')).toHaveTextContent('Non si può annullare');
    const line = screen.getByTestId('proof-upload-outcome-purge-log');
    expect(line).toHaveTextContent('Documenti cancellati dopo la ricevuta');
    expect(line).toHaveTextContent('La pagina non si aggiorna da sola');
  });

  it('dialog_DeletionAfterTheReceiptOnAndNoStayPutInOrder_TellsNothingOfDeletedDocuments', async () => {
    vi.mocked(axios.post).mockResolvedValue({ data: saved([A], 0) });
    renderDialog({ flags: { purgeDocumentsAfterReceipt: true } });
    await total();
    chooseFile();
    await waitFor(() => expect(screen.getByTestId('proof-upload-submit')).toBeEnabled());
    fireEvent.click(screen.getByTestId('proof-upload-submit'));

    const outcome = await screen.findByTestId('proof-upload-outcome');
    expect(outcome).toHaveTextContent('Nessun soggiorno risulta in regola con questa ricevuta.');
    expect(screen.queryByTestId('proof-upload-outcome-purge')).not.toBeInTheDocument();
    expect(screen.queryByTestId('proof-upload-outcome-purge-log')).not.toBeInTheDocument();
  });

  it('dialog_DeletionAfterTheReceiptOff_SaysNothingOfADeletionAndDoesNotWaitForTheSummary', async () => {
    const pending = nothingYet();
    answer({ coverage: () => pending.promise });
    renderDialog();
    chooseFile();

    expect(await screen.findByTestId('proof-upload-coverage-loading')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('proof-upload-submit')).toBeEnabled());

    pending.resolve(coverageOf(new URLSearchParams({ day: DAY, propertyIds: A })));
    await total();
    expect(screen.queryByTestId('proof-upload-purge-warning')).not.toBeInTheDocument();
    expect(screen.getByTestId('proof-upload-dialog').textContent).not.toMatch(/cancella|cancellat|non si può annullare/i);

    fireEvent.click(screen.getByTestId('proof-upload-submit'));
    expect((await screen.findByTestId('proof-upload-outcome')).textContent).not.toMatch(/cancella|cancellat|non si può annullare/i);
    expect(screen.queryByTestId('proof-upload-outcome-purge-log')).not.toBeInTheDocument();
  });

  it('dialog_SummaryThatFails_IsAFailureWithAWayToTryAgainNeverACount', async () => {
    answer({
      coverage: () => {
        throw problem(500);
      },
    });
    renderDialog();

    const failure = await screen.findByTestId('proof-upload-coverage-error', undefined, { timeout: 5000 });
    expect(failure).toHaveTextContent('Non riusciamo a contare i soggiorni che diventano in regola');
    expect(screen.queryByTestId('proof-upload-coverage')).not.toBeInTheDocument();
    chooseFile();
    expect(screen.getByTestId('proof-upload-submit')).toBeEnabled();
    expect(screen.queryByTestId('proof-upload-coverage-go-on')).not.toBeInTheDocument();

    answer();
    fireEvent.click(within(failure).getByTestId('proof-upload-coverage-retry'));
    expect(await total()).toHaveTextContent('Diventano in regola: 2 soggiorni');
  });

  it('dialog_SummaryThatTurnsIntoA404_IsNotFoundWhateverTheCacheStillHolds', async () => {
    const client = newClient();
    client.setQueryData([COMPLIANCE_ARCHIVE_KEY, 'receipt-coverage', DAY, [A]], coverageOf(new URLSearchParams({ day: DAY, propertyIds: A })));
    answer({
      coverage: () => {
        throw problem(404);
      },
    });
    renderDialog({ client });

    const failure = await screen.findByTestId('proof-upload-coverage-error', undefined, { timeout: 5000 });
    expect(failure).toHaveTextContent('Non troviamo uno degli immobili scelti');
    expect(within(failure).queryByTestId('proof-upload-coverage-retry')).not.toBeInTheDocument();
    expect(screen.queryByTestId('proof-upload-coverage')).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Diventano in regola/);
  });

  it('dialog_DeletionAfterTheReceiptOnAndSummaryThatFails_SaysWhyTheSaveWaitsAndOnlyAConfirmationOpensIt', async () => {
    answer({
      coverage: () => {
        throw problem(500);
      },
    });
    renderDialog({ flags: { purgeDocumentsAfterReceipt: true } });
    chooseFile();

    const failure = await screen.findByTestId('proof-upload-coverage-error', undefined, { timeout: 5000 });
    expect(failure).toHaveTextContent('Non riusciamo a contare i soggiorni che diventano in regola');
    expect(failure).toHaveTextContent('si cancellano le foto dei documenti degli ospiti');
    expect(within(failure).getByTestId('proof-upload-coverage-retry')).toBeEnabled();
    expect(screen.getByTestId('proof-upload-submit')).toBeDisabled();
    expect(screen.getByTestId('proof-upload-coverage-go-on')).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(screen.getByTestId('proof-upload-coverage-go-on'));

    await waitFor(() => expect(screen.getByTestId('proof-upload-submit')).toBeEnabled());
    fireEvent.click(screen.getByTestId('proof-upload-submit'));
    const form = await waitFor(() => posted());
    expect(form.get('propertyId')).toBe(A);
    expect(form.getAll('propertyIds')).toEqual([]);
  });

  it('dialog_ConfirmationToSaveWithoutTheCount_IsForThatChoiceOfFlatsOnly', async () => {
    answer({
      coverage: () => {
        throw problem(500);
      },
    });
    renderDialog({ flags: { purgeDocumentsAfterReceipt: true } });
    chooseFile();
    await screen.findByTestId('proof-upload-coverage-error', undefined, { timeout: 5000 });
    fireEvent.click(screen.getByTestId('proof-upload-coverage-go-on'));
    await waitFor(() => expect(screen.getByTestId('proof-upload-submit')).toBeEnabled());

    fireEvent.click(screen.getByTestId(`proof-upload-flat-${B}`));

    await waitFor(() => expect(screen.getByTestId('proof-upload-submit')).toBeDisabled());
    expect(await screen.findByTestId('proof-upload-coverage-go-on', undefined, { timeout: 5000 })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByTestId('proof-upload-submit')).toBeDisabled();
  });

  it('dialog_DeletionAfterTheReceiptOnAndSummaryRefusedForAReasonOfItsOwn_StillSaysWhyTheSaveWaits', async () => {
    answer({
      coverage: () => {
        throw problem(403);
      },
    });
    renderDialog({ flags: { purgeDocumentsAfterReceipt: true } });
    chooseFile();

    const failure = await screen.findByTestId('proof-upload-coverage-error', undefined, { timeout: 5000 });
    expect(failure).toHaveTextContent(i18n.t('apiErrors.forbidden'));
    expect(failure).toHaveTextContent('si cancellano le foto dei documenti degli ospiti');
    expect(screen.getByTestId('proof-upload-coverage-go-on')).toBeInTheDocument();
    expect(screen.getByTestId('proof-upload-submit')).toBeDisabled();
  });

  it('dialog_ReceiptThatPutsNoStayInOrder_SaysSoAndCanStillBeSaved', async () => {
    answer({ coverage: (params) => ({ ...coverageOf(params), stays: 0, properties: [{ propertyId: A, propertyName: NAMES[A], stays: 0 }] }) });
    renderDialog({ flags: { purgeDocumentsAfterReceipt: true } });
    chooseFile();

    expect(await total()).toHaveTextContent('Con questa ricevuta non diventa in regola nessun soggiorno.');
    // No stay, so nothing is deleted: no warning about a deletion.
    expect(screen.queryByTestId('proof-upload-purge-warning')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('proof-upload-submit')).toBeEnabled());
  });
});

function PageWithTheDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-testid="open-the-dialog" onClick={() => setOpen(true)}>
        open
      </button>
      <ProofUploadDialog
        open={open}
        onClose={() => setOpen(false)}
        properties={PROPERTIES}
        kinds={['AlloggiatiReceipt', 'IstatProof']}
        prefill={{ propertyId: A, kind: 'AlloggiatiReceipt', day: DAY }}
        alloggiatiPortalUrl={PORTAL}
      />
    </>
  );
}

async function sessionThatBeganWithTheDeletionOff() {
  const client = newClient();
  render(
    <QueryClientProvider client={client}>
      <FeatureFlagsProvider>
        <PageWithTheDialog />
      </FeatureFlagsProvider>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(client.getQueryState(['feature-flags'])?.status).toBe('success'));
}

describe('the flags of the deletion are read again when the dialog opens', () => {
  it('dialog_DeletionSwitchedOnAfterTheSessionBegan_IsReadWhenTheDialogOpensAndWarnsBeforeSaving', async () => {
    await sessionThatBeganWithTheDeletionOff();
    let answerNow!: (flags: Record<string, boolean>) => void;
    server.flags = () =>
      new Promise((resolve) => {
        answerNow = resolve;
      });

    fireEvent.click(screen.getByTestId('open-the-dialog'));
    chooseFile();

    expect(await total()).toHaveTextContent('Diventano in regola: 2 soggiorni');
    expect(screen.getByTestId('proof-upload-submit')).toBeDisabled();
    expect(screen.queryByTestId('proof-upload-purge-warning')).not.toBeInTheDocument();

    answerNow({ purgeDocumentsAfterReceipt: true });

    expect(await screen.findByTestId('proof-upload-purge-warning')).toHaveTextContent('Non si può annullare');
    await waitFor(() => expect(screen.getByTestId('proof-upload-submit')).toBeEnabled());
    fireEvent.click(screen.getByTestId('proof-upload-submit'));
    expect(await screen.findByTestId('proof-upload-outcome-purge')).toHaveTextContent('Non si può annullare');
  });

  it('dialog_FlagsThatCannotBeReadAgain_AreTheOnesTheSessionHasAndTheSaveIsNotHeld', async () => {
    await sessionThatBeganWithTheDeletionOff();
    server.flags = () => Promise.reject(problem(500));

    fireEvent.click(screen.getByTestId('open-the-dialog'));
    chooseFile();

    await waitFor(() => expect(screen.getByTestId('proof-upload-submit')).toBeEnabled());
    expect(screen.queryByTestId('proof-upload-purge-warning')).not.toBeInTheDocument();
  });
});

describe('the receipt from the page of a stay', () => {
  const ROUTE = `/app/short-rent/bookings/${BOOKING_ID}?tab=guest`;
  const BOOKING = { id: BOOKING_ID, propertyId: A, propertyName: NAMES[A], checkInDate: '2026-11-14T00:00:00Z' };

  function statusOf(change: Partial<AlloggiatiStatusDto> = {}): AlloggiatiStatusDto {
    return {
      bookingId: BOOKING_ID,
      status: 'DaInviareManualmente',
      confirmationNumber: null,
      errorCode: null,
      reportedAt: null,
      deadlineAt: '2026-11-15T08:00:00Z',
      isShortStay: false,
      hoursUntilDeadline: 5,
      isOverdue: false,
      dataComplete: true,
      ...change,
    };
  }

  function renderSection(booking: Parameters<typeof BookingComplianceSection>[0]['booking'] = BOOKING, client = newClient()) {
    render(
      <QueryClientProvider client={client}>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, octorateConnector: true }, isLoading: false }}>
          <MemoryRouter initialEntries={[ROUTE]}>
            <BookingComplianceSection booking={booking} />
          </MemoryRouter>
        </FeatureFlagsContext.Provider>
      </QueryClientProvider>,
    );
    return client;
  }

  beforeEach(() => {
    stay.granted = ['booking.read', 'alloggiati.submit'];
    stay.status = statusOf();
  });

  it('section_ReceiptOfTheStay_IsFiledFromThePageWithTheArrivalDayAndTheFlatsChosen', async () => {
    vi.mocked(axios.post).mockResolvedValue({ data: saved([A, C], 5) });
    const client = renderSection();
    const refreshed = vi.spyOn(client, 'invalidateQueries');

    fireEvent.click(await screen.findByTestId('booking-receipt-upload-open', undefined, { timeout: 5000 }));

    const dialog = await screen.findByTestId('proof-upload-dialog');
    expect(within(dialog).getByTestId('proof-upload-property')).toHaveValue(A);
    expect(within(dialog).getByTestId('proof-upload-day')).toHaveValue(DAY);
    expect(within(dialog).queryByTestId('proof-upload-kind')).not.toBeInTheDocument();
    await waitFor(() => expect(within(dialog).getByTestId('proof-upload-portal-link')).toHaveAttribute('href', PORTAL));
    expect(await total()).toHaveTextContent('Diventano in regola: 2 soggiorni');

    fireEvent.click(await within(dialog).findByTestId(`proof-upload-flat-${C}`));
    expect(asked.properties).toEqual([{ mode: 'short' }]);
    expect(within(dialog).queryByTestId(`proof-upload-flat-${E}`)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('proof-upload-coverage-total')).toHaveTextContent('Diventano in regola: 5 soggiorni'));
    chooseFile();
    fireEvent.click(screen.getByTestId('proof-upload-submit'));

    const form = await waitFor(() => posted());
    expect(form.get('propertyId')).toBe(A);
    expect(form.get('day')).toBe(DAY);
    expect(form.getAll('propertyIds')).toEqual([A, C]);
    expect(await screen.findByTestId('proof-upload-outcome')).toHaveTextContent('5 soggiorni sono ora in regola.');
    expect(refreshed).toHaveBeenCalledWith({ queryKey: [COMPLIANCE_ARCHIVE_KEY] });
    expect(refreshed).toHaveBeenCalledWith({ queryKey: ['alloggiati'] });
  });

  // The permission rule is the one of the endpoint (`alloggiati.submit`), and the receipt of a day is offered from that day on, while no archived receipt covers the stay.
  const NOT_OFFERED: Array<{ name: string; granted?: string[]; booking?: Parameters<typeof renderSection>[0]; status?: AlloggiatiStatusDto }> = [
    { name: 'WithoutThePermissionToSendTheGuestsData', granted: ['booking.read'] },
    { name: 'ForAnArrivalThatHasNotComeYet', booking: { ...BOOKING, checkInDate: '2026-11-16T00:00:00Z' } },
    { name: 'ForAStayOfWhichTheArrivalDayIsNotKnown', booking: { id: BOOKING_ID, propertyId: A } },
    {
      name: 'ForAStayAnArchivedReceiptCovers',
      status: statusOf({ channelManager: { receiptCoverage: { archived: true, source: 'manual_upload', archivedAt: '2026-11-15T09:00:00Z' } } as unknown as AlloggiatiChannelManagerDto }),
    },
  ];

  it.each(NOT_OFFERED)('section_ReceiptUpload$name_IsNotOffered', async ({ granted, booking, status }) => {
    stay.granted = granted ?? stay.granted;
    stay.status = status ?? stay.status;
    renderSection(booking);

    await screen.findByTestId('booking-compliance-section', undefined, { timeout: 5000 });
    expect(screen.queryByTestId('booking-receipt-upload-open')).not.toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('section_LineOfTheDocumentsDeleted_SaysCasaZenDidItWithTheDateAndNeverSent', async () => {
    answer({
      booking: archiveOf({ sendLog: [{ id: 'gone', kind: 'DocumentsDeleted', sender: 'CasaZen', sentAt: '2026-11-15T09:30:00Z', reference: null, sentBy: null }] }),
    });
    renderSection();

    const row = await screen.findByTestId('send-log-row-gone', undefined, { timeout: 5000 });
    expect(row).toHaveTextContent('Documenti cancellati dopo la ricevuta');
    expect(row).toHaveTextContent('Fatto da CasaZen');
    expect(row).toHaveTextContent('15 novembre 2026');
    expect(row.textContent ?? '').not.toMatch(/inviato/i);
  });
});
