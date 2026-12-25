import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError } from 'axios';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingsApi } from '@/api/bookings.api';
import type { DownloadedFile } from '@/api/file.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { saveBlobAs } from '@/lib/file-download';
import type { BookingListItem } from '@/types';
import { BookingsPage } from '../bookings-page';

vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: (_area: string, permission: string) => permission === 'booking.read', activeContext: 'short-rent' }) }));
vi.mock('@/hooks/use-list-views-scope', () => ({ useListViewsScope: () => null }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: { search: vi.fn(), counts: vi.fn(), export: vi.fn() } }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
vi.mock('@/lib/file-download', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/file-download')>()), saveBlobAs: vi.fn() }));

const booking = {
  id: 'booking-1', bookingCode: 'ABCDE-12345', propertyId: 'property-1', propertyName: 'Casa Mare (TEST)', userId: 'host', checkInDate: '2027-10-01', checkOutDate: '2027-10-05',
  numberOfGuests: 2, totalPrice: 462, currency: 'EUR', status: 'Confirmed', source: 'Direct', channel: 'Direct', paymentState: 'None',
  guest: { firstName: 'Mario', lastName: '(TEST)', email: 'mario@example.com', phone: '', country: 'IT' }, createdAt: '2027-09-24T08:00:00Z', updatedAt: '2027-09-24T08:00:00Z',
} as BookingListItem;

const FOUND = 1284;
const file = new Blob(['Ospite\r\n'], { type: 'text/csv' });

function show(agentEngine = true, address = '/app/short-rent/bookings?chip=upcoming&q=mario&f_channel=Direct') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, agentEngine }, isLoading: false }}>
        <MemoryRouter initialEntries={[address]}><BookingsPage /></MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

async function exportButton(name: string) {
  await screen.findByRole('rowheader', { name: /Mario/ });
  fireEvent.click(screen.getByTestId('list-filters-button'));
  return within(await screen.findByTestId('list-filters-panel')).findByRole('button', { name });
}

const refusal = (status: number, code?: string) =>
  new AxiosError('refused', 'ERR_BAD_REQUEST', undefined, undefined, { status, statusText: '', data: { code }, headers: {}, config: {} as never });

describe('the file of the bookings', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await i18n.changeLanguage('it');
    vi.mocked(bookingsApi.search).mockResolvedValue({ items: [booking], totalCount: FOUND, page: 1, pageSize: 25 });
    vi.mocked(bookingsApi.counts).mockResolvedValue({ all: FOUND, toConfirm: 0, upcoming: FOUND, inProgress: 0, completed: 0, cancelled: 0 });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('holds every booking the page finds, with its filters and the columns that are on', async () => {
    vi.mocked(bookingsApi.export).mockResolvedValue({ blob: file, contentDisposition: 'attachment; filename=prenotazioni-prova.csv' });
    show();

    fireEvent.click(await exportButton('Esporta 1284 righe (CSV)'));

    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledExactlyOnceWith(file, 'prenotazioni-prova.csv'));
    expect(bookingsApi.export).toHaveBeenCalledExactlyOnceWith(
      { q: 'mario', channel: 'Direct', view: 'upcoming', sort: expect.any(String), columns: 'guest,dates,channel,status,total' }, 'it',
    );
    expect(toast.success).toHaveBeenCalledWith('File pronto: lo trovi tra i download.');
    expect(screen.queryByTestId('bookings-export-notice')).not.toBeInTheDocument();
  });

  it('says that it is on its way, and is asked only once meanwhile', async () => {
    let ready: (answer: DownloadedFile) => void = () => undefined;
    vi.mocked(bookingsApi.export).mockReturnValue(new Promise((resolve) => { ready = resolve; }));
    show();

    fireEvent.click(await exportButton('Esporta 1284 righe (CSV)'));
    expect(await screen.findByText('Preparo il file con tutte le prenotazioni trovate…')).toBeInTheDocument();
    fireEvent.click(await exportButton('Esporta 1284 righe (CSV)'));
    expect(bookingsApi.export).toHaveBeenCalledOnce();

    ready({ blob: file, contentDisposition: null });
    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledExactlyOnceWith(file, expect.stringMatching(/^prenotazioni-\d{4}-\d{2}-\d{2}\.csv$/)));
  });

  it('says in plain words that they are too many, until the filters change', async () => {
    vi.mocked(bookingsApi.export).mockRejectedValue(refusal(422, 'csv_too_many_rows'));
    show();

    fireEvent.click(await exportButton('Esporta 1284 righe (CSV)'));

    const notice = await screen.findByTestId('bookings-export-notice');
    expect(notice).toHaveTextContent('Le prenotazioni sono troppe per un solo file.');
    expect(notice).toHaveTextContent('Un file ne contiene meno di 10.000. In «Filtri» scegli un periodo più corto o un solo immobile, poi riprova.');
    expect(within(notice).queryByRole('button')).not.toBeInTheDocument();
    expect(saveBlobAs).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /^Tutte/ }));
    await waitFor(() => expect(screen.queryByTestId('bookings-export-notice')).not.toBeInTheDocument());
  });

  it('can be asked again after a failure', async () => {
    vi.mocked(bookingsApi.export).mockRejectedValueOnce(refusal(500)).mockResolvedValueOnce({ blob: file, contentDisposition: null });
    show();

    fireEvent.click(await exportButton('Esporta 1284 righe (CSV)'));
    expect(await screen.findByText('Non siamo riusciti a preparare il file.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));

    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledOnce());
    expect(screen.queryByTestId('bookings-export-notice')).not.toBeInTheDocument();
  });

  it('stays the file of the page where the agents are off', async () => {
    show(false);

    fireEvent.click(await exportButton('Esporta questa pagina (1 riga, CSV)'));

    expect(saveBlobAs).toHaveBeenCalledOnce();
    expect(bookingsApi.export).not.toHaveBeenCalled();
  });
});
