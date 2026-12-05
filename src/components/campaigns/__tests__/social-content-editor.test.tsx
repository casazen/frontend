import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { CampaignEditor } from '../CampaignEditor';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const SOCIAL_AND_ADS = ['Instagram', 'Facebook', 'LinkedIn', 'Google Ads', 'Meta Ads', 'LinkedIn Ads', 'Microsoft Ads', 'ChatGPT Ads'];
const asset = {
  propertyId: 'house',
  segmentId: null,
  approvedAt: null,
  trackingUrl: null,
  createdAt: '2026-12-01T10:00:00Z',
  keywords: '',
  audience: '',
  budget: '',
};
let events: unknown[];
let segments: unknown[];
let generateFailure: Error | null;

function view(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <FeatureFlagsContext.Provider value={{ flags: DEFAULT_FEATURE_FLAGS, isLoading: false }}>
        <QueryClientProvider client={client}>{node}</QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  events = [];
  segments = [{ id: 'loyal', name: 'Ospiti fedeli', createdAt: '2026-11-01T10:00:00Z', condition: { version: '1.0', groups: [] } }];
  generateFailure = null;
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/properties') {
      return [
        { id: 'house', name: 'Villa Sofia', photoUrls: ['https://img.example/villa.jpg'] },
        { id: 'flat', name: 'Casa al mare', photoUrls: [] },
      ];
    }
    if (path === '/campaigns/segments') return segments;
    if (path === '/campaigns/studio/assets') {
      return [
        { ...asset, id: 'mail', channel: 'email', subject: 'Una e-mail agli ospiti', body: 'Ciao', segmentId: 'loyal' },
        { ...asset, id: 'post', channel: 'instagram', subject: 'Un post per Instagram', body: 'Tre notti' },
      ];
    }
    if (path.endsWith('/preview')) return { count: 7 };
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
    if (path === '/campaigns/studio/events') return events;
    if (path === '/campaigns/studio/generate') {
      if (generateFailure) {
        const failure = generateFailure;
        generateFailure = null;
        throw failure;
      }
      const brief = data as { channel: string; propertyId: string };
      return { ...asset, id: 'new', channel: brief.channel, propertyId: brief.propertyId, subject: 'Weekend di relax', body: 'Vieni a trovarci', content: null };
    }
    throw new Error(path);
  });
});

const generateBody = () => vi.mocked(ApiClient.post).mock.calls.find(([path]) => path === '/campaigns/studio/generate')?.[1] as Record<string, unknown>;

describe('content for social and ads', () => {
  it('offers only the social and advert channels, as logo tiles with radio semantics', async () => {
    view(<CampaignEditor onSaved={vi.fn()} />);
    const picker = screen.getByTestId('social-channel-picker');
    const radios = within(picker).getAllByRole('radio');
    expect(radios).toHaveLength(SOCIAL_AND_ADS.length);
    for (const name of SOCIAL_AND_ADS) {
      const radio = within(picker).getByRole('radio', { name });
      expect(radio).toHaveAttribute('type', 'radio');
      expect(radio.closest('label')?.querySelector('svg, img')).not.toBeNull();
    }
    expect(within(picker).queryByRole('radio', { name: /Email|Newsletter/ })).toBeNull();
    expect(new Set(radios.map((radio) => radio.getAttribute('name'))).size).toBe(1);
    expect(within(picker).getByText('Post sui social')).toBeVisible();
    expect(within(picker).getByText('Annunci')).toBeVisible();

    expect(within(picker).getByRole('radio', { name: 'Instagram' })).toBeChecked();
    fireEvent.click(within(picker).getByRole('radio', { name: 'Google Ads' }));
    expect(within(picker).getByRole('radio', { name: 'Google Ads' })).toBeChecked();
    expect(within(picker).getByRole('radio', { name: 'Instagram' })).not.toBeChecked();
    expect(screen.getByTestId('social-generate')).toHaveTextContent("Scrivi l'annuncio con l'AI");
  });

  it('writes a post without a group, sending no group and showing no recipients', async () => {
    view(<CampaignEditor onSaved={vi.fn()} />);
    const generate = screen.getByTestId('social-generate');
    expect(generate).toBeDisabled();
    expect(screen.getByText('Scegli la casa per continuare.')).toBeVisible();

    fireEvent.click(await screen.findByRole('radio', { name: 'Casa al mare' }));
    expect(screen.getByText('Scrivi di cosa parlare oppure scegli un evento.')).toBeVisible();
    fireEvent.change(screen.getByTestId('social-brief'), { target: { value: 'Un weekend di relax a gennaio' } });
    expect(generate).toBeEnabled();
    expect(await screen.findByRole('radio', { name: 'Per tutti' })).toBeChecked();
    expect(screen.queryByText(/destinatari/i)).toBeNull();

    fireEvent.click(generate);
    expect(await screen.findByTestId('social-result')).toHaveTextContent('Weekend di relax');
    const body = generateBody();
    expect(body).toEqual({ propertyId: 'flat', channel: 'instagram', brief: 'Un weekend di relax a gennaio', eventName: undefined, sourceEvent: undefined });
    expect(body).not.toHaveProperty('segmentId');
  });

  it('sends the group when the host picks one', async () => {
    view(<CampaignEditor onSaved={vi.fn()} />);
    fireEvent.click(await screen.findByRole('radio', { name: 'Villa Sofia' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Ospiti fedeli' }));
    fireEvent.change(screen.getByTestId('social-brief'), { target: { value: 'Grazie a chi torna' } });
    fireEvent.click(screen.getByTestId('social-generate'));
    await waitFor(() => expect(generateBody()).toMatchObject({ propertyId: 'house', segmentId: 'loyal', channel: 'instagram' }));
  });

  it('turns an event added by hand into text of the brief, without a source event', async () => {
    view(<CampaignEditor onSaved={vi.fn()} />);
    fireEvent.click(await screen.findByRole('radio', { name: 'Villa Sofia' }));
    fireEvent.click(screen.getByTestId('event-search'));
    fireEvent.click(await screen.findByRole('button', { name: 'Aggiungi un evento a mano' }));
    fireEvent.change(screen.getByLabelText("Nome dell'evento"), { target: { value: 'Sagra della castagna' } });
    fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2026-12-12' } });
    fireEvent.click(screen.getByTestId('manual-event-use'));

    expect(screen.getByTestId('social-brief')).toHaveValue('Evento: Sagra della castagna il 12 dicembre 2026.');
    expect(screen.getByTestId('social-event-chosen')).toHaveTextContent('Sagra della castagna');
    fireEvent.click(screen.getByTestId('social-generate'));
    await waitFor(() => expect(generateBody()).toMatchObject({ eventName: 'Sagra della castagna', sourceEvent: undefined }));
  });

  it('takes a hand-added event back out of the brief when the host removes it or picks a found one', async () => {
    events = [{ name: 'Palio dei rioni', date: '2026-12-20', source: 'https://it.wikipedia.org/wiki/Borgo', description: 'Corsa storica', confidence: 'recurring' }];
    view(<CampaignEditor onSaved={vi.fn()} />);
    fireEvent.click(await screen.findByRole('radio', { name: 'Villa Sofia' }));
    fireEvent.change(screen.getByTestId('social-brief'), { target: { value: 'Un weekend tranquillo' } });
    fireEvent.click(screen.getByTestId('event-search'));
    fireEvent.click(await screen.findByRole('button', { name: "Non c'è? Aggiungilo a mano" }));
    fireEvent.change(screen.getByLabelText("Nome dell'evento"), { target: { value: 'Sagra della castagna' } });
    fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2026-12-12' } });
    fireEvent.click(screen.getByTestId('manual-event-use'));
    expect(screen.getByTestId('social-brief')).toHaveValue('Un weekend tranquillo\n\nEvento: Sagra della castagna il 12 dicembre 2026.');
    expect(screen.getByTestId('manual-event-added')).toBeVisible();

    fireEvent.click(screen.getByRole('radio', { name: /Palio dei rioni/ }));
    expect(screen.getByTestId('social-brief')).toHaveValue('Un weekend tranquillo');
    expect(screen.queryByTestId('manual-event-added')).toBeNull();
    expect(screen.getByTestId('social-event-chosen')).toHaveTextContent('Palio dei rioni');

    fireEvent.click(screen.getByRole('button', { name: "Togli l'evento" }));
    expect(screen.queryByTestId('social-event-chosen')).toBeNull();
    expect(screen.getByRole('radio', { name: /Palio dei rioni/ })).not.toBeChecked();
    fireEvent.click(screen.getByTestId('social-generate'));
    await waitFor(() => expect(generateBody()).toMatchObject({ brief: 'Un weekend tranquillo', eventName: undefined, sourceEvent: undefined }));
  });

  it('forgets a group deleted meanwhile, so the next try writes the post for everyone', async () => {
    generateFailure = new AxiosError('Unprocessable', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 422,
      statusText: 'Unprocessable',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { type: 'about:blank', title: 'Unprocessable', status: 422, code: 'segment_not_found', detail: 'Il gruppo non esiste più.' },
    });
    view(<CampaignEditor onSaved={vi.fn()} />);
    fireEvent.click(await screen.findByRole('radio', { name: 'Villa Sofia' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Ospiti fedeli' }));
    fireEvent.change(screen.getByTestId('social-brief'), { target: { value: 'Grazie a chi torna' } });
    segments = [];
    fireEvent.click(screen.getByTestId('social-generate'));

    expect(await screen.findByText('Il gruppo non esiste più.')).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('radio', { name: 'Ospiti fedeli' })).toBeNull());
    expect(screen.getByRole('radio', { name: 'Per tutti' })).toBeChecked();
    vi.mocked(ApiClient.post).mockClear();
    fireEvent.click(screen.getByTestId('social-generate'));
    expect(await screen.findByTestId('social-result')).toBeVisible();
    expect(generateBody()).not.toHaveProperty('segmentId');
  });

  it('lists only the social and advert content under the form', async () => {
    view(<CampaignEditor onSaved={vi.fn()} />);
    const library = screen.getByTestId('content-library');
    expect(await within(library).findByText('Un post per Instagram')).toBeVisible();
    expect(within(library).queryByText('Una e-mail agli ospiti')).toBeNull();
    expect(within(library).queryByTestId('content-filter-email')).toBeNull();
  });
});
