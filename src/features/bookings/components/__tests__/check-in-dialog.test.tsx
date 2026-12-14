import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { alloggiatiApi } from '@/api/alloggiati.api';
import { bookingsApi } from '@/api/bookings.api';
import { NOON_UTC, freezeClock } from '@/test/clock';
import type { Booking } from '@/types';
import type { AlloggiatiStatusDto, GuestNotificationKind } from '@/types/alloggiati.types';
import { CheckInDialog } from '../check-in-dialog';

vi.mock('@/hooks/use-commercial-profile', () => import('@/test/subscribed-workspace'));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/alloggiati.api', () => ({ alloggiatiApi: { getStatus: vi.fn() } }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: { checkIn: vi.fn() } }));

const BOOKING_ID = 'c0c1d2e3-0000-4000-8000-000000000301';

const lateStay = {
  id: BOOKING_ID,
  propertyId: 'p-1',
  status: 'Confirmed',
  checkInDate: '2020-01-10T00:00:00Z',
  checkOutDate: '2020-01-12T00:00:00Z',
  guest: { firstName: 'Anna', lastName: 'Keller' },
} as Booking;

function statusOf(guestNotification: GuestNotificationKind): AlloggiatiStatusDto {
  return { bookingId: BOOKING_ID, status: guestNotification === 'Alloggiati' ? 'DaInviareManualmente' : 'NotDue', dataComplete: false, guestNotification } as AlloggiatiStatusDto;
}

function renderDialog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    createElement(I18nextProvider, { i18n },
      createElement(QueryClientProvider, { client },
        createElement(MemoryRouter, null, createElement(CheckInDialog, { booking: lateStay, open: true, onOpenChange: vi.fn() })))),
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  freezeClock(NOON_UTC);
  await i18n.changeLanguage('it');
  vi.mocked(bookingsApi.checkIn).mockResolvedValue({ ...lateStay, status: 'CheckedIn', guestDataComplete: false } as Awaited<ReturnType<typeof bookingsApi.checkIn>>);
});

describe('CheckInDialog', () => {
  it.each(['Ticino', 'SwissCanton'] as const)('CheckInDialog_SwissStay%s_TalksOfTheCantonNeverOfAlloggiati', async (kind) => {
    vi.mocked(alloggiatiApi.getStatus).mockResolvedValue(statusOf(kind));
    renderDialog();

    expect(await screen.findByTestId('guest-data-incomplete')).toBeInTheDocument();
    expect(screen.getByTestId('register-arrival-late')).toHaveTextContent(i18n.t('booking.arrival.lateNoticeSwiss', { date: '10 gennaio 2020' }));
    expect(screen.getByTestId('register-arrival-dialog')).not.toHaveTextContent(/alloggiati|questura/i);

    fireEvent.click(screen.getByTestId('register-arrival-submit'));

    await waitFor(() => expect(toast.warning).toHaveBeenCalledTimes(1));
    expect(vi.mocked(toast.warning).mock.calls[0][0]).toBe(i18n.t('booking.arrival.registeredDataIncompleteSwiss'));
  });

  it('CheckInDialog_ItalianStay_KeepsTheAlloggiatiWords', async () => {
    vi.mocked(alloggiatiApi.getStatus).mockResolvedValue(statusOf('Alloggiati'));
    renderDialog();

    expect(await screen.findByTestId('guest-data-incomplete')).toHaveTextContent(i18n.t('booking.arrival.guestDataIncomplete'));
    expect(screen.getByTestId('register-arrival-late')).toHaveTextContent(/Alloggiati Web/);

    fireEvent.click(screen.getByTestId('register-arrival-submit'));

    await waitFor(() => expect(toast.warning).toHaveBeenCalledTimes(1));
    expect(vi.mocked(toast.warning).mock.calls[0][0]).toBe(i18n.t('booking.arrival.registeredDataIncomplete'));
  });

  it('CheckInDialog_StatusNotReadYet_NamesNoNotification', () => {
    vi.mocked(alloggiatiApi.getStatus).mockReturnValue(new Promise<AlloggiatiStatusDto>(() => undefined));
    renderDialog();

    expect(screen.getByTestId('register-arrival-late')).not.toHaveTextContent(/alloggiati|questura|cantone/i);
  });
});
