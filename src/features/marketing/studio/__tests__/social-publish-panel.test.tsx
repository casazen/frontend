import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { SocialPost, SocialStatus } from '@/api/marketing-social.api';
import type { GeneratedContent, MarketingCreative } from '@/api/marketing-studio.api';
import i18n from '@/i18n/config';
import { SocialPublishPanel } from '../social-publish-panel';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const creative: MarketingCreative = {
  headline: 'Vendemmia in Chianti',
  preheader: '',
  body: 'Tre notti tra i filari.',
  hashtags: ['Toscana'],
  callToAction: '',
  mediaUrls: ['https://img.example/1.jpg'],
  html: null,
};

const asset = {
  id: 'asset-1',
  subject: 'Post vendemmia',
  body: 'Tre notti tra i filari.',
  propertyId: 'house',
  segmentId: 'group-1',
  channel: 'instagram',
  approvedAt: null,
  trackingUrl: null,
  createdAt: '2026-12-01T10:00:00Z',
  keywords: '',
  audience: '',
  budget: '',
  revision: 2,
  content: creative,
} satisfies GeneratedContent;

let status: SocialStatus;
let posts: SocialPost[];

function view(dirty = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SocialPublishPanel asset={asset} subject={asset.subject} creative={creative} dirty={dirty} />
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  status = {
    configured: true,
    connected: true,
    canManage: true,
    checkedAt: '2026-12-04T09:00:00Z',
    accounts: [
      { platform: 'instagram', displayName: 'Villa Sofia', username: 'villasofia', profileUrl: null },
      { platform: 'facebook', displayName: 'Villa Sofia', username: null, profileUrl: null },
    ],
  };
  posts = [];
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/campaigns/social') return status;
    if (path === '/campaigns/social/posts') return posts;
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
    if (path === '/campaigns/social/assets/asset-1/publish') {
      const body = data as { platforms: string[]; scheduledAt: string | null };
      const post: SocialPost = {
        id: 'post-1',
        assetId: 'asset-1',
        platforms: body.platforms,
        status: body.scheduledAt ? 'Scheduled' : 'Publishing',
        scheduledAt: body.scheduledAt,
        publishedAt: null,
        results: [],
        error: null,
        createdAt: '2026-12-04T09:00:00Z',
      };
      posts = [post];
      return post;
    }
    if (path === '/campaigns/social/posts/post-1/cancel') {
      posts = posts.map((post) => ({ ...post, status: 'Cancelled' }));
      return undefined;
    }
    throw new Error(path);
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('social publish panel', () => {
  it('publishes now on the linked network of the asset', async () => {
    view();
    expect(await screen.findByTestId('publish-platform-instagram')).toBeChecked();
    expect(screen.getByTestId('publish-platform-linkedin')).toBeDisabled();
    fireEvent.click(screen.getByTestId('publish-platform-facebook'));
    fireEvent.click(screen.getByTestId('social-publish'));

    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/social/assets/asset-1/publish', { platforms: ['instagram', 'facebook'], scheduledAt: null }),
    );
    expect(await screen.findByText('In pubblicazione')).toBeVisible();
  });

  it('schedules on Italian time and lets the host cancel before it leaves', async () => {
    view();
    await screen.findByTestId('publish-platform-instagram');
    fireEvent.click(screen.getByRole('button', { name: 'Programma' }));
    expect(screen.getByTestId('social-publish')).toBeDisabled();
    fireEvent.change(screen.getByTestId('publish-at'), { target: { value: '2027-01-15T10:30' } });
    fireEvent.click(screen.getByTestId('social-publish'));

    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/social/assets/asset-1/publish', { platforms: ['instagram'], scheduledAt: '2027-01-15T09:30:00.000Z' }),
    );
    const row = await screen.findByTestId('social-post-row');
    expect(within(row).getByText('Programmato')).toBeVisible();
    fireEvent.click(within(row).getByRole('button', { name: 'Annulla' }));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/social/posts/post-1/cancel', {}));
    expect(await screen.findByText('Annullato')).toBeVisible();
  });

  it('does not publish edits that are not saved', async () => {
    view(true);
    expect(await screen.findByTestId('social-publish')).toBeDisabled();
  });

  it('explains a network refusal without showing the provider message', async () => {
    posts = [
      {
        id: 'post-9',
        assetId: 'asset-1',
        platforms: ['instagram', 'facebook'],
        status: 'PartiallyPublished',
        scheduledAt: null,
        publishedAt: '2026-12-04T09:05:00Z',
        results: [
          { platform: 'instagram', success: false, postUrl: null, error: 'rejected' },
          { platform: 'facebook', success: true, postUrl: 'https://facebook.example/post/1', error: null },
        ],
        error: null,
        createdAt: '2026-12-04T09:00:00Z',
      },
    ];
    view();
    const row = await screen.findByTestId('social-post-row');
    expect(within(row).getByText('Pubblicato in parte')).toBeVisible();
    expect(within(row).getByText(/Il social ha rifiutato il post/)).toBeVisible();
    expect(within(row).getByRole('link')).toHaveAttribute('href', 'https://facebook.example/post/1');
  });

  it('offers to copy the text when automatic publishing is not configured', async () => {
    status = { configured: false, connected: false, canManage: true, checkedAt: null, accounts: [] };
    view();
    expect(await screen.findByText('Pubblicazione automatica non ancora attiva')).toBeVisible();
    expect(screen.queryByTestId('social-publish')).not.toBeInTheDocument();
  });

  it('opens the link page on the click and sends it to the address of the provider', async () => {
    status = { ...status, connected: false, accounts: [] };
    const popup = { opener: {}, location: { href: '' }, close: vi.fn() };
    const open = vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    vi.mocked(ApiClient.post).mockResolvedValueOnce({ url: 'https://link.example/connect?token=1' });
    view();
    fireEvent.click(await screen.findByTestId('social-connect'));
    expect(open).toHaveBeenCalledWith('about:blank', '_blank');
    expect(popup.opener).toBeNull();
    await waitFor(() => expect(popup.location.href).toBe('https://link.example/connect?token=1'));
    open.mockRestore();
  });
});
