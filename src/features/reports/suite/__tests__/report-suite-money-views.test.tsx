import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import axios from '@/lib/axios';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { freezeClock } from '@/test/clock';
import { saveBlobAs } from '@/lib/file-download';
import { CollectionsView } from '../collections-view';
import { FilesView } from '../files-view';
import { GuestsView } from '../guests-view';
import { MarginsView } from '../margins-view';
import { OperationsView } from '../operations-view';
import { OwnersView } from '../owners-view';
import { suiteFiles } from '../report-file-list';
import {
  collectionsAnswer, emailSettings, filesAnswer, guestsAnswer, marginsAnswer, operationsAnswer, ownersAnswer,
} from './report-suite-money-fixtures';

vi.mock('@/lib/axios', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('@/lib/file-download', async (original) => ({ ...(await original<typeof import('@/lib/file-download')>()), saveBlobAs: vi.fn() }));
vi.mock('@/hooks/use-commercial-profile', () => import('@/test/subscribed-workspace'));
vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: ReactNode }) => createElement('div', null, children) }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));

const get = vi.mocked(axios.get);
const plain = (text: string | null | undefined) => (text ?? '').replace(/\u00a0|\u202f/g, ' ');
const textOf = (id: string) => plain(screen.getByTestId(id).textContent);
const ALL = ['booking.read', 'booking.write', 'payment.read', 'payment.write', 'property.read', 'guest.read', 'compliance.read'];

let answers: Record<string, unknown>;

function show(View: ComponentType, granted: readonly string[] = ALL, search = '') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, reportsSuite: true, unifiedNavigation: true }, isLoading: false } as never}>
        <WorkspaceContext.Provider value={{ hasPermission: (_: string, permission: string) => granted.includes(permission) } as never}>
          <MemoryRouter initialEntries={[`/app/short-rent/reports${search}`]}><View /></MemoryRouter>
        </WorkspaceContext.Provider>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  freezeClock(new Date('2026-12-17T12:00:00Z'));
  await i18n.changeLanguage('it');
  answers = {
    margins: marginsAnswer, collections: collectionsAnswer, guests: guestsAnswer, operations: operationsAnswer, owners: ownersAnswer, files: filesAnswer, email: emailSettings,
  };
  get.mockImplementation(async (url: string) => ({ status: 200, data: answers[url.split('/').at(-1) ?? ''] }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('Costi e margini', () => {
  it('writes what is left to the agency as a forecast while a month is open', async () => {
    show(MarginsView);
    await screen.findByTestId('margins-agency');

    expect(textOf('margins-agency')).toContain('Stima');
    expect(textOf('margins-agency')).toContain('32.311 €');
    expect(textOf('margins-agency')).toContain('16,3% dei ricavi');
    expect(textOf('margins-months')).toContain('11 su 12');
    expect(textOf('margins-months')).toContain('dic è una previsione');
    expect(textOf('margins-hundred')).toContain('Commissioni ai canali12,79 €');
    expect(textOf('margins-by-property')).toContain('Totale198.072 €25.340 €29.580 €110.841 €32.311 €16,3%');
    expect(textOf('margins-notes')).toContain('2 interventi conclusi non hanno un importo');
  });

  it('leaves out the owners and the margin for who may not read them', async () => {
    const hide = (amounts: (typeof marginsAnswer)['view']['total']['amounts']) => ({ ...amounts, toOwners: null, toAgency: null, margin: null });
    answers.margins = {
      ...marginsAnswer,
      view: { ...marginsAnswer.view, ownersHidden: true, months: null, total: { ...marginsAnswer.view.total, amounts: hide(marginsAnswer.view.total.amounts) }, rows: [] },
    };
    show(MarginsView);
    await screen.findByTestId('margins-by-property');

    expect(screen.queryByTestId('margins-agency')).not.toBeInTheDocument();
    expect(screen.queryByText("All'agenzia")).not.toBeInTheDocument();
    expect(textOf('margins-notes')).toContain('chi può leggere gli estratti conto');
  });
});

describe('Incassi', () => {
  it('offers for each stay the action that settles it', async () => {
    show(CollectionsView);
    const table = within(await screen.findByTestId('collections-balances'));

    expect(table.getByRole('button', { name: 'Sollecita Anna TEST' })).toBeInTheDocument();
    expect(table.getByRole('button', { name: "Registra l'incasso di CZ-1002" })).toBeInTheDocument();
    expect(table.getByRole('button', { name: 'Invia link a Paul TEST' })).toBeInTheDocument();
    expect(table.getByText('Lo paga il canale')).toBeInTheDocument();
    expect(table.getByText('66 giorni')).toBeInTheDocument();
    expect(textOf('collections-overdue')).toContain('1 prenotazione oltre 30 giorni');
    expect(textOf('collections-aging')).toContain('Oltre 60 giorniAnna TEST420 €');
  });

  it('reads the numbers again after a reminder', async () => {
    vi.mocked(axios.post).mockResolvedValue({ status: 200, data: { remindedAt: '2026-12-17T12:00:00Z', nextAllowedAt: '2026-12-18T12:00:00Z' } });
    show(CollectionsView);
    fireEvent.click(await screen.findByRole('button', { name: 'Sollecita Anna TEST' }));

    const reads = () => get.mock.calls.filter(([url]) => url === '/reports/suite/collections').length;
    await waitFor(() => expect(reads()).toBe(2));
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it('gives no action to who may only read', async () => {
    show(CollectionsView, ['payment.read', 'booking.read']);
    const table = within(await screen.findByTestId('collections-balances'));
    expect(table.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('Ospiti', () => {
  it('names the countries and keeps the few together', async () => {
    show(GuestsView);
    await screen.findByTestId('guests-origins');

    expect(textOf('guests-origins')).toContain('Germania46%');
    expect(textOf('guests-origins')).toContain('Altri paesi18%');
    expect(textOf('guests-rating')).toContain('4,7');
    expect(textOf('guests-categories')).toContain('Pulizia4,8+0,1Villa UlivoDarsena Due');
  });

  it('says why there is no origin and no rating by category', async () => {
    answers.guests = { ...guestsAnswer, view: { ...guestsAnswer.view, origins: [], categories: [], amountsHidden: true } };
    show(GuestsView);
    await screen.findByTestId('guests-origins');

    expect(textOf('guests-origins')).toContain('per non renderli riconoscibili');
    expect(textOf('guests-categories')).toContain('Nessun canale ha comunicato i voti per voce');
    expect(screen.queryByText('Extra venduti')).not.toBeInTheDocument();
  });
});

describe('Operatività', () => {
  it('compares the suppliers and tells what has nothing to file', async () => {
    show(OperationsView);
    await screen.findByTestId('operations-suppliers');

    expect(textOf('operations-suppliers')).toContain('Pulizie Rapide Test9693%1 h 10 min58 €1');
    expect(textOf('operations-suppliers')).toContain('Riparazioni Test8–––1');
    expect(textOf('operations-filings')).toContain('418 su 421 entro 24 ore99%');
    expect(textOf('operations-filings')).toContain('Niente da comunicare nel periodo–');
    expect(textOf('operations-cleaning')).toContain('+3 punti sul 2025');
  });
});

describe('Proprietari', () => {
  it('writes what each owner gets and the contract about to end', async () => {
    show(OwnersView);
    await screen.findByTestId('owners-table');

    expect(textOf('owners-due')).toContain('56% dei ricavi');
    expect(textOf('owners-table')).toMatch(/Renzo Proprietario TEST255\.029 €30\.673 €2\.?556 €\+6%/);
    expect(textOf('owners-table')).toContain('Proprietario anonimizzato122.450 €11.111 €926 €–');
    expect(screen.getByText('Ivo Proprietario TEST, 28 febbraio 2027')).toBeInTheDocument();
  });
});

describe('Fisco e file', () => {
  const query = { from: '2026-01-01', to: '2026-12-31', compare: 'year' as const, propertyIds: [] as string[], currency: '' };

  it('keeps every file of today, plus the margin', () => {
    const ids = suiteFiles(query, '2026-12-17', { ...DEFAULT_FEATURE_FLAGS, taxReportingExports: true }).map((file) => file.id);
    expect(ids).toEqual([
      'annual', 'withholding', 'touristTax', 'touristTaxYearEnd', 'touristTaxSummary', 'revenue', 'occupancy', 'channels', 'collections', 'payments', 'channelCosts', 'margins', 'alloggiati',
    ]);
  });

  it('says which files do not follow the filters', () => {
    const files = suiteFiles({ ...query, from: '2026-02-01', propertyIds: ['a', 'b'] }, '2026-12-17', { ...DEFAULT_FEATURE_FLAGS, taxReportingExports: true });
    const by = Object.fromEntries(files.map((file) => [file.id, file]));
    expect(by.touristTaxYearEnd.problem).toBe('wholeYear');
    expect([by.revenue.everyProperty, by.annual.everyProperty, by.margins.everyProperty]).toEqual([true, true, undefined]);
  });

  it('downloads a file with the filters of the page', async () => {
    show(FilesView, ALL, '?property=p1&property=p2');
    const row = await screen.findByTestId('file-margins');
    get.mockResolvedValueOnce({ status: 200, data: new Blob(['x'], { type: 'text/csv' }) });
    fireEvent.keyDown(within(row).getByRole('button', { name: 'Scarica: Margine per casa' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: 'CSV' }));

    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledWith(expect.any(Blob), 'casazen-margine-per-casa-2026-01-01-2026-12-31.csv'));
    const params = get.mock.calls.find(([url]) => url === '/reports/suite/files/margins')?.[1]?.params as URLSearchParams;
    expect([params.getAll('propertyId'), params.get('format')]).toEqual([['p1', 'p2'], 'csv']);
  });

  it('turns the monthly email on only when the person asks', async () => {
    vi.mocked(axios.put).mockResolvedValue({ status: 200, data: { ...emailSettings, enabled: true, collections: false, nextSendOn: '2027-01-01' } });
    show(FilesView);
    const enable = await screen.findByTestId('report-email-enable');
    expect(enable).toHaveTextContent("Attiva l'invio");
    expect(axios.put).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('report-email-collections'));
    fireEvent.click(enable);

    await screen.findByText('Prossimo invio: 1 gennaio 2027');
    expect(axios.put).toHaveBeenCalledWith(
      '/reports/suite/email', { recipientUserId: 'auth0|marta', frequency: 'Monthly', overview: true, margins: true, collections: false }, undefined,
    );
    expect(screen.getByTestId('report-email-disable')).toBeInTheDocument();
  });
});
