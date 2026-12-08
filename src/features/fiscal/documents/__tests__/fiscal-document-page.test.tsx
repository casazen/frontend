import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import * as api from '@/api/fiscal-documents.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import i18n from '@/i18n/config';
import type { PageCrumb } from '@/lib/page-crumbs';
import { useBooking } from '@/queries/use-bookings';
import { FiscalDocumentPage } from '../fiscal-document-page';
import { bookingDocument, swissDetail } from './document-fixtures';

const env = vi.hoisted(() => ({ permissions: new Set<string>(), flags: {} as Record<string, boolean> }));

vi.mock('@/api/fiscal-documents.api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/fiscal-documents.api')>();
  return { ...actual, getDocument: vi.fn(), listBookingDocuments: vi.fn() };
});
vi.mock('@/queries/use-bookings', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/queries/use-bookings')>()), useBooking: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: ReactNode }) => createElement('div', null, children),
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, crumbs, status }: { title: string; crumbs?: PageCrumb[] | 'auto'; status?: ReactNode }) =>
    createElement(
      'header',
      null,
      Array.isArray(crumbs)
        ? createElement(
            'nav',
            { 'aria-label': 'crumbs' },
            crumbs.map((crumb) => (crumb.to ? createElement('a', { key: crumb.label, href: crumb.to }, crumb.label) : createElement('span', { key: crumb.label }, crumb.label))),
          )
        : null,
      createElement('h1', null, title),
      status,
    ),
}));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (_context: string, permission: string) => env.permissions.has(permission) }),
}));
vi.mock('@/hooks/use-feature-flags', () => ({
  useFeatureFlags: () => ({ flags: { ...DEFAULT_FEATURE_FLAGS, ...env.flags }, isLoading: false }),
}));

const DOCUMENTS = '/app/short-rent/fiscal/documents';
const ID = 'd0000000-0000-4000-8000-000000000001';
const CREDIT_ID = 'd0000000-0000-4000-8000-000000000009';
const BOOKING_ID = 'b0000000-0000-4000-8000-000000000001';
const FROM_BOOKING = { fromBooking: { id: BOOKING_ID, name: 'Davide Prova' } };
const BOOKING_TAB = `/app/short-rent/bookings/${BOOKING_ID}?tab=payment`;

const plain = (text: string | null | undefined) => (text ?? '').replace(/\s/g, ' ');

function failure(status: number): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, { status, data: {}, statusText: '', headers: {}, config });
}

function renderPage(path: string, state?: unknown) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[{ pathname: path, state }]}>
        <Routes>
          <Route path={`${DOCUMENTS}/:documentId`} element={<FiscalDocumentPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const crumbLink = (label: string) => within(screen.getByRole('navigation', { name: 'crumbs' })).getByText(label).closest('a');

beforeEach(async () => {
  vi.resetAllMocks();
  env.permissions = new Set(['payment.read', 'property.read', 'booking.read', 'payment.write']);
  env.flags = { fiscalDocumentIssuance: true };
  await i18n.changeLanguage('it');
  vi.mocked(api.getDocument).mockImplementation(async (id) =>
    id === CREDIT_ID ? swissDetail({ id: CREDIT_ID, kind: 'CreditNote', number: 'NC/1', total: 100, creditedDocumentId: ID }) : swissDetail({ id: ID }),
  );
  vi.mocked(api.listBookingDocuments).mockResolvedValue([
    bookingDocument({ id: ID }),
    bookingDocument({ id: CREDIT_ID, kind: 'CreditNote', number: 'NC/1', total: 100, creditedDocumentId: ID }),
  ]);
  vi.mocked(useBooking).mockReturnValue({
    data: { guest: { firstName: 'Davide', lastName: 'Prova' }, checkInDate: '2026-11-10', checkOutDate: '2026-11-12', propertyName: 'Casa sul lago' },
  } as never);
});

describe('the page of one fiscal document (E12/F02, opened from its booking, from the list or from another document)', () => {
  it('FiscalDocumentPage_OpenedFromItsBooking_ShowsTheDocumentItsBookingAndTheOtherDocumentsOfTheBooking', async () => {
    renderPage(`${DOCUMENTS}/${ID}`, FROM_BOOKING);

    const summary = await screen.findByTestId('fiscal-document-summary');
    expect(plain(within(summary).getByTestId('fiscal-document-detail-total').textContent)).toBe('736,00 CHF');
    expect(within(summary).getByTestId('fiscal-document-detail-recipient')).toHaveTextContent('Mario Rossi');
    expect(within(screen.getByTestId('fiscal-document-content')).getAllByTestId('fiscal-document-line-amount')).toHaveLength(4);

    expect(crumbLink('Davide Prova')).toHaveAttribute('href', BOOKING_TAB);
    const booking = screen.getByTestId('fiscal-document-booking');
    expect(within(booking).getByTestId('fiscal-document-booking-guest')).toHaveTextContent('Davide Prova');
    expect(within(booking).getByTestId('fiscal-document-detail-booking')).toHaveAttribute('href', BOOKING_TAB);

    const related = await screen.findByTestId('fiscal-document-related-list');
    const items = within(related).getAllByTestId('fiscal-document-related-item');
    expect(items).toHaveLength(1);
    expect(within(items[0]).getByTestId('fiscal-document-related-open')).toHaveAttribute('href', `${DOCUMENTS}/${CREDIT_ID}`);
    expect(within(items[0]).getByTestId('fiscal-document-related-note')).toHaveTextContent('Storna questo documento');
    expect(vi.mocked(api.listBookingDocuments).mock.calls[0]?.[0]).toBe(BOOKING_ID);
  });

  it('FiscalDocumentPage_ARelatedDocument_OpensItsOwnPageAndKeepsTheWayBackToTheBooking', async () => {
    renderPage(`${DOCUMENTS}/${ID}`, FROM_BOOKING);

    fireEvent.click(await screen.findByTestId('fiscal-document-related-open'));

    await waitFor(() => expect(plain(screen.getByTestId('fiscal-document-detail-total').textContent)).toBe('100,00 CHF'));
    expect(vi.mocked(api.getDocument).mock.calls.map(([id]) => id)).toContain(CREDIT_ID);
    expect(crumbLink('Davide Prova')).toHaveAttribute('href', BOOKING_TAB);
    const related = await screen.findByTestId('fiscal-document-related-list');
    const [item] = within(related).getAllByTestId('fiscal-document-related-item');
    expect(within(item).getByTestId('fiscal-document-related-open')).toHaveAttribute('href', `${DOCUMENTS}/${ID}`);
    expect(within(item).getByTestId('fiscal-document-related-note')).toHaveTextContent('Stornato da questo documento');
  });

  it('FiscalDocumentPage_OpenedFromTheList_KeepsTheCrumbsOfTheMenuAndStillLinksItsBooking', async () => {
    renderPage(`${DOCUMENTS}/${ID}`);

    await screen.findByTestId('fiscal-document-summary');
    expect(screen.queryByRole('navigation', { name: 'crumbs' })).toBeNull();
    expect(screen.getByTestId('fiscal-document-detail-booking')).toHaveAttribute('href', BOOKING_TAB);
  });

  it('FiscalDocumentPage_WithoutTheRightToReadBookings_LeavesTheBookingOutButNotTheOtherDocuments', async () => {
    env.permissions.delete('booking.read');
    renderPage(`${DOCUMENTS}/${ID}`, FROM_BOOKING);

    expect(await screen.findByTestId('fiscal-document-related-list')).toBeInTheDocument();
    expect(screen.queryByTestId('fiscal-document-booking')).toBeNull();
  });

  it('FiscalDocumentPage_AnAddressThatIsNotADocument_SaysSoAndAsksNothing', async () => {
    renderPage(`${DOCUMENTS}/not-a-document`);

    expect(await screen.findByTestId('fiscal-document-detail-gone')).toBeInTheDocument();
    expect(api.getDocument).not.toHaveBeenCalled();
    expect(api.listBookingDocuments).not.toHaveBeenCalled();
  });

  it('FiscalDocumentPage_ADocumentThatIsNotThere_SaysSoWithTheWayToTheList', async () => {
    vi.mocked(api.getDocument).mockRejectedValue(failure(404));
    renderPage(`${DOCUMENTS}/${ID}`);

    const gone = await screen.findByTestId('fiscal-document-detail-gone');
    expect(within(gone).getByRole('link')).toHaveAttribute('href', DOCUMENTS);
  });

  it('FiscalDocumentPage_WithoutTheRightToReadPayments_SaysSoAndAsksNothing', async () => {
    env.permissions = new Set(['property.read', 'booking.read']);
    renderPage(`${DOCUMENTS}/${ID}`);

    expect(await screen.findByTestId('fiscal-document-page-forbidden')).toBeInTheDocument();
    expect(api.getDocument).not.toHaveBeenCalled();
    expect(api.listBookingDocuments).not.toHaveBeenCalled();
  });
});
