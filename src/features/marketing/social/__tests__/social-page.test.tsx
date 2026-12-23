import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { SocialPostItem } from '@/api/marketing-social.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { openFacebookLogin } from '../../meta/meta-callback';
import { SocialPage } from '../social-page';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [], isPending: false, isError: false }) }));
vi.mock('../../meta/meta-callback', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../meta/meta-callback')>()),
  openFacebookLogin: vi.fn(() => true),
}));

const post = (overrides: Partial<SocialPostItem>): SocialPostItem => ({
  id: 'post-1',
  assetId: 'asset-1',
  platforms: ['instagram', 'facebook'],
  status: 'Failed',
  scheduledAt: null,
  publishedAt: null,
  results: [
    { platform: 'instagram', success: true, postUrl: 'https://www.instagram.com/p/abc/', error: null },
    { platform: 'facebook', success: false, postUrl: null, error: 'meta_token_invalid' },
  ],
  error: null,
  createdAt: '2027-03-01T09:00:00Z',
  when: '2027-03-01T09:00:00Z',
  subject: 'Vendemmia in villa',
  channel: 'instagram',
  propertyId: 'p1',
  captionExcerpt: 'Ottobre tra le vigne',
  mediaUrl: null,
  canCancel: false,
  canRetry: true,
  canReschedule: false,
  ...overrides,
});

const scheduled = post({
  id: 'post-2',
  assetId: 'asset-2',
  status: 'Scheduled',
  platforms: ['facebook'],
  results: [],
  scheduledAt: '2027-03-20T09:00:00Z',
  when: '2027-03-20T09:00:00Z',
  subject: 'Weekend di primavera',
  canRetry: false,
  canCancel: true,
  canReschedule: true,
});

const assets = [
  { id: 'asset-3', channel: 'linkedin', subject: 'Nuovo appartamento', body: 'x', createdAt: '2027-03-02T09:00:00Z', approvedAt: null, latestPost: null },
  { id: 'asset-1', channel: 'instagram', subject: 'Vendemmia in villa', body: 'x', createdAt: '2027-03-01T09:00:00Z', approvedAt: '2027-03-01T09:00:00Z', latestPost: { id: 'post-1', status: 'Failed' } },
  {
    id: 'ad-1',
    channel: 'meta-ads',
    subject: 'Titolo interno annuncio',
    body: 'Testo',
    createdAt: '2027-03-02T09:00:00Z',
    approvedAt: null,
    keywords: '',
    publicUrl: 'https://example.org/villa?utm_source=casazen&utm_campaign=ad-1',
    content: { headline: 'Primavera a Lucca', preheader: '', body: 'Due notti tra le colline', hashtags: [], callToAction: 'Prenota', mediaUrls: [], html: null },
  },
];

function view() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, crmMarketing: true, marketingSocialHub: true }, isLoading: false }}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/app/short-rent/crm/social']}>
          <SocialPage />
        </MemoryRouter>
      </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
}

const listCalls = () =>
  vi
    .mocked(ApiClient.get)
    .mock.calls.filter(([url]) => url === '/campaigns/social/posts/list')
    .map(([, params]) => (params as URLSearchParams).toString());

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(openFacebookLogin).mockReturnValue(true);
  vi.mocked(ApiClient.get).mockImplementation(async (url: string) => {
    if (url === '/campaigns/social/posts/list') return { items: [post({}), scheduled], next: null };
    if (url === '/campaigns/studio/assets') return assets;
    return [];
  });
});

describe('social page', () => {
  it('lists the posts with what went wrong on each network and the actions each one allows', async () => {
    view();
    const rows = await screen.findAllByTestId('social-post-row');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Vendemmia in villa')).toBeVisible();
    expect(within(rows[0]).getByText(/^Facebook:/)).toBeVisible();
    expect(within(rows[0]).getByTestId('social-post-retry')).toBeVisible();
    expect(within(rows[0]).queryByTestId('social-post-cancel')).toBeNull();
    expect(within(rows[1]).getByTestId('social-post-cancel')).toBeVisible();
    expect(within(rows[1]).getByTestId('social-post-reschedule')).toBeVisible();
    expect(within(rows[1]).queryByTestId('social-post-retry')).toBeNull();
  });

  it('retries through the same Facebook login when the connection has to be renewed', async () => {
    vi.mocked(ApiClient.post).mockResolvedValue({ outcome: 'connect_required', post: null, authorizeUrl: 'https://www.facebook.com/v27.0/dialog/oauth?state=s' });
    view();
    fireEvent.click(await screen.findByTestId('social-post-retry'));
    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/social/posts/post-1/retry', { returnPath: '/app/short-rent/crm/social?studio=asset-1' }),
    );
    expect(openFacebookLogin).toHaveBeenCalledWith('https://www.facebook.com/v27.0/dialog/oauth?state=s', '/app/short-rent/crm/social?studio=asset-1');
  });

  it('moves a scheduled post to a new Italian time and cancels another', async () => {
    vi.mocked(ApiClient.patch).mockResolvedValue({});
    vi.mocked(ApiClient.post).mockResolvedValue(undefined);
    view();
    const row = (await screen.findAllByTestId('social-post-row'))[1];
    fireEvent.click(within(row).getByTestId('social-post-reschedule'));
    fireEvent.change(within(row).getByTestId('social-post-new-time'), { target: { value: '2027-03-25T10:30' } });
    fireEvent.click(within(row).getByTestId('social-post-save-time'));
    await waitFor(() => expect(ApiClient.patch).toHaveBeenCalledWith('/campaigns/social/posts/post-2', { scheduledAt: '2027-03-25T09:30:00.000Z' }));
    expect(toast.success).toHaveBeenCalledWith('Orario aggiornato.');

    fireEvent.click(within(row).getByTestId('social-post-cancel'));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/social/posts/post-2/cancel', {}));
  });

  it('filters by status and network, and lists the contents still to publish', async () => {
    view();
    await screen.findAllByTestId('social-post-row');
    fireEvent.click(screen.getByTestId('social-status-filter-failed'));
    fireEvent.click(screen.getByTestId('social-filters-button'));
    fireEvent.change(screen.getByTestId('social-platform-filter'), { target: { value: 'facebook' } });
    await waitFor(() => expect(listCalls()).toContain('status=Failed&status=PartiallyPublished&platform=facebook'));

    fireEvent.change(screen.getByTestId('social-platform-filter'), { target: { value: 'all' } });
    fireEvent.click(screen.getByTestId('social-status-filter-toPublish'));
    const rows = await screen.findAllByTestId('social-to-publish-row');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent('Nuovo appartamento');
  });

  it('shows the month in the calendar, asking only for its posts', async () => {
    view();
    await screen.findAllByTestId('social-post-row');
    fireEvent.click(screen.getByTestId('social-view-calendar'));
    expect(await screen.findByTestId('social-calendar')).toBeVisible();
    await waitFor(() => expect(listCalls().some((query) => query.includes('from=') && query.includes('to='))).toBe(true));
  });

  it('copies an advert as labelled lines after approving it, without its internal title', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    vi.mocked(ApiClient.post).mockResolvedValue({ ...assets[2], approvedAt: '2027-03-03T09:00:00Z' });
    view();
    fireEvent.click(await screen.findByTestId('social-ad-copy'));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/assets/ad-1/approve', {});
    expect(writeText.mock.calls[0][0]).toBe(
      'Titolo: Primavera a Lucca\nTesto: Due notti tra le colline\nInvito all\'azione: Prenota\nLink: https://example.org/villa?utm_source=casazen&utm_campaign=ad-1',
    );
  });
});
