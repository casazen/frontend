import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { GeneratedContent } from '@/api/marketing-studio.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { ContentStudio } from '../../studio/content-studio';
import { template } from './fixtures';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const asset = (change: Partial<GeneratedContent> = {}): GeneratedContent => ({
  id: 'asset-1',
  subject: 'Vendemmia a Villa Sofia',
  body: 'Ciao! A settembre si raccoglie l’uva.',
  propertyId: 'house',
  segmentId: 'group-1',
  channel: 'email',
  approvedAt: null,
  trackingUrl: null,
  createdAt: '2026-12-01T10:00:00Z',
  keywords: '',
  audience: '',
  budget: '',
  revision: 2,
  content: { headline: 'Vendemmia', preheader: '', body: 'Ciao! A settembre si raccoglie l’uva.', hashtags: [], callToAction: 'Prenota', mediaUrls: [], html: null },
  ...change,
});

let stored: GeneratedContent;

function view(flags = { ...DEFAULT_FEATURE_FLAGS, marketingContentStudio: true, marketingEmailTemplates: true }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const onSaved = vi.fn();
  render(
    <MemoryRouter>
      <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
        <QueryClientProvider client={client}>
          <ContentStudio assetId="asset-1" propertyName="Villa Sofia" onSaved={onSaved} />
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </MemoryRouter>,
  );
  return onSaved;
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  stored = asset();
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/campaigns/studio/assets') return [stored];
    if (path === '/campaigns/studio/assets/asset-1') return stored;
    if (path === '/campaigns/studio/media') return [];
    if (path === '/campaigns/studio/templates') return { language: 'it', canEdit: false, templates: [template()] };
    if (path === '/campaigns/studio/assets/asset-1/revisions') {
      return [{ number: 3, source: 'template', instruction: null, subject: stored.subject, content: stored.content, createdAt: '2026-12-09T10:00:00Z' }];
    }
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string) => {
    if (path.endsWith('/email-preview') || path.endsWith('/templates/preview')) return { subject: 'Anteprima', preheader: '', html: '<p>anteprima</p>' };
    if (path === '/campaigns/studio/templates/apply') {
      stored = asset({ subject: 'L’autunno a Villa Sofia', revision: 3 });
      return { assetId: 'asset-1', subject: stored.subject, body: stored.body, revision: 3, campaignId: null };
    }
    throw new Error(path);
  });
});

describe('change template in the studio', () => {
  it('replaces the text of the content at its revision and loads the new version', async () => {
    const onSaved = view();
    fireEvent.click(await screen.findByTestId('studio-change-template'));
    fireEvent.click(await screen.findByTestId('template-use-autumn'));
    fireEvent.click(await screen.findByTestId('template-apply-submit'));

    await waitFor(() => expect(screen.getByTestId('studio-subject')).toHaveValue('L’autunno a Villa Sofia'));
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/templates/apply', expect.objectContaining({ template: 'autumn', assetId: 'asset-1', baseRevision: 2 }));
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ revision: 3 }));

    fireEvent.click(screen.getByTestId('studio-section-history'));
    expect(await screen.findByText('Da un modello')).toBeVisible();
  });

  it('waits for unsaved edits before changing the template', async () => {
    view();
    fireEvent.change(await screen.findByTestId('studio-subject'), { target: { value: 'Altro' } });
    expect(screen.getByTestId('studio-change-template')).toBeDisabled();
  });

  it('is not there with the flag off', async () => {
    view({ ...DEFAULT_FEATURE_FLAGS, marketingContentStudio: true });
    expect(await screen.findByTestId('studio-subject')).toBeVisible();
    expect(screen.queryByTestId('studio-change-template')).toBeNull();
  });
});
