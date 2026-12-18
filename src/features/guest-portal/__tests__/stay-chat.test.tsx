import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { GuestThread } from '@/types/guest-message.types';
import { StayChat } from '../stay-chat';
import { redesignText } from '../stay-redesign-copy';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn() } }));

const path = '/public/guest-portal/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const say = redesignText('it');
const labels = {
  arrival: 'Come arrivare', access: 'Istruzioni di accesso', wifi: 'Wi-Fi', parking: 'Parcheggio', checkInHours: 'Orari di check-in',
  house: 'La casa', departure: 'Partenza', checkOutHours: 'Orari di check-out', contacts: 'Numeri utili', localTips: 'Consigli sulla zona',
};
const now = new Date().toISOString();
const open: GuestThread = { state: 'Open', closesAt: now, messages: [
  { id: 'm1', sender: 'Guest', origin: 'Guest', text: 'Arriviamo alle 16:30', createdAt: now },
  { id: 'm2', sender: 'Host', origin: 'Person', text: 'Perfetto, a domani', createdAt: now },
  { id: 'm3', sender: 'Host', origin: 'Assistant', text: 'La password è nella guida', createdAt: now },
] };

function renderChat(thread: GuestThread = open) {
  vi.mocked(ApiClient.get).mockResolvedValue(thread);
  vi.mocked(ApiClient.post).mockResolvedValue({});
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <StayChat say={say} language="it" path={path} brand={{ name: 'Lago Stays', logoUrl: null, phone: '+39 0341 000' }}
          propertyName="Villa Glicine" backHref="/" guideHref="/?page=guide" guide={{ wifi: 'Rete: Casa', parking: 'Piazza' }} guideLabels={labels} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('StayChat', () => {
  afterEach(() => vi.clearAllMocks());

  it('Thread_ShowsEachMessageWithWhoWroteItUnderTheDay', async () => {
    renderChat();

    const log = await screen.findByRole('log');
    await within(log).findByText('Arriviamo alle 16:30');
    expect(within(log).getByText('Oggi')).toBeInTheDocument();
    expect(within(log).getByText('Perfetto, a domani').closest('li')).toHaveAttribute('data-from', 'host');
    expect(within(log).getByText('Assistente automatico')).toBeInTheDocument();
    expect(within(log).getByText('Arriviamo alle 16:30').closest('li')).toHaveAttribute('data-from', 'guest');
    expect(screen.getByRole('link', { name: 'Chiama Lago Stays' })).toHaveAttribute('href', 'tel:+390341000');
  });

  it('TalkToTheHost_SendsTheNextMessageToThePersonWithAnIdempotencyKey', async () => {
    renderChat();
    await screen.findByText('Arriviamo alle 16:30');

    fireEvent.click(screen.getByRole('button', { name: 'Voglio parlare con l’host' }));
    expect(screen.getByText('Il prossimo messaggio va direttamente all’host')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Scrivi un messaggio…'), { target: { value: '  Il citofono non va  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Invia il messaggio' }));

    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith(`${path}/chat`, { text: 'Il citofono non va', requestHost: true, language: 'it' },
      expect.objectContaining({ public: true, headers: { 'Idempotency-Key': expect.any(String) } })));
    await waitFor(() => expect(screen.getByLabelText('Scrivi un messaggio…')).toHaveValue(''));
    expect(screen.getByRole('button', { name: 'Voglio parlare con l’host' })).toBeInTheDocument();
  });

  it('ClosedThread_HasNoComposer', async () => {
    renderChat({ ...open, state: 'Closed' });

    expect(await screen.findByText('La chat è chiusa: il soggiorno è terminato.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Scrivi un messaggio…')).not.toBeInTheDocument();
  });

  it('EmptyThread_InvitesToWriteAndLinksOnlyTheGuideAnswersTheHostFilledIn', async () => {
    renderChat({ ...open, messages: [] });

    expect(await screen.findByText('Scrivi a Lago Stays')).toBeInTheDocument();
    const quick = screen.getByRole('complementary', { name: 'Risposte veloci nella guida' });
    expect(within(quick).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]))
      .toEqual([['Wi-Fi', '/?page=guide#guide-wifi'], ['Parcheggio', '/?page=guide#guide-parking']]);
  });
});
