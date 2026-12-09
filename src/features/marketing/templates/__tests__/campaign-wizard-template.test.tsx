import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { useCampaignDraftStore } from '../../campaign-draft-store';
import { CampaignWizard } from '../../campaign-wizard';
import { comeback, template } from './fixtures';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const FLAGS = { ...DEFAULT_FEATURE_FLAGS, marketingContentStudio: true, marketingEmailTemplates: true, marketingAudienceInsights: true };

const applied = (id: string, subject: string) => ({
  id,
  subject,
  body: 'Per te 10% a novembre.',
  propertyId: 'house',
  segmentId: 'sys-returning',
  channel: 'email',
  approvedAt: null,
  trackingUrl: null,
  createdAt: '2026-12-09T10:00:00Z',
  keywords: '',
  audience: '',
  budget: '',
  revision: 1,
  content: { headline: 'Ci manchi', preheader: '', body: 'Per te 10% a novembre.', hashtags: [], callToAction: 'Prenota', mediaUrls: [], html: null },
});

let assets: ReturnType<typeof applied>[];

function view(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <FeatureFlagsContext.Provider value={{ flags: FLAGS, isLoading: false }}>
        <QueryClientProvider client={client}>{node}</QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </MemoryRouter>,
  );
}

async function readyNext() {
  const button = await screen.findByTestId('campaign-wizard-next');
  await waitFor(() => expect(button).toBeEnabled());
  return button;
}

beforeEach(async () => {
  vi.resetAllMocks();
  assets = [];
  useCampaignDraftStore.getState().forget();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/properties') return [{ id: 'house', name: 'Villa Sofia', photoUrls: [] }];
    if (path === '/campaigns/segments') {
      return [
        { id: 'sys-lost', name: 'Ospiti persi', systemKey: 'lost', isSystem: true, theme: 'moment', condition: { groups: [] }, createdAt: '2026-11-01T10:00:00Z' },
        { id: 'sys-returning', name: 'Ospiti che tornano', systemKey: 'returning', isSystem: true, theme: 'trip', condition: { groups: [] }, createdAt: '2026-11-01T10:00:00Z' },
      ];
    }
    if (path === '/campaigns/studio/templates') return { language: 'it', canEdit: false, templates: [template(), comeback] };
    if (path === '/campaigns/studio/assets') return assets;
    if (path === '/campaigns/studio/media') return [];
    if (path === '/campaigns/studio/settings') return { monthlyEmailLimit: 2 };
    if (path.endsWith('/preview')) return { count: 12 };
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
    if (path.endsWith('/preview')) return { count: 12, subject: 'Anteprima', preheader: '', html: '<p>anteprima</p>' };
    if (path.endsWith('/email-preview')) return { subject: 'Anteprima', preheader: '', html: '<p>anteprima</p>' };
    if (path === '/campaigns/studio/templates/apply') {
      const request = data as { template: string };
      const asset = applied(request.template === 'blank' ? 'asset-blank' : 'asset-9', request.template === 'blank' ? 'Un messaggio da Villa Sofia' : 'Uno sconto del 10%');
      assets = [asset];
      return { assetId: asset.id, subject: asset.subject, body: asset.body, revision: 1, campaignId: null };
    }
    throw new Error(path);
  });
});

describe('campaign wizard with templates', () => {
  it('starts from a template: proposes its system group, asks its details and opens the content in the studio', async () => {
    view(<CampaignWizard open onOpenChange={() => undefined} initialTemplate={template({ inputs: ['discount'] })} />);

    fireEvent.click(await readyNext());
    expect(await screen.findByTestId('template-apply')).toBeVisible();
    expect(screen.getByTestId('template-apply-submit')).toBeDisabled();
    fireEvent.change(screen.getByTestId('template-input-discount'), { target: { value: '10%' } });
    fireEvent.click(screen.getByTestId('template-apply-submit'));

    expect(await screen.findByTestId('content-studio')).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith(
      '/campaigns/studio/templates/apply',
      expect.objectContaining({ template: 'autumn', propertyId: 'house', segmentId: 'sys-returning', variables: { discount: '10%' } }),
    );
    expect(await screen.findByDisplayValue('Uno sconto del 10%')).toBeVisible();
    expect(await readyNext()).toBeEnabled();
  }, 20_000);

  it('offers the gallery in the message step, with the templates of the goal first', async () => {
    view(<CampaignWizard open onOpenChange={() => undefined} initialGoalId="comeback" />);
    fireEvent.click(await readyNext());
    fireEvent.click(await screen.findByTestId('campaign-from-template'));
    const cards = await screen.findAllByTestId(/^template-card-/);
    expect(cards[0]).toHaveAttribute('data-testid', 'template-card-comeback-discount');
    fireEvent.click(screen.getByTestId('template-use-autumn'));
    expect(await screen.findByTestId('template-apply')).toBeVisible();
    fireEvent.click(screen.getByTestId('template-back'));
    expect(await screen.findByTestId('template-gallery')).toBeVisible();
  }, 20_000);

  it('starts the hand-written text from the blank template, so it is a studio content', async () => {
    view(<CampaignWizard open onOpenChange={() => undefined} initialGoalId="comeback" />);
    fireEvent.click(await readyNext());
    fireEvent.click(await screen.findByTestId('campaign-manual'));
    expect(await screen.findByTestId('content-studio')).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/templates/apply', expect.objectContaining({ template: 'blank', language: 'it', segmentId: 'sys-lost' }));
    expect(screen.queryByTestId('campaign-subject')).toBeNull();
  }, 20_000);
});
