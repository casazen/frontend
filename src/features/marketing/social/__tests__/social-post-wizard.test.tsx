import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { GeneratedContent } from '@/api/marketing-studio.api';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { SocialPostWizard } from '../social-post-wizard';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/queries/use-properties', () => ({
  useProperties: () => ({ data: [{ id: 'p1', name: 'Villa Aurora', photoUrls: [] }], isPending: false, isError: false }),
}));

const generated = (channel: string): GeneratedContent => ({
  id: 'a1',
  subject: 'Titolo interno',
  body: 'Vendemmia in villa',
  propertyId: 'p1',
  segmentId: null,
  channel: channel as GeneratedContent['channel'],
  approvedAt: null,
  trackingUrl: 'https://api.example.org/api/marketing/visit/a1',
  publicUrl: 'https://example.org/villa?utm_source=casazen&utm_campaign=a1',
  createdAt: '2027-09-01T10:00:00Z',
  keywords: '',
  audience: '',
  budget: '',
  revision: 1,
  content: { headline: 'Ottobre tra le vigne', preheader: '', body: 'Vendemmia in villa', hashtags: ['Lucca'], callToAction: '', mediaUrls: [], html: null },
});

function view(flags: Partial<FeatureFlags> = {}, direct = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  if (direct) client.setQueryData(['me'], { workspaceSubscriptionActive: true, commercialEnabledAddons: ['social'] });
  const onOpenChange = vi.fn();
  render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, crmMarketing: true, marketingSocialHub: true, ...flags }, isLoading: false }}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/app/short-rent/crm/campaigns']}>
          <SocialPostWizard open onOpenChange={onOpenChange} />
        </MemoryRouter>
      </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
  return { onOpenChange };
}

let created: GeneratedContent;

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  created = generated('facebook');
  vi.mocked(ApiClient.get).mockImplementation(async (url: string) => {
    if (url === '/campaigns/social')
      return {
        configured: true,
        connected: false,
        canManage: true,
        checkedAt: null,
        accounts: [],
        provider: 'meta',
        platforms: ['facebook', 'instagram'],
        connectMode: 'redirect',
        reconnectRequired: false,
      };
    if (url === '/campaigns/studio/media') return ['https://cdn.example.org/villa/1.jpg'];
    if (url === '/campaigns/studio/settings') return { canEdit: true };
    return [];
  });
  vi.mocked(ApiClient.post).mockImplementation(async (url: string) => {
    if (url === '/campaigns/studio/generate' || url === '/campaigns/studio/social') return created;
    if (url.endsWith('/approve')) return { ...created, approvedAt: '2027-09-02T10:00:00Z' };
    if (url.endsWith('/publish')) return { outcome: 'publishing', post: null, authorizeUrl: null };
    return {};
  });
  vi.mocked(ApiClient.put).mockImplementation(async (_url: string, data: unknown) => ({
    ...created,
    revision: 2,
    content: (data as { content: GeneratedContent['content'] }).content,
  }));
});

async function writeThePost(channel: string) {
  fireEvent.click(await screen.findByTestId(`social-channel-${channel}`));
  fireEvent.click(screen.getByRole('button', { name: 'Continua' }));
  fireEvent.change(await screen.findByTestId('social-wizard-brief'), { target: { value: 'La vendemmia di ottobre' } });
  fireEvent.click(screen.getByRole('button', { name: /Scrivi/ }));
  await screen.findByTestId('social-wizard-preview');
}

describe('social post wizard', () => {
  it('lets a Base workspace write a Facebook post without CRM settings or AI generation', async () => {
    view({ crmMarketing: false, marketingSocialPublishing: true, marketingContentStudio: true }, true);
    expect(screen.queryByTestId('social-channel-linkedin')).toBeNull();
    expect(screen.queryByTestId('social-channel-meta-ads')).toBeNull();
    fireEvent.click(await screen.findByTestId('social-channel-facebook'));
    fireEvent.click(screen.getByRole('button', { name: 'Continua' }));
    fireEvent.change(await screen.findByTestId('social-wizard-brief'), { target: { value: 'Vendemmia in villa' } });
    fireEvent.click(screen.getByRole('button', { name: 'Vai all’anteprima' }));
    await screen.findByTestId('social-wizard-preview');
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/social', expect.objectContaining({ channel: 'facebook', brief: 'Vendemmia in villa' }));
    expect(vi.mocked(ApiClient.post).mock.calls.some(([path]) => path === '/campaigns/studio/generate')).toBe(false);
    expect(vi.mocked(ApiClient.get).mock.calls.some(([path]) => path === '/campaigns/studio/settings')).toBe(false);
  });

  it('writes the post for the chosen home, saves the photos picked and publishes through the studio panel', async () => {
    view({ marketingSocialPublishing: true, marketingContentStudio: true });
    await writeThePost('facebook');
    expect(ApiClient.post).toHaveBeenCalledWith(
      '/campaigns/studio/generate',
      expect.objectContaining({ propertyId: 'p1', channel: 'facebook', brief: 'La vendemmia di ottobre' }),
      expect.anything(),
    );

    const photo = await waitFor(() => {
      const tile = screen.getByTestId('social-wizard-preview').querySelector('button[aria-pressed="false"]');
      expect(tile).not.toBeNull();
      return tile!;
    });
    fireEvent.click(photo);
    fireEvent.click(screen.getByRole('button', { name: 'Continua' }));
    await screen.findByTestId('social-wizard-publish');
    expect(ApiClient.put).toHaveBeenCalledWith(
      '/campaigns/studio/assets/a1/content',
      expect.objectContaining({ content: expect.objectContaining({ mediaUrls: ['https://cdn.example.org/villa/1.jpg'] }), baseRevision: 1 }),
    );

    expect(await screen.findByTestId('publish-platform-facebook')).toBeChecked();
    fireEvent.click(screen.getByTestId('social-publish'));
    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/social/assets/a1/publish', {
        platforms: ['facebook'],
        scheduledAt: null,
        returnPath: '/app/short-rent/crm/social?studio=a1',
      }),
    );
  });

  it('offers «Nessuna casa» first even with one home and writes about the brand, without photos of the home', async () => {
    created = { ...generated('instagram'), propertyId: null, subjectKind: 'brand' };
    view({ marketingAllHomes: true, marketingContentStudio: true });

    const place = await screen.findByRole('group', { name: 'Di quale casa parli?' });
    await waitFor(() => expect(within(place).getAllByRole('radio')).toHaveLength(2));
    const [first, home] = within(place).getAllByRole('radio');
    expect(first).toBe(screen.getByTestId('social-wizard-place-brand'));
    expect(home).toBeChecked();
    fireEvent.click(first);
    expect(first).toBeChecked();

    await writeThePost('instagram');
    expect(ApiClient.post).toHaveBeenCalledWith(
      '/campaigns/studio/generate',
      expect.objectContaining({ propertyId: null, subjectKind: 'brand', channel: 'instagram' }),
      expect.anything(),
    );
    await waitFor(() => expect(ApiClient.get).toHaveBeenCalledWith('/campaigns/studio/media', { subjectKind: 'brand' }));
  });

  it('offers no «Nessuna casa» while the flag is off', async () => {
    view({ marketingContentStudio: true });

    expect(await screen.findByTestId('social-wizard-place-p1')).toBeVisible();
    expect(screen.queryByTestId('social-wizard-place-brand')).toBeNull();
  });

  it('offers an advert as words to copy: approved on copy, labelled lines, never the internal title', async () => {
    created = generated('google-ads');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    view({ marketingSocialPublishing: true });
    await writeThePost('google-ads');
    fireEvent.click(screen.getByRole('button', { name: 'Continua' }));
    fireEvent.click(await screen.findByTestId('social-wizard-copy'));

    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/assets/a1/approve', {});
    const text = writeText.mock.calls[0][0] as string;
    expect(text).toContain('Titolo: Ottobre tra le vigne');
    expect(text).toContain('Link: https://example.org/villa?utm_source=casazen&utm_campaign=a1');
    expect(text).not.toMatch(/Titolo interno|api\.example/);
  });
});
