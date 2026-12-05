import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { useState, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { addDays, todayInRome } from '@/lib/stay-dates';
import type { LocalEvent } from '@/api/marketing-studio.api';
import { EventFinder } from '../event-finder';
import { replaceManualEvent, type ManualEvent } from '../manual-event';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

function view(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

function Host({ onManual = vi.fn(), propertyId = 'house', disabled = false }: { onManual?: (event: ManualEvent) => void; propertyId?: string; disabled?: boolean }) {
  const [selected, setSelected] = useState<LocalEvent | null>(null);
  const [manual, setManual] = useState<ManualEvent | null>(null);
  return (
    <EventFinder
      propertyId={propertyId}
      selected={selected}
      manual={manual}
      disabled={disabled}
      onSelect={(event) => {
        setSelected(event);
        setManual(null);
      }}
      onManual={(event) => {
        setSelected(null);
        setManual(event);
        onManual(event);
      }}
    />
  );
}

const events = [
  { name: 'Festa della Rificolona', date: '2026-12-08', source: 'https://comune.example.it/eventi/rificolona', description: 'Lanterne in piazza', confidence: 'confirmed' },
  { name: 'Mercatino di Natale', date: '2026-12-12', source: 'https://www.example.org/mercatino', description: 'Bancarelle in centro', confidence: 'provisional' },
  { name: 'Palio dei rioni', date: '2026-12-20', source: 'https://it.wikipedia.org/wiki/Borgo', description: 'Corsa storica', confidence: 'recurring' },
  { name: 'Concerto in chiesa', date: '2026-12-22', source: 'not a link', description: '', confidence: null },
];

function searchError(code: string) {
  return new AxiosError('Unprocessable', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 422,
    statusText: 'Unprocessable',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { type: 'about:blank', title: 'Unprocessable', status: 422, code },
  });
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});

describe('event finder', () => {
  it('searches the next 60 days and shows every event with its date, the trust in the date and its source', async () => {
    vi.mocked(ApiClient.post).mockResolvedValue(events);
    const onSelect = vi.fn();
    view(<EventFinder propertyId="house" selected={null} manual={null} onSelect={onSelect} onManual={vi.fn()} />);

    const from = todayInRome();
    expect(screen.getByTestId('event-from')).toHaveValue(from);
    expect(screen.getByTestId('event-to')).toHaveValue(addDays(from, 60));
    fireEvent.click(screen.getByTestId('event-search'));

    const cards = await screen.findAllByTestId('event-result');
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/events', { propertyId: 'house', from, to: addDays(from, 60) }, expect.objectContaining({ timeout: 120000 }));
    expect(cards).toHaveLength(4);
    expect(within(cards[0]).getByText('8')).toBeInTheDocument();
    expect(within(cards[0]).getByTestId('event-confidence')).toHaveTextContent('Data confermata');
    expect(within(cards[1]).getByTestId('event-confidence')).toHaveTextContent('Data da verificare');
    expect(within(cards[2]).getByTestId('event-confidence')).toHaveTextContent('Evento ricorrente: verifica la data');
    expect(within(cards[3]).queryByTestId('event-confidence')).toBeNull();
    expect(within(cards[0]).getByRole('link', { name: /Fonte: comune\.example\.it/ })).toHaveAttribute('href', events[0].source);
    expect(within(cards[1]).getByRole('link', { name: /Fonte: example\.org/ })).toBeInTheDocument();
    expect(within(cards[2]).getByRole('link', { name: /Fonte: Wikipedia/ })).toHaveAttribute('target', '_blank');
    expect(within(cards[3]).queryByRole('link')).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: /Palio dei rioni/ }));
    expect(onSelect).toHaveBeenCalledWith(events[2]);
    expect(screen.getByTestId('manual-event-open')).toHaveTextContent("Non c'è? Aggiungilo a mano");
  });

  it('refuses a period longer than 180 days or ending before it starts', () => {
    view(<Host />);
    const from = todayInRome();
    fireEvent.change(screen.getByTestId('event-to'), { target: { value: addDays(from, 200) } });
    expect(screen.getByRole('alert')).toHaveTextContent('al massimo 180 giorni');
    expect(screen.getByTestId('event-search')).toBeDisabled();
    fireEvent.change(screen.getByTestId('event-to'), { target: { value: addDays(from, -1) } });
    expect(screen.getByRole('alert')).toHaveTextContent('deve venire dopo');
    fireEvent.change(screen.getByTestId('event-to'), { target: { value: addDays(from, 180) } });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByTestId('event-search')).toBeEnabled();
  });

  it('when nothing is found, lets the host add an event by hand as text for the brief', async () => {
    vi.mocked(ApiClient.post).mockResolvedValue([]);
    const onManual = vi.fn();
    view(<Host onManual={onManual} />);
    fireEvent.click(screen.getByTestId('event-search'));

    expect(await screen.findByTestId('event-empty')).toHaveTextContent('Non abbiamo trovato eventi');
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi un evento a mano' }));
    const use = screen.getByTestId('manual-event-use');
    expect(use).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Nome dell'evento"), { target: { value: ' Sagra della castagna ' } });
    fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2026-12-12' } });
    fireEvent.change(screen.getByLabelText('Nota (facoltativa)'), { target: { value: 'In piazza, ingresso libero' } });
    fireEvent.click(use);

    expect(onManual).toHaveBeenCalledWith({
      name: 'Sagra della castagna',
      date: '2026-12-12',
      note: 'In piazza, ingresso libero',
      brief: 'Evento: Sagra della castagna il 12 dicembre 2026. In piazza, ingresso libero',
    });
    expect(screen.getByTestId('manual-event-added')).toHaveTextContent('Sagra della castagna');
  });

  it('shows the hand-added event only while the host keeps it', () => {
    const manual = { name: 'Sagra', date: '2026-12-12', note: '', brief: 'Evento: Sagra il 12 dicembre 2026.' };
    const { rerender } = view(<EventFinder propertyId="house" selected={null} manual={manual} onSelect={vi.fn()} onManual={vi.fn()} />);
    expect(screen.getByTestId('manual-event-added')).toHaveTextContent('Sagra');
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <EventFinder propertyId="house" selected={null} manual={null} onSelect={vi.fn()} onManual={vi.fn()} />
      </QueryClientProvider>,
    );
    expect(screen.queryByTestId('manual-event-added')).toBeNull();
  });

  it('asks for the home first and keeps every control still while the AI is writing', () => {
    const { unmount } = view(<Host propertyId="" />);
    expect(screen.getByTestId('event-search')).toBeDisabled();
    expect(screen.getByTestId('event-search')).toHaveAccessibleDescription('Scegli prima la casa: cerchiamo gli eventi vicino a lei.');
    unmount();

    view(<Host disabled />);
    expect(screen.getByTestId('event-search')).toBeDisabled();
    expect(screen.getByTestId('event-from')).toBeDisabled();
    expect(screen.getByTestId('event-to')).toBeDisabled();
  });

  it('takes the sentence of a hand-added event out of the text when the event changes or goes', () => {
    const first = { name: 'Sagra', date: '2026-12-12', note: '', brief: 'Evento: Sagra il 12 dicembre 2026.' };
    const second = { name: 'Palio', date: '2026-12-20', note: '', brief: 'Evento: Palio il 20 dicembre 2026.' };
    const text = replaceManualEvent('Un weekend tranquillo', null, first);
    expect(text).toBe('Un weekend tranquillo\n\nEvento: Sagra il 12 dicembre 2026.');
    expect(replaceManualEvent(text, first, second)).toBe('Un weekend tranquillo\n\nEvento: Palio il 20 dicembre 2026.');
    expect(replaceManualEvent(text, first, null)).toBe('Un weekend tranquillo');
    expect(replaceManualEvent('Evento: Sagra il 12 dicembre, in piazza', first, null)).toBe('Evento: Sagra il 12 dicembre, in piazza');
  });

  it('explains a failed search in plain words and still offers the event by hand', async () => {
    vi.mocked(ApiClient.post).mockRejectedValue(searchError('marketing_search_unavailable'));
    view(<Host />);
    fireEvent.click(screen.getByTestId('event-search'));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('non riusciamo a cercare gli eventi'));
    expect(screen.getByRole('button', { name: 'Aggiungi un evento a mano' })).toBeVisible();
  });
});
