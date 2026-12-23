import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import type { BookingStatus } from '@/types';
import { StayOrdersCard } from '../stay-orders-card';

const stay = (status: BookingStatus = 'Confirmed') => ({ id: 'b1', status, checkInDate: '2027-10-01T00:00:00Z', checkOutDate: '2027-10-05T00:00:00Z' });

describe('host extra agreed time', () => {
  it.each([
    ['Requested', 'EarlyCheckIn', 'CapturePending'],
    ['Paid', 'LateCheckOut', 'Paid'],
  ])('saves time for a %s %s order', async (status, agreedCalendar, submitted) => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    const order = { id: 'o1', name: 'Extra', amount: 25, currency: 'EUR', quantity: 1, status, agreedCalendar };
    client.setQueryData(['booking-extras', 'b1'], [order]);
    const put = vi.spyOn(ApiClient, 'put').mockResolvedValue({});
    vi.spyOn(ApiClient, 'get').mockResolvedValue([order]);
    render(<I18nextProvider i18n={i18n}><QueryClientProvider client={client}>
      <StayOrdersCard booking={stay()} />
    </QueryClientProvider></I18nextProvider>);
    const submit = screen.getByRole('button', { name: i18n.t(status === 'Requested' ? 'portalSetupDialog.approve' : 'common.save') });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText(i18n.t('portalSetupDialog.agreedTime')), { target: { value: '12:30' } });
    fireEvent.click(submit);
    await waitFor(() => expect(put).toHaveBeenCalledWith('/bookings/b1/guest-host-extras/o1', { status: submitted, agreedTime: '12:30' }));
    vi.restoreAllMocks();
  });

  it('reloads stale orders after an approval refusal and asks for a time without repeating the charge', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    const order = { id: 'o1', name: 'Extra', amount: 25, currency: 'EUR', quantity: 1, status: 'Requested' };
    client.setQueryData(['booking-extras', 'b1'], [order]);
    const put = vi.spyOn(ApiClient, 'put').mockRejectedValue({ isAxiosError: true, response: {
      status: 409, data: { code: 'guest_host_extra_time_required' },
    } });
    vi.spyOn(ApiClient, 'get').mockResolvedValue([{ ...order, agreedCalendar: 'EarlyCheckIn' }]);
    render(<I18nextProvider i18n={i18n}><QueryClientProvider client={client}>
      <StayOrdersCard booking={stay()} />
    </QueryClientProvider></I18nextProvider>);
    const approve = screen.getByRole('button', { name: i18n.t('portalSetupDialog.approve') });
    fireEvent.click(approve);
    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('portalSetupDialog.timeRequired'));
    expect(await screen.findByLabelText(i18n.t('portalSetupDialog.agreedTime'))).toBeVisible();
    expect(screen.getByRole('button', { name: i18n.t('portalSetupDialog.approve') })).toBeDisabled();
    expect(put).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });

  it.each(['Paid', 'Fulfilled'])('keeps an existing %s agreement read-only', status => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(['booking-extras', 'b1'], [{ id: 'o1', name: 'Extra', amount: 25, currency: 'EUR', quantity: 1,
      status, agreedCalendar: 'EarlyCheckIn', agreedTime: '11:30' }]);
    render(<I18nextProvider i18n={i18n}><QueryClientProvider client={client}>
      <StayOrdersCard booking={stay()} />
    </QueryClientProvider></I18nextProvider>);
    expect(screen.getByText('11:30')).toBeVisible();
    expect(screen.queryByLabelText(i18n.t('portalSetupDialog.agreedTime'))).toBeNull();
  });

  it.each([
    ['Confirmed', 'EarlyCheckIn', true],
    ['CheckedIn', 'EarlyCheckIn', false],
    ['CheckedIn', 'LateCheckOut', true],
    ['CheckedOut', 'LateCheckOut', false],
    ['Confirmed', undefined, false],
  ] as const)('fulfils a paid %s %s without setting a time', async (bookingStatus, agreedCalendar, canSchedule) => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    const order = { id: 'o1', name: 'Extra', amount: 25, currency: 'EUR', quantity: 1, status: 'Paid', agreedCalendar };
    client.setQueryData(['booking-extras', 'b1'], [order]);
    const put = vi.spyOn(ApiClient, 'put').mockResolvedValue({});
    vi.spyOn(ApiClient, 'get').mockResolvedValue([order]);
    render(<I18nextProvider i18n={i18n}><QueryClientProvider client={client}>
      <StayOrdersCard booking={stay(bookingStatus)} />
    </QueryClientProvider></I18nextProvider>);
    const input = screen.queryByLabelText(i18n.t('portalSetupDialog.agreedTime'));
    expect(Boolean(input)).toBe(canSchedule);
    if (input) fireEvent.change(input, { target: { value: '12:30' } });
    fireEvent.click(screen.getByRole('button', { name: i18n.t('portalSetupDialog.fulfill') }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/bookings/b1/guest-host-extras/o1', { status: 'Fulfilled' }));
    expect(put).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });
});
