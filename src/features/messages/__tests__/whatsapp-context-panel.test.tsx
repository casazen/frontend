import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { messageHubApi } from '@/api/message-hub.api';
import type { WhatsAppContextItem } from '@/types';
import { WhatsAppContextPanel } from '../components/whatsapp-context-panel';

vi.mock('@/api/message-hub.api', () => ({ messageHubApi: { whatsAppContext: vi.fn(), setWhatsAppLink: vi.fn(), saveWhatsAppLead: vi.fn() } }));
afterEach(cleanup);

it('a PM can inspect a candidate before linking and correct the link to the booking inbox', async () => {
  await i18n.changeLanguage('it');
  const booking: WhatsAppContextItem = { kind: 'Booking', id: 'booking1', name: 'Daria Neri', bookingCode: 'AB123-CD456' };
  let linked = false;
  vi.mocked(messageHubApi.whatsAppContext).mockImplementation(async (_key, search) => ({
    linked: linked ? [booking] : [], candidates: !linked && search === 'Daria' ? [booking] : [], canSaveLead: false,
  }));
  vi.mocked(messageHubApi.setWhatsAppLink).mockImplementation(async (_key, _kind, _id, value) => { linked = value; });
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={cache}><MemoryRouter><WhatsAppContextPanel threadKey="wa:one" canWrite canSaveLead canReadProperties canRequestService /></MemoryRouter></QueryClientProvider>);
  await screen.findByText('Nessun collegamento confermato.');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Daria' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cerca' }));
  expect(await screen.findByRole('link', { name: 'Daria Neri' })).toHaveAttribute('href', '/app/short-rent/bookings/booking1');
  expect(screen.queryByRole('link', { name: 'Messaggi del soggiorno' })).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: 'Collega · Daria Neri' }));
  expect(await screen.findByRole('link', { name: 'Daria Neri' })).toHaveAttribute('href', '/app/short-rent/bookings/booking1');
  expect(await screen.findByRole('link', { name: 'Messaggi del soggiorno' })).toHaveAttribute('href', '/app/short-rent/messages?view=all&booking=booking1');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Scollega · Daria Neri' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Scollega · Daria Neri' }));
  await screen.findByText('Nessun collegamento confermato.');
  expect(messageHubApi.setWhatsAppLink).toHaveBeenLastCalledWith('wa:one', 'Booking', 'booking1', false);
});

it('opens the supplier job and starts a service request for the confirmed booking and supplier', async () => {
  await i18n.changeLanguage('it');
  vi.mocked(messageHubApi.whatsAppContext).mockResolvedValue({
    linked: [
      { kind: 'Supplier', id: 'cleaner', name: 'Aurora', lastJobId: 'recent' },
      { kind: 'Booking', id: 'stay', propertyId: 'home', name: 'Sofia' },
    ], candidates: [], canSaveLead: false,
  });
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={cache}><MemoryRouter><WhatsAppContextPanel threadKey="wa:one" canWrite canSaveLead canReadProperties canRequestService /></MemoryRouter></QueryClientProvider>);
  expect(await screen.findByRole('link', { name: 'Ultimo intervento' })).toHaveAttribute('href', '/app/short-rent/interventions/recent');
  expect(screen.getByRole('link', { name: 'Richiedi un intervento' })).toHaveAttribute('href',
    '/app/short-rent/interventions/request?propertyId=home&bookingId=stay&supplierOrgId=cleaner');
});

it('keeps confirmed records visible during a search and expands additional suggestions on request', async () => {
  await i18n.changeLanguage('it');
  const linked: WhatsAppContextItem[] = [{ kind: 'Supplier', id: 'sup', name: 'Aurora' }];
  const candidates: WhatsAppContextItem[] = Array.from({ length: 4 }, (_, index) => ({
    kind: 'Booking', id: String(index), name: `Soggiorno ${index + 1}`,
  }));
  vi.mocked(messageHubApi.whatsAppContext).mockImplementation((_key, query) =>
    query ? new Promise(() => {}) : Promise.resolve({ linked, candidates, canSaveLead: false }));
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={cache}><MemoryRouter><WhatsAppContextPanel threadKey="wa:one" canWrite canSaveLead canReadProperties canRequestService /></MemoryRouter></QueryClientProvider>);

  await screen.findByRole('link', { name: 'Soggiorno 1' });
  expect(screen.queryByRole('link', { name: 'Soggiorno 4' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { expanded: false }));
  expect(screen.getByRole('link', { name: 'Soggiorno 4' })).toBeVisible();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Rossi' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cerca' }));
  expect(await screen.findByText(i18n.t('messages.whatsApp.context.searching'))).toBeVisible();
  expect(screen.getByRole('link', { name: 'Aurora' })).toBeVisible();
});
