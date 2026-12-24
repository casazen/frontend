import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { ross1000Api } from '@/api/ross1000.api';
import type { Ross1000Month, Ross1000MonthDay } from '@/types/ross1000.types';
import { Ross1000MonthSection } from '../ross1000-month';
import { readyDaysOf } from '../ross1000-month-model';

vi.mock('@/api/ross1000.api', () => ({ ross1000Api: { getMonth: vi.fn(), downloadMonthFile: vi.fn(), saveCapacity: vi.fn(), preview: vi.fn(), send: vi.fn() } }));
vi.mock('@/features/compliance/components/compliance-configure-link', () => ({ ComplianceConfigureLink: () => <a href="/settings">configure</a> }));
vi.mock('@/components/shared/manual-hint', () => ({ ManualHint: ({ children }: { children: ReactNode }) => <span hidden>{children}</span> }));

const rooms = { open: true, occupiedRooms: 1, availableRooms: 2, availableBeds: 4 };
const day = (n: number, more: Partial<Ross1000MonthDay> = {}): Ross1000MonthDay => ({
  day: `2026-10-0${n}`, arrivals: 1, departures: 0, present: 2, capacity: rooms, capacityConfirmed: true, state: 'ready', problem: null, hash: `h${n}`, accepted: 0, rejected: 0, ...more,
});
const month = (days: Ross1000MonthDay[], more: Partial<Ross1000Month> = {}): Ross1000Month => ({ month: '2026-10', configured: true, canSend: true, credentialsUpdatedAt: '2026-09-01T10:00:00Z', days, ...more });
const answer = (state: string) => ({ state, hash: 'x', arrivals: 1, departures: 0, accepted: 0, rejected: 0, records: [] });

async function show(data: Ross1000Month) {
  vi.mocked(ross1000Api.getMonth).mockResolvedValue(data);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><Ross1000MonthSection property={{ id: 'p1', name: 'Casa TEST' }} month="2026-10" /></MemoryRouter>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(screen.queryByTestId('ross1000-not-configured') ?? screen.queryByTestId('ross1000-file')).not.toBeNull());
}
const confirmSending = async () => {
  fireEvent.click(await screen.findByTestId('ross1000-send-ready'));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Invia i giorni' }));
};

describe('Ross1000MonthSection', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.resetAllMocks();
  });

  it('SendReady_OnlyTheReadyDays_FromTheOldest_WithTheHashOnScreen', async () => {
    vi.mocked(ross1000Api.send).mockResolvedValue(answer('accepted'));
    await show(month([day(1), day(2, { state: 'accepted' }), day(3, { state: 'correction' }), day(4), day(5, { state: 'open' })]));
    await confirmSending();
    await screen.findByText('2 giorni inviati.');
    expect(vi.mocked(ross1000Api.send).mock.calls).toEqual([['p1', '2026-10-01', rooms, 'h1'], ['p1', '2026-10-04', rooms, 'h4']]);
  });

  it('SendReady_NothingLeavesBeforeTheConfirmation_AndProposedRoomsAreTold', async () => {
    await show(month([day(1, { capacityConfirmed: false })]));
    fireEvent.click(await screen.findByTestId('ross1000-send-ready'));
    expect(screen.getByRole('dialog')).toHaveTextContent('1 giorno ha camere e letti proposti');
    expect(ross1000Api.send).not.toHaveBeenCalled();
  });

  it.each([['credentials_rejected', 1], ['unknown', 1], ['rejected', 2]])('SendReady_WhenTheFirstAnswerIs_%s_Sends%i', async (state, calls) => {
    vi.mocked(ross1000Api.send).mockResolvedValue(answer(state));
    await show(month([day(1), day(2)]));
    await confirmSending();
    await screen.findByText('Nessun giorno inviato.');
    expect(ross1000Api.send).toHaveBeenCalledTimes(calls);
  });

  it('WithoutDirectSending_OffersTheFileAndNoSend', async () => {
    await show(month([day(1, { state: 'preview_only' })], { canSend: false }));
    expect(screen.queryByTestId('ross1000-send-ready')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: /^Controlla il/ })[0]);
    expect(screen.queryByRole('button', { name: 'Salva e invia' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(ross1000Api.saveCapacity).toHaveBeenCalledWith('p1', '2026-10-01', rooms));
  });

  it('SaveAndSend_WhenTheFiguresMoved_DoesNotSend', async () => {
    vi.mocked(ross1000Api.preview).mockResolvedValue({ ...answer('ready'), arrivals: 3 });
    await show(month([day(1)]));
    fireEvent.click(screen.getAllByRole('button', { name: /^Controlla il/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Salva e invia' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('I dati sono cambiati');
    expect(ross1000Api.send).not.toHaveBeenCalled();
  });

  it('NotConfigured_LeadsToTheSettings', async () => {
    await show(month([], { configured: false, canSend: false }));
    expect(screen.getByTestId('ross1000-not-configured')).toHaveTextContent('Portale non configurato');
    expect(screen.queryByTestId('ross1000-file')).toBeNull();
  });

  it('readyDaysOf_WithoutDirectSending_IsEmpty', () => {
    expect(readyDaysOf(month([day(1)], { canSend: false }))).toEqual([]);
  });
});
