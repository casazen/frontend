import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import axios from '@/lib/axios';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { freezeClock } from '@/test/clock';
import { ChannelsView } from '../channels-view';
import { OccupancyView } from '../occupancy-view';
import { OverviewView } from '../overview-view';
import { RevenueView } from '../revenue-view';
import { channelCostsAnswer, channelsAnswer, frame, occupancyAnswer, overviewAnswer, revenueAnswer } from './report-suite-fixtures';

vi.mock('@/lib/axios', () => ({ default: { get: vi.fn() } }));
vi.mock('@/hooks/use-commercial-profile', () => import('@/test/subscribed-workspace'));
vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: ReactNode }) => createElement('div', null, children) }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));

const get = vi.mocked(axios.get);
const plain = (text: string | null | undefined) => (text ?? '').replace(/\u00a0|\u202f/g, ' ');
const tile = (id: string) => plain(screen.getByTestId(id).textContent);
const card = (id: string) => plain(screen.getByTestId(id).textContent);

function Address() {
  const { search } = useLocation();
  return <output data-testid="address">{search}</output>;
}

let answers: Record<string, unknown>;

function show(View: ComponentType, { search = '', granted = ['booking.read', 'payment.read', 'property.read'] } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, reportsSuite: true, unifiedNavigation: true }, isLoading: false } as never}>
        <WorkspaceContext.Provider value={{ hasPermission: (_: string, permission: string) => granted.includes(permission) } as never}>
          <MemoryRouter initialEntries={[`/app/short-rent/reports${search}`]}>
            <View />
            <Address />
          </MemoryRouter>
        </WorkspaceContext.Provider>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  freezeClock(new Date('2026-12-17T12:00:00Z'));
  await i18n.changeLanguage('it');
  answers = {
    overview: overviewAnswer,
    revenue: revenueAnswer,
    occupancy: occupancyAnswer,
    channels: channelsAnswer,
    'channel-costs': channelCostsAnswer,
  };
  get.mockImplementation(async (url: string) => ({ data: answers[url.split('/').at(-1) ?? ''] }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  get.mockReset();
});

describe('Panoramica', () => {
  it('writes the numbers of the server with what each is measured on', async () => {
    show(OverviewView);
    await screen.findByTestId('kpi-revenue');

    expect(tile('kpi-revenue')).toContain('198.072 €');
    expect(tile('kpi-revenue')).toContain('+6% sul 2025');
    expect(tile('kpi-revenue')).toContain('1 gen – 31 dic, con i soggiorni già confermati');
    expect(tile('kpi-occupancy')).toContain('+2 punti sul 2025');
    expect(tile('kpi-occupancy')).toContain('1.296 notti su 2.190');
    expect(tile('kpi-booked')).toContain('Già prenotato, gen–mar');
    expect(tile('kpi-booked')).toContain('+4% su un anno fa');
    expect(card('card-sources')).toContain('crescono di 5 punti: circa 1.585 € di commissioni in meno.');
    expect(card('chart-revenue')).toContain('Dicembre tratteggiato: 14 giorni devono ancora passare.');
    expect(card('card-properties')).toContain('Loft Funivia è in CHF');
    expect(screen.getByText(/7 soggiorni sono senza prezzo/)).toBeInTheDocument();
  });

  it('leads each thing to look at to the page where it is settled', async () => {
    show(OverviewView);
    const watch = within(await screen.findByTestId('report-suite-watch'));

    expect(watch.getByText("Baita Larice perde l'11%")).toBeInTheDocument();
    expect(watch.getByText('20 notti isolate a gennaio')).toBeInTheDocument();
    expect(watch.getByRole('link', { name: 'Vedi prezzi e disponibilità' })).toHaveAttribute('href', `/app/short-rent/properties/${overviewAnswer.overview.watch.below?.id}/pricing`);
    expect(watch.getByRole('link', { name: 'Abbassa il minimo su quelle notti' })).toHaveAttribute('href', '/app/short-rent/bookings/calendar?from=2027-01-01');
    expect(watch.getByRole('link', { name: 'Vai agli incassi' })).toHaveAttribute('href', '/app/short-rent/payments?chip=toCollect&rf=overdue');
  });

  it('says that a number is not known and draws no comparison when there is none', async () => {
    answers.overview = {
      frame: { ...frame, comparison: null, otherCurrency: [] },
      overview: {
        ...overviewAnswer.overview,
        previous: null,
        agencyShare: { amount: null, estimated: false },
        previousAgencyShare: null,
        directGrowth: null,
        booked: { ...overviewAnswer.overview.booked, previous: null },
        watch: { below: null, isolated: null, overdue: null },
      },
    };
    show(OverviewView, { search: '?compare=none' });
    await screen.findByTestId('kpi-revenue');

    expect(tile('kpi-agency')).toContain('Non disponibile');
    expect(tile('kpi-revenue')).not.toContain('%');
    expect(screen.queryByTestId('report-suite-watch')).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Sul 2025' })).not.toBeInTheDocument();
    expect(get.mock.calls[0][1]?.params.get('compare')).toBe('none');
  });

  it('leaves the share of the agency out for who may not read the statements', async () => {
    answers.overview = { ...overviewAnswer, overview: { ...overviewAnswer.overview, agencyShare: null, previousAgencyShare: null } };
    show(OverviewView);
    await screen.findByTestId('kpi-revenue');
    expect(screen.queryByTestId('kpi-agency')).not.toBeInTheDocument();
  });

  it('keeps the filters in the address and asks the server for them', async () => {
    show(OverviewView, { search: '?period=custom&from=2026-06-01&to=2026-06-30&currency=CHF' });
    await screen.findByTestId('kpi-revenue');
    expect(get.mock.calls[0][1]?.params.toString()).toBe('from=2026-06-01&to=2026-06-30&compare=year&currency=CHF');

    fireEvent.click(screen.getByTestId('report-suite-filters-open'));
    fireEvent.change(await screen.findByLabelText('Confronta con'), { target: { value: 'previous' } });
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('compare=previous'));
    expect(screen.getByRole('link', { name: 'Canali' }).getAttribute('href')).toContain('compare=previous');
  });

  it('does not ask the server while the days are not a period', async () => {
    show(OverviewView, { search: '?period=custom&from=2026-06-30&to=2026-06-01' });
    expect(await screen.findByTestId('report-suite-no-period')).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('says that the report did not come, and tries again', async () => {
    get.mockRejectedValueOnce(new Error('down'));
    show(OverviewView);
    expect(await screen.findByText('Non siamo riusciti a caricare il report')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Riprova/ }));
    expect(await screen.findByTestId('kpi-revenue')).toBeInTheDocument();
  });
});

describe('Ricavi e prezzi', () => {
  it('counts fewer cancellations as good and keeps the stays without a price apart', async () => {
    show(RevenueView);
    await screen.findByTestId('kpi-lost');

    expect(tile('kpi-lost')).toContain('-9% sul 2025');
    expect(screen.getByTestId('kpi-lost').querySelector('.text-\\[\\#166534\\]')).not.toBeNull();
    expect(tile('kpi-lead')).toContain('Stima');
    expect(tile('kpi-lead')).toContain('31 giorni');
    expect(tile('kpi-unpriced')).toContain('7');
    expect(card('card-week')).toContain('Il feriale ha più spazio: 1 punto di occupazione vale 2.104 € nel periodo.');
    expect(card('card-pickup')).toContain('+465 €');
    expect(card('card-pickup')).toContain('Stima: per le prenotazioni importate');
  });

  it('gives the numbers of a chart as a table', async () => {
    show(RevenueView);
    const chart = within(await screen.findByTestId('chart-booked'));
    fireEvent.click(chart.getByRole('button', { name: 'Vedi i numeri' }));
    expect(plain(chart.getByRole('row', { name: /gennaio 2027/ }).textContent)).toBe('gennaio 20279.400 €8.100 €');
  });
});

describe('Occupazione', () => {
  it('opens for who may not read payments, with no amount', async () => {
    show(OccupancyView, { granted: ['booking.read', 'property.read'] });
    await screen.findByTestId('kpi-free');

    expect(tile('kpi-free')).toContain('Notti libere a gennaio');
    expect(tile('kpi-isolated')).toContain('buchi fino a 2 notti');
    expect(card('card-lengths')).toContain('44%');
    expect(document.body.textContent).not.toContain('€');
    expect(screen.queryByRole('link', { name: 'Panoramica' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Canali' })).not.toBeInTheDocument();
  });

  it('names every night of the next month', async () => {
    show(OccupancyView);
    const row = within(await screen.findByTestId('card-nights')).getByRole('row', { name: /Villa Ulivo/ });
    const nights = [...row.querySelectorAll('td')].map((cell) => cell.textContent);
    expect(nights).toHaveLength(31);
    expect(nights.slice(12, 16)).toEqual(['Occupata', 'Isolata', 'Isolata', 'Occupata']);
  });
});

describe('Canali', () => {
  it('writes the estimate and what is not known, and the channel that needs a look', async () => {
    show(ChannelsView);
    await screen.findByTestId('kpi-commission');

    expect(tile('kpi-commission')).toContain('12,5% dei ricavi');
    expect(tile('kpi-best')).toContain('Diretta');
    expect(tile('kpi-to-check')).toContain('Booking.com in ritardo');
    expect(card('card-channels')).toContain('14 soggiorni.');
    expect(card('card-channels')).toContain('Commissione non nota per 2 soggiorni');
    expect(card('card-states')).toContain('Calendario aggiornato 5 ore fa');
    expect(card('card-states')).toContain('Diretto, 6 immobili prenotabili');
  });

  it('keeps the detail and the files of the channel costs, for all the properties or one', async () => {
    const { unmount } = show(ChannelsView);
    await waitFor(() => expect(screen.getByTestId('channel-costs-export-csv')).toBeEnabled());
    expect(screen.getAllByTestId('channel-costs-row')).toHaveLength(1);
    unmount();

    show(ChannelsView, { search: `?property=${frame.properties[0].id}&property=${frame.properties[1].id}` });
    expect(await screen.findByText(/scegline uno nei filtri/)).toBeInTheDocument();
    expect(screen.queryByTestId('channel-costs-export-csv')).not.toBeInTheDocument();
  });
});
