import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { revenueStrategyApi } from '@/api/revenue-strategy.api';
import i18n from '@/i18n/config';
import { REVENUE_STRATEGY_KEY } from '@/queries/use-revenue-strategy';
import { expectNoAxeViolations } from '@/test/axe';
import { stubViewportWidth } from '@/test/viewport';
import type { RevenuePeriod, RevenueStrategy } from '@/types/revenue-strategy.types';
import { RevenueStrategyPage } from '../pages/revenue-strategy-page';

vi.mock('@/api/revenue-strategy.api', () => ({ revenueStrategyApi: { get: vi.fn(), save: vi.fn(), createPeriod: vi.fn(), updatePeriod: vi.fn(), removePeriod: vi.fn() } }));
const api = vi.mocked(revenueStrategyApi);

const HOUSES: RevenueStrategy['houses'] = [
  { propertyId: 'vul', name: 'Villa Ulivo TEST', code: 'VUL', nightlyRate: 180, currency: 'EUR', priceFloor: 120, priceCeiling: 320 },
  { propertyId: 'lim', name: 'Limonaia TEST', code: 'LIM', nightlyRate: 110, currency: 'EUR', priceFloor: null, priceCeiling: null },
  { propertyId: 'blr', name: 'Baita Larice TEST', code: null, nightlyRate: 140, currency: 'EUR', priceFloor: 150, priceCeiling: 260 },
];
const FAIR: RevenuePeriod = { id: 'fair', name: 'Sagra di San Giovanni TEST', from: '2027-06-20', to: '2027-06-24', demand: 'high', propertyIds: ['vul', 'lim'] };
const NOVEMBER: RevenuePeriod = { id: 'november', name: 'Novembre', from: '2027-11-03', to: '2027-11-30', demand: 'low', propertyIds: null };
const VALUES = { priority: 'balanced', targetOccupancyPercent: 70, lastMinuteDays: 7, maxDropPercent: 20, maxRaisePercent: 30, minNightsAtLeast: 1, minNightsAtMost: 7 } as const;
const SAVED: RevenueStrategy = { ...VALUES, updatedAt: '2026-12-27T09:00:00Z', updatedBy: { userId: 'user-1', displayName: 'Marta R.' }, houses: HOUSES, periods: [FAIR, NOVEMBER] };
const NEVER_SAVED: RevenueStrategy = {
  priority: 'balanced', targetOccupancyPercent: null, lastMinuteDays: null, maxDropPercent: null, maxRaisePercent: null, minNightsAtLeast: null, minNightsAtMost: null,
  updatedAt: null, updatedBy: null, houses: HOUSES.map((house) => ({ ...house, priceFloor: null, priceCeiling: null })), periods: [],
};

async function open(strategy = SAVED) {
  api.get.mockResolvedValue(strategy);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><MemoryRouter><RevenueStrategyPage /></MemoryRouter></QueryClientProvider>);
  await screen.findByTestId('settings-revenue-strategy');
  return { client, ...view };
}

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const write = (field: string, value: string) => type(screen.getByTestId(`strategy-${field}`), value);
const saveButton = () => screen.getByTestId('sheet-save');
const periodForm = () => screen.findByTestId('strategy-period-form');
const send = async () => fireEvent.click(within(await periodForm()).getByRole('button', { name: 'Salva' }));

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('RevenueStrategyPage', () => {
  it('waits for the strategy, says when it cannot be read and reads it again', async () => {
    api.get.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(SAVED);
    const client = new QueryClient();
    render(<QueryClientProvider client={client}><MemoryRouter><RevenueStrategyPage /></MemoryRouter></QueryClientProvider>);
    expect(screen.queryByTestId('settings-revenue-strategy')).not.toBeInTheDocument();
    expect(await screen.findByText('Impossibile caricare la strategia dei ricavi.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('shared.errorState.retry') }));
    expect(await screen.findByTestId('settings-revenue-strategy')).toBeInTheDocument();
  });

  it('shows everything that is saved, with the way to the agents and without accessibility problems', async () => {
    const { container } = await open();
    expect(screen.getByRole('radio', { name: /Equilibrio/ })).toBeChecked();
    expect(screen.getByLabelText('Occupazione obiettivo (%)')).toHaveValue('70');
    expect(screen.getByLabelText('Soggiorno minimo: mai sopra (notti)')).toHaveValue('7');
    expect(screen.getByLabelText('Minimo a notte di Villa Ulivo TEST')).toHaveValue('120,00');
    expect(screen.getByLabelText('Massimo a notte di Limonaia TEST')).toHaveValue('');
    const periods = screen.getByRole('table', { name: 'Periodi ed eventi' });
    expect(within(periods).getByRole('row', { name: /Sagra di San Giovanni TEST 20\/06\/2027 – 24\/06\/2027 Alta 2 immobili/ })).toBeInTheDocument();
    expect(within(periods).getByRole('row', { name: /Novembre 03\/11\/2027 – 30\/11\/2027 Bassa Tutti/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agenti AI' })).toHaveAttribute('href', '/app/short-rent/settings/agents');
    expect(screen.getByTestId('sheet-last-change')).toHaveTextContent('Marta R.');
    expect(screen.queryByTestId('strategy-first-time')).not.toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    await expectNoAxeViolations(container);
  });

  it('says the first time that nothing is limited and that there are no periods', async () => {
    await open(NEVER_SAVED);
    expect(screen.getByTestId('strategy-first-time')).toHaveTextContent('Nessun limite impostato. Gli agenti usano solo i limiti che scrivi nella richiesta.');
    expect(screen.getByText('Nessun periodo. Aggiungi le fiere, le feste e le stagioni che contano per le tue case.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Equilibrio/ })).toBeChecked();
    expect(screen.getByLabelText('Ribasso massimo (%)')).toHaveValue('');
  });

  it('saves the goal, the limits and only the houses that changed in one request', async () => {
    const answer: RevenueStrategy = { ...SAVED, priority: 'price', maxDropPercent: null, houses: [HOUSES[0], { ...HOUSES[1], priceFloor: 80.5 }, HOUSES[2]] };
    api.save.mockResolvedValue(answer);
    const { client } = await open();
    fireEvent.click(screen.getByRole('radio', { name: /Difendere il prezzo/ }));
    write('maxDropPercent', '');
    write('floor:lim', '80,5');
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Che cosa conta di più, Ribasso massimo, Limonaia TEST');
    fireEvent.click(saveButton());

    await waitFor(() => expect(client.getQueryData(REVENUE_STRATEGY_KEY)).toEqual(answer));
    expect(api.save).toHaveBeenCalledExactlyOnceWith({ ...VALUES, priority: 'price', maxDropPercent: null, houses: [{ propertyId: 'lim', priceFloor: 80.5, priceCeiling: null }] });
    await waitFor(() => expect(screen.getByLabelText('Minimo a notte di Limonaia TEST')).toHaveValue('80,50'));
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Tutto salvato');
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('leaves what a colleague changed since the page was opened', async () => {
    api.save.mockResolvedValue(SAVED);
    await open();
    write('targetOccupancyPercent', '80');
    write('floor:lim', '80');
    api.get.mockResolvedValue({ ...SAVED, maxDropPercent: 10, houses: HOUSES.map((house) => (house.propertyId === 'lim' ? { ...house, priceCeiling: 300 } : house)) });
    fireEvent.click(saveButton());
    await waitFor(() => expect(api.save).toHaveBeenCalledOnce());
    expect(api.save.mock.calls[0][0]).toEqual({ ...VALUES, targetOccupancyPercent: 80, maxDropPercent: 10, houses: [{ propertyId: 'lim', priceFloor: 80, priceCeiling: 300 }] });
  });

  it('keeps what was written when the save fails, and goes back to the saved values on request', async () => {
    api.save.mockRejectedValue(new Error('down'));
    await open();
    write('lastMinuteDays', '10');
    fireEvent.click(saveButton());
    expect(await screen.findByText('Non siamo riusciti a salvare. Riprova.')).toBeInTheDocument();
    expect(screen.getByLabelText('Ultimo minuto (giorni)')).toHaveValue('10');
    fireEvent.click(within(screen.getByTestId('sheet-save-bar')).getByRole('button', { name: 'Annulla' }));
    expect(screen.getByLabelText('Ultimo minuto (giorni)')).toHaveValue('7');
    expect(screen.queryByText('Non siamo riusciti a salvare. Riprova.')).not.toBeInTheDocument();
  });

  it('says next to «Salva» that the save failed', async () => {
    api.save.mockRejectedValue({ response: { status: 400, data: { detail: 'Il minimo supera il massimo in Villa Ulivo TEST.' } }, isAxiosError: true });
    await open();
    write('lastMinuteDays', '10');
    fireEvent.click(saveButton());
    expect(await within(screen.getByTestId('sheet-save-bar')).findByRole('alert')).toHaveTextContent('Il minimo supera il massimo in Villa Ulivo TEST.');
  });

  it('reads a price written with the thousands apart', async () => {
    api.save.mockResolvedValue(SAVED);
    await open();
    write('floor:lim', '1.200,50');
    write('ceiling:lim', '2.000');
    fireEvent.click(saveButton());
    await waitFor(() => expect(api.save).toHaveBeenCalledOnce());
    expect(api.save.mock.calls[0][0].houses).toEqual([{ propertyId: 'lim', priceFloor: 1200.5, priceCeiling: 2000 }]);
  });

  it('does not take for an edit what someone else changed, and keeps what was written here', async () => {
    const { client } = await open();
    write('lastMinuteDays', '10');
    const added = { ...HOUSES[1], propertyId: 'new', name: 'Casa Glicine TEST', code: 'CGL' };
    act(() => { client.setQueryData(REVENUE_STRATEGY_KEY, { ...SAVED, maxDropPercent: 15, houses: [...HOUSES, added] }); });
    await waitFor(() => expect(screen.getByLabelText('Ribasso massimo (%)')).toHaveValue('15'));
    expect(screen.getByLabelText('Ultimo minuto (giorni)')).toHaveValue('10');
    expect(screen.getByLabelText('Minimo a notte di Casa Glicine TEST')).toHaveValue('');
    expect(screen.getByTestId('sheet-save-bar')).not.toHaveTextContent('Ribasso massimo');
  });

  it('keeps what is written while the save is under way', async () => {
    let answer: (strategy: RevenueStrategy) => void = () => {};
    api.save.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    await open();
    write('lastMinuteDays', '10');
    fireEvent.click(saveButton());
    await waitFor(() => expect(api.save).toHaveBeenCalledOnce());
    write('maxDropPercent', '25');
    await act(async () => answer({ ...SAVED, lastMinuteDays: 10 }));
    await waitFor(() => expect(screen.getByTestId('sheet-save-bar')).not.toHaveTextContent('Ultimo minuto'));
    expect(screen.getByLabelText('Ribasso massimo (%)')).toHaveValue('25');
    expect(saveButton()).toBeEnabled();
  });

  it.each([
    ['targetOccupancyPercent', '140', 'Tra 10 e 100.'],
    ['lastMinuteDays', '61', 'Tra 1 e 60.'],
    ['maxDropPercent', '0', 'Tra 1 e 90.'],
    ['maxRaisePercent', '12,5', 'Tra 1 e 200.'],
    ['minNightsAtMost', 'tre', 'Tra 1 e 30.'],
    ['minNightsAtLeast', '8', 'Il primo numero supera il secondo.'],
    ['floor:vul', '340', 'Il minimo supera il massimo.'],
    ['ceiling:lim', '0', 'Tra 0,01 e 100000.'],
  ])('stops the save while %s is «%s»', async (field, value, message) => {
    await open();
    write(field, value);
    const input = screen.getByTestId(`strategy-${field}`);
    expect(input).toHaveAccessibleDescription(expect.stringContaining(message));
    expect(input).toBeInvalid();
    expect(saveButton()).toBeDisabled();
  });

  it('only warns about a base price under the minimum, also while it is written', async () => {
    await open();
    const row = (name: RegExp) => within(screen.getByTestId('strategy-houses')).getByRole('row', { name });
    expect(row(/Baita Larice TEST/)).toHaveTextContent('Il prezzo base è sotto il minimo');
    expect(row(/Limonaia TEST/)).not.toHaveTextContent('Il prezzo base è sotto il minimo');
    write('floor:lim', '111');
    expect(row(/Limonaia TEST/)).toHaveTextContent('Il prezzo base è sotto il minimo');
    expect(saveButton()).toBeEnabled();
  });

  it('lets an organization without houses write the limits', async () => {
    api.save.mockResolvedValue({ ...NEVER_SAVED, houses: [], maxDropPercent: 20, updatedAt: '2026-12-27T10:00:00Z' });
    await open({ ...NEVER_SAVED, houses: [] });
    expect(within(screen.getByTestId('strategy-houses')).getByText('Non hai ancora immobili in affitto breve.')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    write('maxDropPercent', '20');
    fireEvent.click(saveButton());
    await waitFor(() => expect(api.save.mock.calls[0]?.[0]).toMatchObject({ maxDropPercent: 20, houses: [] }));
  });

  it('finds a house by name or code and keeps what was written in the others', async () => {
    await open();
    write('floor:vul', '130');
    const search = screen.getByRole('searchbox', { name: 'Cerca un immobile' });
    type(search, 'lim');
    expect(screen.queryByTestId('strategy-floor:vul')).not.toBeInTheDocument();
    expect(screen.getByTestId('strategy-floor:lim')).toBeInTheDocument();
    type(search, 'zzz');
    expect(screen.getByText('Nessun immobile corrisponde alla ricerca.')).toBeInTheDocument();
    type(search, 'Ulivo');
    expect(screen.getByTestId('strategy-floor:vul')).toHaveValue('130');
  });
});

describe('the periods of the strategy', () => {
  it('creates a period for some houses at once and keeps the unsaved values of the page', async () => {
    api.createPeriod.mockImplementation(async (body) => ({ ...SAVED, updatedAt: '2026-12-27T10:00:00Z', periods: [...SAVED.periods, { ...body, id: 'new' }] }));
    await open();
    write('lastMinuteDays', '10');
    fireEvent.click(screen.getByTestId('strategy-period-new'));
    const form = await periodForm();
    type(within(form).getByLabelText('Nome'), ' Fiera TEST ');
    type(within(form).getByLabelText('Dal'), '2027-03-01');
    type(within(form).getByLabelText('Al'), '2027-03-05');
    fireEvent.click(within(form).getByRole('button', { name: 'Bassa' }));
    fireEvent.click(within(form).getByRole('radio', { name: 'Solo alcuni' }));
    fireEvent.click(within(form).getByRole('button', { name: 'Aggiungi' }));
    fireEvent.click(await screen.findByRole('checkbox', { name: 'LIM · Limonaia TEST' }));
    expect(form).toHaveTextContent('LIM · Limonaia TEST');
    fireEvent.submit(form);

    await waitFor(() => expect(screen.queryByTestId('strategy-period-form')).not.toBeInTheDocument());
    expect(api.createPeriod).toHaveBeenCalledExactlyOnceWith({ name: 'Fiera TEST', from: '2027-03-01', to: '2027-03-05', demand: 'low', propertyIds: ['lim'] });
    expect(screen.getByText('Fiera TEST')).toBeInTheDocument();
    expect(screen.getByLabelText('Ultimo minuto (giorni)')).toHaveValue('10');
    expect(api.save).not.toHaveBeenCalled();
  });

  it('sends a period only after the save under way, and does not close the dialog while it is sent', async () => {
    let saved: (strategy: RevenueStrategy) => void = () => {};
    let created: (strategy: RevenueStrategy) => void = () => {};
    api.save.mockReturnValue(new Promise((resolve) => { saved = resolve; }));
    api.createPeriod.mockReturnValue(new Promise((resolve) => { created = resolve; }));
    await open();
    write('lastMinuteDays', '10');
    fireEvent.click(saveButton());
    fireEvent.click(screen.getByTestId('strategy-period-new'));
    const form = await periodForm();
    type(within(form).getByLabelText('Nome'), 'Fiera TEST');
    type(within(form).getByLabelText('Dal'), '2027-03-01');
    type(within(form).getByLabelText('Al'), '2027-03-05');
    await send();
    await waitFor(() => expect(within(form).getByRole('button', { name: 'Annulla' })).toBeDisabled());
    expect(api.createPeriod).not.toHaveBeenCalled();
    fireEvent.keyDown(form, { key: 'Escape' });
    expect(screen.getByTestId('strategy-period-form')).toBeInTheDocument();

    await act(async () => saved({ ...SAVED, lastMinuteDays: 10 }));
    await waitFor(() => expect(api.createPeriod).toHaveBeenCalledOnce());
    await act(async () => created({ ...SAVED, lastMinuteDays: 10, periods: [...SAVED.periods, { ...NOVEMBER, id: 'new', name: 'Fiera TEST' }] }));
    await waitFor(() => expect(screen.queryByTestId('strategy-period-form')).not.toBeInTheDocument());
    expect(screen.getByText('Fiera TEST')).toBeInTheDocument();
    expect(screen.getByLabelText('Ultimo minuto (giorni)')).toHaveValue('10');
  });

  it('says what is wrong in a period and sends nothing', async () => {
    await open();
    fireEvent.click(screen.getByTestId('strategy-period-new'));
    const form = await periodForm();
    fireEvent.click(within(form).getByRole('radio', { name: 'Solo alcuni' }));
    await send();
    expect(form).toHaveTextContent('Scrivi un nome.');
    expect(form).toHaveTextContent('Scegli almeno un immobile.');
    expect(within(form).getByLabelText('Dal')).toHaveAccessibleDescription(i18n.t('validation.required'));
    expect(within(form).getByRole('button', { name: 'Salva' })).toBeDisabled();

    const end = within(form).getByLabelText('Al');
    type(within(form).getByLabelText('Dal'), '2027-06-20');
    type(end, '2027-06-18');
    expect(end).toHaveAccessibleDescription('La fine viene prima dell’inizio.');
    type(end, '2028-06-20');
    expect(end).toHaveAccessibleDescription('Al massimo 366 giorni.');
    type(end, '2028-06-19');
    expect(end).toBeValid();
    expect(api.createPeriod).not.toHaveBeenCalled();
  });

  it('changes a period and keeps the dialog open with the words of the server when it refuses', async () => {
    api.updatePeriod.mockRejectedValueOnce({ response: { status: 400, data: { detail: 'Il nome è già usato.' } }, isAxiosError: true });
    api.updatePeriod.mockResolvedValueOnce({ ...SAVED, periods: [{ ...FAIR, name: 'Sagra TEST' }, NOVEMBER] });
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Modifica «Sagra di San Giovanni TEST»' }));
    type(within(await periodForm()).getByLabelText('Nome'), 'Sagra TEST');
    await send();
    expect(await screen.findByText('Il nome è già usato.')).toBeInTheDocument();
    await send();
    await waitFor(() => expect(screen.queryByTestId('strategy-period-form')).not.toBeInTheDocument());
    expect(api.updatePeriod).toHaveBeenLastCalledWith('fair', { name: 'Sagra TEST', from: '2027-06-20', to: '2027-06-24', demand: 'high', propertyIds: ['vul', 'lim'] });
    expect(screen.getByText('Sagra TEST')).toBeInTheDocument();
  });

  it('deletes a period only after the question, and leaves the focus on «Nuovo periodo»', async () => {
    api.removePeriod.mockResolvedValue({ ...SAVED, periods: [FAIR] });
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Modifica «Novembre»' }));
    fireEvent.click(within(await periodForm()).getByRole('button', { name: 'Elimina' }));
    const question = await screen.findByRole('dialog', { name: 'Eliminare «Novembre»?' });
    expect(question).toHaveTextContent('Gli agenti non ne terranno più conto. Prezzi e regole del calendario restano come sono.');
    expect(api.removePeriod).not.toHaveBeenCalled();
    fireEvent.click(within(question).getByRole('button', { name: 'Elimina' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.removePeriod.mock.calls[0][0]).toBe('november');
    expect(screen.queryByText('Novembre')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('strategy-period-new')).toHaveFocus());
  });

  it('takes no more than 60 periods', async () => {
    await open({ ...SAVED, periods: Array.from({ length: 60 }, (_, index) => ({ ...NOVEMBER, id: `p${index}`, name: `Periodo ${index} TEST` })) });
    expect(screen.getByTestId('strategy-period-new')).toBeDisabled();
    expect(screen.getByText('Hai già 60 periodi: eliminane uno.')).toBeInTheDocument();
  });
});

describe('the strategy on a phone', () => {
  it('shows cards instead of tables, with the short words of the phone', async () => {
    stubViewportWidth(390);
    const { container } = await open();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Agenti AI' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Minimo e massimo di ogni immobile' })).toBeInTheDocument();
    expect(screen.getByText('Ribasso e aumento si misurano sul prezzo della casa per quella notte. Un campo vuoto non limita nulla.')).toBeInTheDocument();
    expect(screen.getByLabelText('Minimo a notte di Villa Ulivo TEST')).toHaveValue('120,00');
    expect(screen.getByText(/^Prezzo base 180,00/)).toBeInTheDocument();
    expect(screen.getByText('Immobili: 2 immobili')).toBeInTheDocument();
    await expectNoAxeViolations(container);

    fireEvent.click(screen.getByTestId('strategy-period-new'));
    const form = await periodForm();
    expect(form).toHaveTextContent('Alta: niente sconti proposti per quelle notti. Bassa: niente aumenti.');
    fireEvent.click(within(form).getByRole('button', { name: 'Chiudi senza salvare' }));
    await waitFor(() => expect(screen.queryByTestId('strategy-period-form')).not.toBeInTheDocument());
  });
});
