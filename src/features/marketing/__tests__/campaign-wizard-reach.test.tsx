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

let reachable: number;
let eligible: number | undefined;
let monthlyLimit: number;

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
  reachable = 0;
  eligible = undefined;
  monthlyLimit = 2;
  useCampaignDraftStore.getState().forget();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/properties') return [{ id: 'house', name: 'Villa Sofia', photoUrls: [] }];
    if (path === '/campaigns/segments') {
      return [{ id: 'nobody', name: 'Ospiti senza consenso', createdAt: '2026-11-27T10:00:00Z', condition: { version: '1.0', groups: [] } }];
    }
    if (path === '/campaigns/studio/settings') {
      return { voice: '', propertyNotes: {}, propertyUrls: {}, monthlyEmailLimit: monthlyLimit, loyalStays: 3, lostMonths: 24, newsletter: { segmentId: null, propertyId: null, cadenceDays: 30, instructions: '', enabled: false } };
    }
    if (path.endsWith('/preview')) return eligible === undefined ? { count: reachable } : { count: reachable, eligible, matching: eligible + 2 };
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
    if (path === '/campaigns') return { id: 'campaign-1', ...(data as object), status: 'Draft' };
    throw new Error(path);
  });
});

async function writeByHand(onAudience?: () => Promise<void>) {
  view(<CampaignWizard open onOpenChange={() => undefined} initialGoalId="thanks" initialSegmentId="nobody" />);
  const next = await screen.findByTestId('campaign-wizard-next');
  await waitFor(() => expect(next).toBeEnabled());
  await onAudience?.();
  fireEvent.click(next);
  fireEvent.click(await screen.findByTestId('campaign-manual'));
  fireEvent.change(await screen.findByTestId('campaign-subject'), { target: { value: 'Grazie' } });
  fireEvent.change(screen.getByTestId('campaign-body'), { target: { value: 'A presto' } });
  fireEvent.click(screen.getByTestId('campaign-wizard-next'));
  expect(await screen.findByRole('heading', { name: 'Controlla e invia' })).toBeVisible();
}

it('warns about a group nobody can receive and blocks the sending, while the draft can still be saved', async () => {
  await writeByHand(async () => {
    expect(await screen.findByTestId('campaign-group-unreachable')).toHaveTextContent('non raggiunge nessuno');
  });
  expect(await screen.findByTestId('campaign-unreachable')).toHaveTextContent('Nessun ospite può ricevere questa e-mail');
  expect(screen.getByTestId('campaign-wizard-next')).toBeDisabled();
  expect(screen.getByTestId('campaign-send-blocked')).toHaveTextContent('Per inviarla serve almeno un ospite raggiungibile.');

  fireEvent.click(screen.getByTestId('campaign-save-draft'));
  expect(await screen.findByText('Bozza salvata')).toBeVisible();
  expect(ApiClient.post).toHaveBeenCalledWith('/campaigns', { propertyId: 'house', subjectKind: null, segmentId: 'nobody', subject: 'Grazie', body: 'A presto', bodyFormat: 'text' });
  expect(ApiClient.post).not.toHaveBeenCalledWith('/campaigns/campaign-1/submit', expect.anything());
}, 20_000);

it('lets the campaign go to approval when the group reaches someone', async () => {
  reachable = 5;
  await writeByHand(async () => {
    await screen.findByText('5 ospiti');
    expect(screen.queryByTestId('campaign-group-unreachable')).toBeNull();
  });
  await waitFor(() => expect(screen.getByTestId('campaign-wizard-next')).toBeEnabled());
  expect(screen.queryByTestId('campaign-unreachable')).toBeNull();
  expect(screen.queryByTestId('campaign-send-blocked')).toBeNull();
}, 20_000);

it('blocks the sending when nobody in the group could receive it even next month', async () => {
  eligible = 0;
  await writeByHand(async () => {
    expect(await screen.findByTestId('campaign-group-unreachable')).toBeVisible();
  });
  expect(await screen.findByTestId('campaign-unreachable')).toBeVisible();
  expect(screen.queryByTestId('campaign-capped')).toBeNull();
  expect(screen.getByTestId('campaign-wizard-next')).toBeDisabled();
}, 20_000);

it('only warns, without blocking, when the guests already got all of this month’s e-mails', async () => {
  eligible = 3;
  const capped = 'Questi ospiti hanno già ricevuto tutte le e-mail di questo mese: se la programmi dal mese prossimo, partirà.';
  await writeByHand(async () => {
    expect(await screen.findByTestId('campaign-group-capped')).toHaveTextContent(capped);
    expect(screen.queryByTestId('campaign-group-unreachable')).toBeNull();
  });
  expect(await screen.findByTestId('campaign-capped')).toHaveTextContent(capped);
  expect(screen.queryByTestId('campaign-unreachable')).toBeNull();
  expect(screen.queryByTestId('campaign-send-blocked')).toBeNull();
  await waitFor(() => expect(screen.getByTestId('campaign-wizard-next')).toBeEnabled());
}, 20_000);

it('blocks the sending while marketing e-mails are paused, without saying the guests already got this month’s e-mails', async () => {
  monthlyLimit = 0;
  eligible = 3;
  await writeByHand(async () => {
    expect(await screen.findByTestId('campaign-group-paused')).toHaveTextContent('Le e-mail di marketing sono in pausa');
    expect(screen.queryByTestId('campaign-group-capped')).toBeNull();
  });
  expect(await screen.findByTestId('campaign-paused')).toBeVisible();
  expect(screen.queryByTestId('campaign-capped')).toBeNull();
  expect(screen.queryByTestId('campaign-unreachable')).toBeNull();
  expect(screen.queryByText(/hanno già ricevuto tutte le e-mail/)).toBeNull();
  expect(screen.getByTestId('campaign-wizard-next')).toBeDisabled();
  expect(screen.getByTestId('campaign-send-blocked')).toHaveTextContent('Le e-mail di marketing sono in pausa');
}, 20_000);
