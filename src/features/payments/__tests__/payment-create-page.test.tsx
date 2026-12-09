import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import { PaymentCreatePage } from '../payment-create-page';

const queries = vi.hoisted(() => ({ useBookings: vi.fn(), useCreatePayment: vi.fn() }));
const support = vi.hoisted(() => ({ email: null as string | null }));

vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: ReactNode }) => createElement('div', null, children),
}));
vi.mock('@/queries/use-bookings', () => ({ useBookings: queries.useBookings }));
vi.mock('@/queries/use-payments', () => ({ useCreatePayment: queries.useCreatePayment }));
vi.mock('@/config/support.config', () => ({ supportConfig: support }));

const GIULIA = { id: 'b1000000-1111-2222-3333-444444444444', guest: { firstName: 'Giulia', lastName: 'Bianchi' }, source: 'Direct' };
const AIRBNB = { id: 'b2000000-1111-2222-3333-444444444444', guest: { firstName: 'Marco', lastName: 'Rossi' }, source: 'Airbnb' };

const mutateAsync = vi.fn();

function bookingPage(items: unknown[] = []) {
  return { items, totalCount: items.length, page: 1, pageSize: 100 };
}

function mockBookings(state: Record<string, unknown>) {
  queries.useBookings.mockReturnValue({ data: undefined, isLoading: false, isError: false, error: null, refetch: vi.fn(), ...state });
}

function PaymentsListStub() {
  const { search } = useLocation();
  return (
    <>
      <p>Elenco dei pagamenti</p>
      <output data-testid="list-address">{search}</output>
    </>
  );
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/app/short-rent/payments/create']}>
      <Routes>
        <Route path="/app/short-rent/payments/create" element={<PaymentCreatePage />} />
        <Route path="/app/short-rent/payments" element={<PaymentsListStub />} />
        <Route path="/app/short-rent/bookings/create" element={<p>Nuova prenotazione (pagina)</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function fillValidForm() {
  fireEvent.change(screen.getByLabelText('Prenotazione *'), { target: { value: GIULIA.id } });
  fireEvent.change(screen.getByLabelText('Importo *'), { target: { value: '120.5' } });
  fireEvent.change(screen.getByLabelText('Metodo di pagamento *'), { target: { value: 'BankTransfer' } });
}

beforeEach(async () => {
  vi.clearAllMocks();
  support.email = null;
  await i18n.changeLanguage('it');
  mutateAsync.mockResolvedValue({ id: 'p1' });
  queries.useCreatePayment.mockReturnValue({ mutateAsync, isPending: false });
  mockBookings({ data: bookingPage([GIULIA, AIRBNB]) });
});

afterEach(cleanup);

describe('PaymentCreatePage (pilot of the UI primitives): the form', () => {
  it('PaymentCreatePage_Bookings_ShowsEveryFieldWithItsLabelAndTheOldIds', () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Registra un incasso' })).toBeInTheDocument();
    const booking = screen.getByLabelText('Prenotazione *');
    expect(booking.tagName).toBe('SELECT');
    expect(booking).toHaveAttribute('id', 'bookingId');
    expect(screen.getByLabelText('Importo *')).toHaveAttribute('id', 'amount');
    expect(screen.getByLabelText('Importo *')).toHaveAttribute('type', 'number');
    expect(screen.getByLabelText("Data dell'incasso *")).toHaveAttribute('type', 'date');
    expect(screen.getByLabelText("Data dell'incasso *")).toHaveAttribute('id', 'receivedOn');
    expect(screen.getByLabelText('Metodo di pagamento *').tagName).toBe('SELECT');
    expect(screen.getByLabelText('Metodo di pagamento *')).toHaveAttribute('id', 'method');
    expect(screen.getByLabelText('Nota')).toHaveAttribute('id', 'description');
    expect(screen.getByText('(facoltativo)')).toBeInTheDocument();
  });

  it('PaymentCreatePage_BookingSelect_ListsTheBookingsTheHostCollectsItself', () => {
    renderPage();

    const options = within(screen.getByLabelText('Prenotazione *')).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['Seleziona una prenotazione', 'Giulia Bianchi - b1000000']);
    expect(within(screen.getByLabelText('Metodo di pagamento *')).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Seleziona un metodo',
      'Contanti',
      'Bonifico bancario',
    ]);
  });

  it('PaymentCreatePage_SwissBooking_ShowsWhatIsLeftToCollectInFrancs', () => {
    mockBookings({ data: bookingPage([{ ...GIULIA, currency: 'CHF', totalPrice: 500, paidAmount: 200 }]) });
    renderPage();

    fireEvent.change(screen.getByLabelText('Prenotazione *'), { target: { value: GIULIA.id } });

    expect(screen.getByTestId('record-payment-balance')).toHaveTextContent('300,00 CHF');
    expect(screen.getByTestId('record-payment-balance')).not.toHaveTextContent('€');
  });

  it('PaymentCreatePage_ItalianBooking_ShowsWhatIsLeftToCollectInEuro', () => {
    mockBookings({ data: bookingPage([{ ...GIULIA, currency: 'EUR', totalPrice: 500, paidAmount: 200 }]) });
    renderPage();

    fireEvent.change(screen.getByLabelText('Prenotazione *'), { target: { value: GIULIA.id } });

    expect(screen.getByTestId('record-payment-balance')).toHaveTextContent('300,00 €');
  });

  it('PaymentCreatePage_EmptySubmit_ShowsTheErrorsOnTheFieldsAndSendsNothing', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Registra incasso' }));

    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(2));
    const booking = screen.getByLabelText('Prenotazione *');
    expect(booking).toHaveAttribute('aria-invalid', 'true');
    expect(booking).toHaveAccessibleDescription("La prenotazione e' obbligatoria");
    expect(screen.getByLabelText('Importo *')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Importo *')).toHaveAccessibleDescription(/L'importo deve essere maggiore di 0|Campo obbligatorio/);
    expect(screen.getByLabelText('Metodo di pagamento *')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText("Data dell'incasso *")).not.toHaveAttribute('aria-invalid');
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('PaymentCreatePage_ValidSubmit_RecordsThePaymentWithItsKeyAndGoesBackToTheList', async () => {
    renderPage();
    fillValidForm();
    fireEvent.change(screen.getByLabelText('Nota'), { target: { value: 'Caparra' } });

    fireEvent.click(screen.getByRole('button', { name: 'Registra incasso' }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        bookingId: GIULIA.id,
        amount: 120.5,
        method: 'BankTransfer',
        description: 'Caparra',
        receivedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        idempotencyKey: expect.any(String),
      }),
    );
    expect(await screen.findByText('Elenco dei pagamenti')).toBeInTheDocument();
    expect(screen.getByTestId('list-address')).toHaveTextContent('?chip=collected');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('PaymentCreatePage_Cancel_GoesBackToTheListWithoutSending', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));

    expect(screen.getByText('Elenco dei pagamenti')).toBeInTheDocument();
    expect(screen.getByTestId('list-address').textContent).toBe('');
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('PaymentCreatePage_Saving_TheButtonIsBusyAndDoesNotSendTwice', async () => {
    queries.useCreatePayment.mockReturnValue({ mutateAsync, isPending: true });
    renderPage();
    fillValidForm();

    const button = screen.getByRole('button', { name: 'Registrazione...' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('svg')).toHaveClass('animate-spin');
    fireEvent.click(button);

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mutateAsync).not.toHaveBeenCalled();
  });

});

describe('PaymentCreatePage: the states of the list of bookings', () => {
  it('PaymentCreatePage_Loading_ShowsASkeletonAnnouncedAsLoadingBookingsAndNoForm', () => {
    mockBookings({ data: undefined, isLoading: true });
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Caricamento prenotazioni...');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registra incasso' })).not.toBeInTheDocument();
  });

  it('PaymentCreatePage_LoadFailed_ShowsTheErrorWithRetryAndSupportNotAnEmptyForm', () => {
    const refetch = vi.fn();
    support.email = 'aiuto@casazen.test';
    mockBookings({ data: undefined, isError: true, error: new Error('boom'), refetch });
    renderPage();

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Impossibile caricare le prenotazioni. Riprova.');
    expect(within(alert).getByRole('link', { name: 'aiuto@casazen.test' })).toHaveAttribute('href', 'mailto:aiuto@casazen.test');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Riprova' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('PaymentCreatePage_LoadFailedWithoutSupportEmail_InventsNoContact', () => {
    mockBookings({ data: undefined, isError: true, error: new Error('boom') });
    renderPage();

    expect(within(screen.getByRole('alert')).queryByRole('link')).not.toBeInTheDocument();
  });

  it('PaymentCreatePage_NoBookings_ExplainsAndPointsToCreateOne', () => {
    mockBookings({ data: bookingPage() });
    renderPage();

    expect(screen.getByRole('heading', { level: 3, name: 'Non ci sono prenotazioni su cui registrare un incasso' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Nuova prenotazione' });
    expect(link).toHaveAttribute('href', '/app/short-rent/bookings/create');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    fireEvent.click(link);
    expect(screen.getByText('Nuova prenotazione (pagina)')).toBeInTheDocument();
  });

  it('PaymentCreatePage_English_UsesTheEnglishTexts', async () => {
    await i18n.changeLanguage('en');
    mockBookings({ data: bookingPage() });
    renderPage();

    expect(screen.getByRole('heading', { level: 3, name: 'There are no bookings to record a payment on' })).toBeInTheDocument();
  });
});
