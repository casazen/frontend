import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { useCampaignDraftStore } from '../campaign-draft-store';
import { CampaignWizard } from '../campaign-wizard';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

let segments: Array<Record<string, unknown>>;
let monthlyLimit: number;

function view(node: React.ReactNode, flags = DEFAULT_FEATURE_FLAGS) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
        <QueryClientProvider client={client}>{node}</QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  segments = [];
  monthlyLimit = 2;
  useCampaignDraftStore.getState().forget();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/properties') return [{ id: 'house', name: 'Villa Sofia', photoUrls: ['https://img.example/villa.jpg'] }];
    if (path === '/campaigns/segments') return segments;
    if (path === '/campaigns/studio/settings') {
      return {
        voice: '',
        propertyNotes: {},
        propertyUrls: {},
        monthlyEmailLimit: monthlyLimit,
        loyalStays: 3,
        lostMonths: 24,
        newsletter: { segmentId: null, propertyId: null, cadenceDays: 30, instructions: '', enabled: false },
      };
    }
    if (path.endsWith('/preview')) return { count: 12 };
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
    if (path === '/campaigns/segments/preview') return { count: 12 };
    if (path === '/campaigns/segments') {
      const created = { id: 'group-1', createdAt: '2026-11-27T10:00:00Z', ...(data as object) };
      segments = [created];
      return created;
    }
    if (path === '/campaigns/studio/generate') return { id: 'asset-1', subject: 'Grazie di essere stati con noi', body: 'Ciao! Torna presto a Villa Sofia.' };
    if (path === '/campaigns/studio/assets/asset-1/draft') return { id: 'campaign-1' };
    if (path === '/campaigns/campaign-1/submit') return undefined;
    throw new Error(path);
  });
});

async function readyNext() {
  const button = await screen.findByTestId('campaign-wizard-next');
  await waitFor(() => expect(button).toBeEnabled());
  return button;
}

describe('campaign wizard', () => {
  it('takes the host from the goal to the approval queue, creating the suggested group on the way', async () => {
    const onOpenChange = vi.fn();
    view(<CampaignWizard open onOpenChange={onOpenChange} />);

    fireEvent.click(await screen.findByTestId('campaign-goal-thanks'));
    expect(await screen.findByTestId('campaign-recipe-recent')).toBeChecked();

    fireEvent.click(await readyNext());
    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith(
        '/campaigns/segments',
        expect.objectContaining({ name: 'Ospiti recenti' }),
      ),
    );

    fireEvent.click(await screen.findByTestId('campaign-generate'));
    expect(await screen.findByDisplayValue('Grazie di essere stati con noi')).toBeVisible();
    expect(screen.getByText(/Testo scritto dall'AI/)).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith(
      '/campaigns/studio/generate',
      expect.objectContaining({ propertyId: 'house', segmentId: 'group-1', channel: 'email' }),
      expect.anything(),
    );
    expect(screen.getByTestId('email-preview')).toHaveTextContent('Torna presto a Villa Sofia');

    fireEvent.click(screen.getByTestId('campaign-wizard-next'));
    expect(await screen.findByRole('heading', { name: 'Controlla e invia' })).toBeVisible();
    expect(await screen.findByText(/Ogni ospite riceve al massimo 2 e-mail/)).toBeVisible();
    expect(screen.queryByTestId('campaign-paused')).toBeNull();

    fireEvent.click(screen.getByTestId('campaign-wizard-next'));
    expect(await screen.findByText('Campagna inviata per approvazione')).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/assets/asset-1/draft', {
      subject: 'Grazie di essere stati con noi',
      body: 'Ciao! Torna presto a Villa Sofia.',
    });
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/campaign-1/submit', {});
    expect(screen.getByTestId('campaign-wizard-queue')).toHaveAttribute('href', '/app/short-rent/approval-queue');
    expect(useCampaignDraftStore.getState().remembered).toBeNull();
  }, 20_000);

  it('with the content studio on, shows the rendered e-mail, blocks unsaved edits and sends the saved version', async () => {
    const generated = {
      id: 'asset-1',
      subject: 'Grazie di essere stati con noi',
      body: 'Ciao! Torna presto a Villa Sofia.',
      propertyId: 'house',
      segmentId: 'group-1',
      channel: 'email',
      approvedAt: null,
      trackingUrl: null,
      createdAt: '2026-12-04T10:00:00Z',
      keywords: '',
      audience: '',
      budget: '',
      revision: 1,
      content: { headline: 'Grazie!', preheader: 'Un ricordo di Villa Sofia', body: 'Ciao! Torna presto a Villa Sofia.', hashtags: [], callToAction: 'Prenota', mediaUrls: [], html: null },
    };
    let stored = generated;
    const get = vi.mocked(ApiClient.get).getMockImplementation();
    vi.mocked(ApiClient.get).mockImplementation(async (path: string, params?: unknown) => {
      if (path === '/campaigns/studio/assets') return [stored];
      if (path === '/campaigns/studio/media') return [];
      return get?.(path, params as never);
    });
    const post = vi.mocked(ApiClient.post).getMockImplementation();
    vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown, config?: unknown) => {
      if (path === '/campaigns/studio/generate') return generated;
      if (path === '/campaigns/studio/assets/asset-1/email-preview') return { subject: stored.subject, preheader: 'Un ricordo di Villa Sofia', html: `<h1>${stored.subject}</h1>` };
      return post?.(path, data, config as never);
    });
    vi.mocked(ApiClient.put).mockImplementation(async (_path: string, data?: unknown) => {
      const sent = data as { subject: string; content: typeof generated.content };
      stored = { ...generated, subject: sent.subject, content: sent.content, body: sent.content.body, revision: 2 };
      return stored;
    });

    view(<CampaignWizard open onOpenChange={() => undefined} initialGoalId="thanks" />, { ...DEFAULT_FEATURE_FLAGS, marketingContentStudio: true });
    fireEvent.click(await readyNext());
    fireEvent.click(await screen.findByTestId('campaign-generate'));

    expect(await screen.findByTestId('content-studio')).toBeVisible();
    expect(screen.queryByTestId('email-preview')).toBeNull();
    expect(await screen.findByTestId('email-render-frame')).toBeVisible();

    fireEvent.change(screen.getByTestId('studio-subject'), { target: { value: 'Ci manchi già' } });
    expect(await screen.findByTestId('campaign-studio-unsaved')).toBeVisible();
    expect(screen.getByTestId('campaign-wizard-next')).toBeDisabled();
    expect(screen.getByTestId('campaign-generate')).toBeDisabled();

    fireEvent.click(screen.getByTestId('studio-save'));
    fireEvent.click(await readyNext());
    expect(await screen.findByRole('heading', { name: 'Controlla e invia' })).toBeVisible();
    await waitFor(() => expect(screen.getByTestId('email-render-frame').getAttribute('srcdoc')).toContain('<h1>Ci manchi già</h1>'));

    fireEvent.click(screen.getByTestId('campaign-wizard-next'));
    expect(await screen.findByText('Campagna inviata per approvazione')).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/assets/asset-1/draft', { subject: 'Ci manchi già', body: 'Ciao! Torna presto a Villa Sofia.' });
  }, 20_000);

  it('saves the draft of a content again after a failed send, so the words changed meanwhile reach the same campaign', async () => {
    let submits = 0;
    const post = vi.mocked(ApiClient.post).getMockImplementation();
    vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown, config?: unknown) => {
      if (path === '/campaigns/campaign-1/submit' && ++submits === 1) throw new Error('offline');
      return post?.(path, data, config as never);
    });
    view(<CampaignWizard open onOpenChange={() => undefined} initialGoalId="thanks" />);
    fireEvent.click(await readyNext());
    fireEvent.click(await screen.findByTestId('campaign-generate'));
    expect(await screen.findByDisplayValue('Grazie di essere stati con noi')).toBeVisible();
    fireEvent.click(screen.getByTestId('campaign-wizard-next'));
    fireEvent.click(await readyNext());
    await waitFor(() => expect(submits).toBe(1));

    fireEvent.click(await screen.findByRole('button', { name: 'Indietro' }));
    fireEvent.change(await screen.findByTestId('campaign-subject'), { target: { value: 'Ci manchi già' } });
    fireEvent.click(screen.getByTestId('campaign-wizard-next'));
    fireEvent.click(await readyNext());

    expect(await screen.findByText('Campagna inviata per approvazione')).toBeVisible();
    const drafts = vi.mocked(ApiClient.post).mock.calls.filter(([path]) => path === '/campaigns/studio/assets/asset-1/draft');
    expect(drafts.map(([, data]) => data)).toEqual([
      { subject: 'Grazie di essere stati con noi', body: 'Ciao! Torna presto a Villa Sofia.' },
      { subject: 'Ci manchi già', body: 'Ciao! Torna presto a Villa Sofia.' },
    ]);
    expect(vi.mocked(ApiClient.post).mock.calls.filter(([path]) => path === '/campaigns/campaign-1/submit')).toHaveLength(2);
  }, 20_000);

  it('asks for what to offer before it lets the AI write, and writes nothing it was not told', async () => {
    view(<CampaignWizard open onOpenChange={() => undefined} initialGoalId="offer" />);
    fireEvent.click(await readyNext());
    const generate = await screen.findByTestId('campaign-generate');
    expect(generate).toBeDisabled();

    fireEvent.change(screen.getByTestId('campaign-details'), { target: { value: '10% di sconto su settembre' } });
    expect(generate).toBeEnabled();
    fireEvent.click(generate);
    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith(
        '/campaigns/studio/generate',
        expect.objectContaining({ brief: expect.stringContaining('10% di sconto su settembre') }),
        expect.anything(),
      ),
    );
  });

  it('keeps the campaign when the layer is closed and offers to resume it', async () => {
    const first = view(<CampaignWizard open onOpenChange={() => undefined} />);
    fireEvent.click(await screen.findByTestId('campaign-goal-comeback'));
    await screen.findByTestId('campaign-recipe-lost');
    first.unmount();

    view(<CampaignWizard open onOpenChange={() => undefined} />);
    expect(await screen.findByText('Hai una campagna a metà')).toBeVisible();
    fireEvent.click(screen.getByTestId('campaign-resume'));
    expect(await screen.findByTestId('campaign-recipe-lost')).toBeChecked();

    act(() => useCampaignDraftStore.getState().forget());
  });

  it('lets the host write the text by hand when the AI is not available', async () => {
    vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
      if (path === '/campaigns/segments/preview') return { count: 12 };
      if (path === '/campaigns/segments') {
        const created = { id: 'group-1', createdAt: '2026-11-27T10:00:00Z', ...(data as object) };
        segments = [created];
        return created;
      }
      if (path === '/campaigns') return { id: 'campaign-9', ...(data as object), status: 'Draft', segmentName: 'Ospiti recenti' };
      throw new Error(path);
    });
    monthlyLimit = 0;
    view(<CampaignWizard open onOpenChange={() => undefined} initialGoalId="thanks" />);
    fireEvent.click(await readyNext());
    fireEvent.click(await screen.findByTestId('campaign-manual'));
    fireEvent.change(await screen.findByTestId('campaign-subject'), { target: { value: 'Grazie' } });
    fireEvent.change(screen.getByTestId('campaign-body'), { target: { value: 'A presto' } });
    fireEvent.click(screen.getByTestId('campaign-wizard-next'));
    expect(await screen.findByTestId('campaign-paused')).toBeVisible();
    expect(screen.queryByText(/Ogni ospite riceve al massimo/)).toBeNull();
    fireEvent.click(screen.getByTestId('campaign-open-settings'));
    expect(await screen.findByTestId('voice-text')).toBeVisible();
    fireEvent.click(screen.getAllByRole('button', { name: 'Annulla' })[0]);
    await waitFor(() => expect(screen.queryByTestId('voice-text')).toBeNull());
    fireEvent.click(await screen.findByTestId('campaign-save-draft'));

    expect(await screen.findByText('Bozza salvata')).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns', { propertyId: 'house', subjectKind: null, segmentId: 'group-1', subject: 'Grazie', body: 'A presto', bodyFormat: 'text' });
  }, 20_000);

  it('creates a campaign written by hand once and reuses it when the send is tried again', async () => {
    let submits = 0;
    vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
      if (path === '/campaigns/segments/preview') return { count: 12 };
      if (path === '/campaigns/segments') {
        const created = { id: 'group-1', createdAt: '2026-11-27T10:00:00Z', ...(data as object) };
        segments = [created];
        return created;
      }
      if (path === '/campaigns') return { id: 'campaign-9', ...(data as object), status: 'Draft', segmentName: 'Ospiti recenti' };
      if (path === '/campaigns/campaign-9/submit') {
        if (++submits === 1) throw new Error('offline');
        return undefined;
      }
      throw new Error(path);
    });
    view(<CampaignWizard open onOpenChange={() => undefined} initialGoalId="thanks" />);
    fireEvent.click(await readyNext());
    fireEvent.click(await screen.findByTestId('campaign-manual'));
    fireEvent.change(await screen.findByTestId('campaign-subject'), { target: { value: 'Grazie' } });
    fireEvent.change(screen.getByTestId('campaign-body'), { target: { value: 'A presto' } });
    fireEvent.click(screen.getByTestId('campaign-wizard-next'));
    fireEvent.click(await readyNext());
    await waitFor(() => expect(submits).toBe(1));
    fireEvent.click(await readyNext());

    expect(await screen.findByText('Campagna inviata per approvazione')).toBeVisible();
    expect(vi.mocked(ApiClient.post).mock.calls.filter(([path]) => path === '/campaigns')).toHaveLength(1);
    expect(submits).toBe(2);
  }, 20_000);
});
