import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { campaignsApi } from '@/api/campaigns.api';
import i18n from '@/i18n/config';
import { CampaignAssets } from '../CampaignAssets';
import { marketingStudioApi } from '@/api/marketing-studio.api';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

function view(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('host marketing workflow', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
  });
  it('uses the backend draft, submit and schedule contracts', async () => {
    const draft = { subject: 'Summer', body: 'Come back', segmentId: 'audience', propertyId: 'house' };
    await campaignsApi.createDraft(draft);
    await campaignsApi.submitForApproval({ campaignId: 'campaign' });
    await campaignsApi.scheduleCampaign({ campaignId: 'campaign', scheduledAt: '2027-01-01T10:00:00Z' });
    expect(ApiClient.post).toHaveBeenNthCalledWith(1, '/campaigns', draft);
    expect(ApiClient.post).toHaveBeenNthCalledWith(2, '/campaigns/campaign/submit', {});
    expect(ApiClient.post).toHaveBeenNthCalledWith(3, '/campaigns/campaign/schedule', {
      scheduledAt: '2027-01-01T10:00:00Z',
    });
  });
  it('lets the host copy only the public words of a social content, and only after approval', async () => {
    const draft = {
      id: 'asset',
      channel: 'instagram',
      subject: 'Summer',
      body: 'Come back',
      keywords: '',
      budget: '',
      audience: '',
      approvedAt: null,
      trackingUrl: 'https://example.org/t/id',
    };
    vi.mocked(ApiClient.get)
      .mockResolvedValueOnce([draft])
      .mockResolvedValue([{ ...draft, approvedAt: '2027-01-01' }]);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    view(<CampaignAssets />);
    fireEvent.click(await screen.findByRole('button', { name: /Summer/ }));
    expect(screen.queryByRole('button', { name: 'Copy for publication' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Approve content' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy for publication' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Come back'));
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/assets/asset/approve', {});
  });
  it('copies the public page of a Facebook post and the labelled fields of an advert, never the internal title or the API address', async () => {
    const common = { keywords: 'villa lucca', budget: '300 euro', audience: 'Families', approvedAt: '2027-01-01', trackingUrl: 'https://api.example.org/api/marketing/visit/x' };
    const content = { headline: 'Autumn in Lucca', preheader: '', body: 'Harvest days', hashtags: [], callToAction: 'Book now', mediaUrls: [], html: null };
    vi.mocked(ApiClient.get).mockResolvedValue([
      { ...common, id: 'post', channel: 'facebook', subject: 'Internal post title', body: 'Harvest days', content, publicUrl: 'https://example.org/villa?utm_source=casazen&utm_campaign=post' },
      { ...common, id: 'ad', channel: 'google-ads', subject: 'Internal ad title', body: 'Harvest days', content, publicUrl: 'https://example.org/villa?utm_source=casazen&utm_campaign=ad' },
    ]);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    view(<CampaignAssets />);
    fireEvent.click(await screen.findByRole('button', { name: /Internal post title/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy for publication' }));
    await waitFor(() =>
      expect(writeText).toHaveBeenLastCalledWith('Autumn in Lucca\n\nHarvest days\n\nBook now\n\nhttps://example.org/villa?utm_source=casazen&utm_campaign=post'),
    );
    fireEvent.click(screen.getByRole('button', { name: /Internal post title/ }));
    fireEvent.click(screen.getByRole('button', { name: /Internal ad title/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy for publication' }));
    await waitFor(() =>
      expect(writeText).toHaveBeenLastCalledWith(
        'Headline: Autumn in Lucca\nText: Harvest days\nCall to action: Book now\nKeywords: villa lucca\nLink: https://example.org/villa?utm_source=casazen&utm_campaign=ad',
      ),
    );
    for (const [text] of writeText.mock.calls) expect(text).not.toMatch(/Internal|api\.example|Families|300 euro/);
  });
  it('drafts an e-mail of the library from its stored content, never from the text cached on the screen', async () => {
    const email = {
      id: 'mail',
      channel: 'email',
      subject: 'Autumn',
      body: 'Come back',
      keywords: '',
      budget: '',
      audience: '',
      approvedAt: null,
      trackingUrl: null,
    };
    vi.mocked(ApiClient.get).mockResolvedValue([email]);
    vi.mocked(ApiClient.post).mockResolvedValue({ id: 'campaign' });
    view(<CampaignAssets />);
    fireEvent.click(await screen.findByRole('button', { name: /Autumn/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/assets/mail/draft', {}));
  });
  it('posts the original import file and the mapped legal-basis evidence as multipart data', async () => {
    const file = new File(['address\na@example.org'], 'guests.csv');
    await marketingStudioApi.importGuests(file, { email: 0 }, 'property', 'consent', 'check-in/v2');
    const [, form, options] = vi.mocked(ApiClient.post).mock.calls[0];
    expect(form).toBeInstanceOf(FormData);
    expect((form as FormData).get('mapping')).toBe('{"email":0}');
    expect((form as FormData).get('source')).toBe('check-in/v2');
    expect((form as FormData).get('basis')).toBe('consent');
    expect((form as FormData).get('file')).toBe(file);
    expect(options?.headers?.['Content-Type']).toBe('multipart/form-data');
  });
});
