import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { todayInRome } from '@/lib/stay-dates';
import type { GuestDue } from '../payments/guest-dues';
import { RecordCollectionDialog } from '../payments/record-collection-dialog';

const collect = vi.hoisted(() => vi.fn());
const recordTax = vi.hoisted(() => vi.fn());
vi.mock('@/queries/use-booking-workspace', () => ({ useCollectBookingCharge: () => ({ mutate: collect, isPending: false, error: null }) }));
vi.mock('@/queries/use-checkin-wizard', () => ({ useRecordTouristTaxPaidAtProperty: () => ({ mutate: recordTax, isPending: false, error: null }) }));

const DUES: GuestDue[] = [
  { kind: 'charge', id: 'c-1', name: 'Culla', amount: 20, addedByHost: true },
  { kind: 'tax', id: 'tax', amount: 12, online: false },
];

describe('RecordCollectionDialog', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    render(<QueryClientProvider client={new QueryClient()}><RecordCollectionDialog open bookingId="b-1" currency="EUR" dues={DUES} onOpenChange={() => {}} /></QueryClientProvider>);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('records an extra with how and when it was paid', () => {
    fireEvent.submit(screen.getByTestId('record-collection-form'));
    expect(collect).toHaveBeenCalledWith({ chargeId: 'c-1', method: 'CashOnArrival', receivedOn: todayInRome() }, expect.anything());
    expect(recordTax).not.toHaveBeenCalled();
  });

  it('records the tourist tax on its own register, not as an extra', () => {
    fireEvent.change(screen.getByTestId('record-collection-item'), { target: { value: 'tax' } });
    fireEvent.submit(screen.getByTestId('record-collection-form'));
    expect(recordTax).toHaveBeenCalledTimes(1);
    expect(collect).not.toHaveBeenCalled();
  });
});
