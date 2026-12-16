import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { HostExtrasEditor } from '../host-extras-editor';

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
      <HostExtrasEditor propertyId="p1" bookingId="b1" bookingStatus="Confirmed" />
    </QueryClientProvider></I18nextProvider>);
    const submit = screen.getByRole('button', { name: i18n.t(status === 'Requested' ? 'portalSetupDialog.approve' : 'common.save') });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText(i18n.t('portalSetupDialog.agreedTime')), { target: { value: '12:30' } });
    fireEvent.click(submit);
    await waitFor(() => expect(put).toHaveBeenCalledWith('/bookings/b1/guest-host-extras/o1', { status: submitted, agreedTime: '12:30' }));
    vi.restoreAllMocks();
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
      <HostExtrasEditor propertyId="p1" bookingId="b1" bookingStatus={bookingStatus} />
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
