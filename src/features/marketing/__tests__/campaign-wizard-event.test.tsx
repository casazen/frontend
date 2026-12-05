import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { useCampaignDraftStore } from '../campaign-draft-store';
import { CampaignWizard } from '../campaign-wizard';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const palio = { name: 'Palio dei rioni', date: '2026-12-20', source: 'https://it.wikipedia.org/wiki/Borgo', description: 'Corsa storica', confidence: 'recurring' };

function view(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  useCampaignDraftStore.getState().forget();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/properties') return [{ id: 'house', name: 'Villa Sofia', photoUrls: [] }];
    if (path === '/campaigns/segments') return [{ id: 'recent', name: 'Ospiti recenti', createdAt: '2026-11-27T10:00:00Z', condition: { version: '1.0', groups: [] } }];
    if (path.endsWith('/preview')) return { count: 4 };
    if (path === '/campaigns/studio/assets') return [];
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
    if (path === '/campaigns/studio/events') return [palio];
    if (path === '/campaigns/studio/generate') {
      return { id: 'asset', propertyId: 'house', segmentId: 'recent', channel: 'email', subject: 'Il palio', body: 'Vieni', approvedAt: null, trackingUrl: null, createdAt: '2026-12-01T10:00:00Z', keywords: '', audience: '', budget: '', ...(data as object) };
    }
    throw new Error(path);
  });
});

async function reachEventStep() {
  view(<CampaignWizard open onOpenChange={() => undefined} initialGoalId="event" initialSegmentId="recent" />);
  const next = await screen.findByTestId('campaign-wizard-next');
  await waitFor(() => expect(next).toBeEnabled());
  fireEvent.click(next);
  fireEvent.click(await screen.findByTestId('event-search'));
  fireEvent.click(await screen.findByRole('button', { name: "Non c'è? Aggiungilo a mano" }));
  fireEvent.change(screen.getByLabelText("Nome dell'evento"), { target: { value: 'Sagra della castagna' } });
  fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2026-12-12' } });
  fireEvent.click(screen.getByTestId('manual-event-use'));
  expect(screen.getByTestId('manual-event-added')).toHaveTextContent('Sagra della castagna');
}

const generatedBrief = () =>
  (vi.mocked(ApiClient.post).mock.calls.find(([path]) => path === '/campaigns/studio/generate')?.[1] as { brief: string; eventName?: string }) ?? null;

it('writes an event added by hand into the details the host can still read and change', async () => {
  await reachEventStep();
  fireEvent.click(screen.getByTestId('campaign-wizard-next'));
  expect(await screen.findByTestId('campaign-details')).toHaveValue('Evento: Sagra della castagna il 12 dicembre 2026.');
}, 20_000);

it('drops the hand-added event from the hidden details when the host picks a found event instead', async () => {
  await reachEventStep();
  fireEvent.click(screen.getByRole('radio', { name: /Palio dei rioni/ }));
  expect(screen.queryByTestId('manual-event-added')).toBeNull();
  fireEvent.click(screen.getByTestId('campaign-wizard-next'));
  fireEvent.click(await screen.findByTestId('campaign-generate'));
  await waitFor(() => expect(generatedBrief()).not.toBeNull());
  expect(generatedBrief()?.eventName).toBe('Palio dei rioni');
  expect(generatedBrief()?.brief).not.toContain('Sagra della castagna');
}, 20_000);
