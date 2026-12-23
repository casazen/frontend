import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';
import i18n from '@/i18n/config';
import { bookingWorkspaceApi } from '@/api/booking-workspace.api';
import type { BookingGuestSlot, BookingGuestSlots } from '@/types/booking-workspace.types';
import { BookingGuestSlotsSection } from '../booking-guest-slots';

vi.mock('@/api/booking-workspace.api', () => ({ bookingWorkspaceApi: { guestSlots: vi.fn() } }));

const EMPTY: BookingGuestSlot = {
  position: 2, status: 'Empty', age: 'Unknown', type: null, firstName: null, lastName: null, dateOfBirth: null, citizenship: null,
  documentType: null, documentNumberMasked: null, documentExpiresOn: null, dataSource: null, missingFields: [],
};
const GRETA: BookingGuestSlot = {
  ...EMPTY, position: 1, status: 'Complete', age: 'Adult', type: 'HeadOfGroup', firstName: 'Greta', lastName: 'Test', dateOfBirth: '1988-03-04',
  citizenship: 'Svezia', documentType: 'Passport', documentNumberMasked: '****4821', dataSource: 'GuestPortal',
};

function renderSection(canEdit = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><BookingGuestSlotsSection bookingId="b-1" canEdit={canEdit} /></QueryClientProvider>);
}

function answer(slots: BookingGuestSlot[]): BookingGuestSlots {
  return { expected: slots.length, saved: slots.filter((s) => s.status !== 'Empty').length, complete: slots.filter((s) => s.status === 'Complete').length, slots };
}

describe('BookingGuestSlotsSection', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows one row per expected guest, filled or not, with the masked document', async () => {
    const missing: BookingGuestSlot = { ...EMPTY, position: 3, status: 'ToComplete', age: 'Minor', type: 'GroupMember', firstName: 'Ola', lastName: 'Test', missingFields: ['dateOfBirth', 'citizenship'] };
    vi.mocked(bookingWorkspaceApi.guestSlots).mockResolvedValue(answer([GRETA, EMPTY, missing]));
    renderSection();
    expect(await screen.findByTestId('booking-guest-slots-summary')).toHaveTextContent('1 di 3 completi');
    expect(screen.getByTestId('booking-guest-slot-1')).toHaveTextContent('Greta Test');
    expect(screen.getByTestId('booking-guest-slot-1')).toHaveTextContent('Capogruppo · dal check-in online');
    expect(screen.getByTestId('booking-guest-slot-1')).toHaveTextContent('Passaporto •••• 4821');
    expect(screen.getByTestId('booking-guest-slot-1-status')).toHaveTextContent('Completo');
    expect(screen.getByTestId('booking-guest-slot-2')).toHaveTextContent('Ospite 2');
    expect(screen.getByTestId('booking-guest-slot-2')).toHaveTextContent('Posto previsto');
    expect(screen.getByTestId('booking-guest-slot-2')).toHaveTextContent('Mancante');
    expect(screen.getByTestId('booking-guest-slot-3')).toHaveTextContent('Non richiesto');
    expect(screen.getByTestId('booking-guest-slot-3-missing')).toHaveTextContent('Mancano: Data di nascita, Cittadinanza');
    expect(screen.getByTestId('booking-guest-slot-2-edit')).toHaveTextContent('Completa');
    expect(screen.getByTestId('booking-guest-slot-1-edit')).toHaveTextContent('Apri');
    expect(screen.queryByTestId('booking-guest-slots-complete')).not.toBeInTheDocument();
  });

  it('says when every guest is complete and offers no edit without the permission', async () => {
    vi.mocked(bookingWorkspaceApi.guestSlots).mockResolvedValue(answer([GRETA]));
    renderSection(false);
    expect(await screen.findByTestId('booking-guest-slots-complete')).toBeInTheDocument();
    expect(screen.queryByTestId('booking-guest-slot-1-edit')).not.toBeInTheDocument();
    expect(screen.queryByTestId('booking-guest-slots-add')).not.toBeInTheDocument();
  });

  it('stays hidden when the server has no slots for the booking', async () => {
    const notFound = new AxiosError('nf', 'ERR_BAD_REQUEST', undefined, undefined,
      { status: 404, data: {}, statusText: 'Not Found', headers: {}, config: { headers: new AxiosHeaders() } });
    vi.mocked(bookingWorkspaceApi.guestSlots).mockRejectedValue(notFound);
    const { container } = renderSection();
    await vi.waitFor(() => expect(bookingWorkspaceApi.guestSlots).toHaveBeenCalled());
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
