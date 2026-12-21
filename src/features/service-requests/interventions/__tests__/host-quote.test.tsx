import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import axios from '@/lib/axios';
import type { ServiceRequest } from '@/types/service-request';
import { HostQuote } from '../../host-quote';

vi.mock('@/lib/axios', () => ({ default: { post: vi.fn() } }));

const quote = { sentAt: '2026-12-12T10:00:00Z', totalCents: 20000, lines: [{ label: 'Escursione', amountCents: 20000 }] };
const request = { id: 'trip', status: 'Richiesto', price: { amountCents: 8000 }, quote } as ServiceRequest;

async function show(longRent: boolean, canManage: boolean, current = request, onPay?: () => void) {
  await i18n.changeLanguage('it');
  const client = new QueryClient();
  render(<I18nextProvider i18n={i18n}><QueryClientProvider client={client}>
    <HostQuote request={current} onPay={onPay} quote={quote} canManage={canManage} longRent={longRent} />
  </QueryClientProvider></I18nextProvider>);
  return client;
}

describe('Host quote', () => {
  it.each([true, false])('answers only the displayed quote version for longRent=%s', async longRent => {
    const client = await show(longRent, true);
    expect(screen.getByText(/Preventivo di 220\s*€/)).toBeInTheDocument();
    expect(screen.getByText(/Fornitore 200\s*€.*10% 20\s*€/)).toBeInTheDocument();
    const updated = { ...request, quote: null };
    vi.mocked(axios.post).mockResolvedValueOnce({ data: updated });
    fireEvent.click(screen.getByRole('button', { name: longRent ? 'Rifiuta preventivo' : 'Accetta preventivo' }));
    const path = longRent ? '/long-rent/service-requests/trip/quote/reject' : '/service-requests/trip/quote/accept';
    await waitFor(() => expect(axios.post).toHaveBeenCalledWith(path, { quoteSentAt: quote.sentAt }));
    await waitFor(() => expect(client.getQueryData(['service-requests', longRent ? 'long-rent' : 'host', 'detail', 'trip'])).toEqual(updated));
  });

  it('only shows the quote without property.write', async () => {
    await show(false, false);
    expect(screen.getByText(/Preventivo di 220\s*€/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

it.each([true, false])('requires authorization for a CasaZen quote for longRent=%s', async longRent => {
  const pay = vi.fn();
  await show(longRent, true, { ...request, requiresPrepayment: true }, pay);
  expect(screen.queryByRole('button', { name: 'Accetta preventivo' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Autorizza 220\s*€/ }));
  expect(pay).toHaveBeenCalledOnce();
});

it('allows a previously authorized quote to be accepted', async () => {
  await show(false, true, { ...request, requiresPrepayment: true, paymentStatus: 'Authorized' });
  expect(screen.getByRole('button', { name: 'Accetta preventivo' })).toBeEnabled();
});
