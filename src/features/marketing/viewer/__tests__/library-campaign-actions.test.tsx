import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { CampaignAssets } from '@/components/campaigns/CampaignAssets';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import type { CampaignStatus } from '@/types/campaign.types';
import { libraryStudioNoticeOf } from '../library-studio-notice';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/features/marketing/studio/content-studio', () => ({
  ContentStudioDialog: ({ assetId, notice }: { assetId: string | null; notice?: string }) =>
    assetId ? (
      <div data-testid="studio-dialog" data-asset={assetId}>
        {notice ? <p data-testid="studio-notice">{notice}</p> : null}
      </div>
    ) : null,
}));

const FLAGS = { ...DEFAULT_FEATURE_FLAGS, marketingCampaignViewer: true, marketingContentStudio: true, crmMarketing: true };
const NOW = Date.parse('2026-12-09T10:00:00Z');

const asset = {
  id: 'a1',
  propertyId: null,
  segmentId: 's1',
  channel: 'email',
  subject: 'Autunno in villa',
  body: 'Il camino è acceso',
  approvedAt: null,
  trackingUrl: null,
  createdAt: '2026-11-02T10:00:00Z',
  campaignId: 'c1',
  keywords: '',
  audience: '',
  budget: '',
  revision: 2,
  content: { headline: 'Autunno', preheader: '', body: 'Il camino è acceso', hashtags: [], callToAction: 'Prenota', mediaUrls: [], html: null },
};

function serve(status: CampaignStatus, scheduledAt: string | null = null) {
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/campaigns/studio/assets') return [asset];
    if (path === '/campaigns/c1') return { id: 'c1', status, scheduledAt, subject: asset.subject, body: '<p>inviata</p>' };
    if (path.startsWith('/properties')) return [];
    throw new Error(`unexpected ${path}`);
  });
}

function view(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <FeatureFlagsContext.Provider value={{ flags: FLAGS, isLoading: false }}>
      <MemoryRouter>
        <QueryClientProvider client={client}>{node}</QueryClientProvider>
      </MemoryRouter>
    </FeatureFlagsContext.Provider>,
  );
}

async function openCard() {
  fireEvent.click(await screen.findByRole('button', { name: /Autunno in villa/ }));
  return screen.getByTestId('content-card');
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});

describe('content in a campaign', () => {
  it('offers «Modifica» first, with the campaign and the copy as secondary actions', async () => {
    serve('Sent');
    view(<CampaignAssets />);
    const card = await openCard();

    const edit = within(card).getByTestId('library-edit-content');
    expect(edit).toHaveTextContent('Modifica');
    expect(within(card).getByTestId('library-open-campaign')).toHaveTextContent('Apri la campagna');
    expect(within(card).getByTestId('library-duplicate-campaign')).toHaveTextContent('Duplica in una nuova campagna');
    expect(within(card).getByRole('button', { name: 'Visualizza rapporto' })).toBeVisible();
    const order = within(card).getAllByRole('button').concat(within(card).getAllByRole('link')).map((node) => node.getAttribute('data-testid'));
    expect(order.indexOf('library-edit-content')).toBeLessThan(order.indexOf('library-duplicate-campaign'));
  });

  it('opens the studio from «Modifica» and warns that the e-mail already sent does not change', async () => {
    serve('Sent');
    view(<CampaignAssets />);
    fireEvent.click(within(await openCard()).getByTestId('library-edit-content'));

    expect(screen.getByTestId('studio-dialog')).toHaveAttribute('data-asset', 'a1');
    expect(await screen.findByTestId('studio-notice')).toHaveTextContent(
      "L'invio di questa campagna è già iniziato o concluso: le e-mail già spedite, i risultati e lo storico restano come sono.",
    );
  });

  it('tells that a scheduled campaign takes the saved changes', async () => {
    serve('Scheduled', '2099-01-01T10:00:00Z');
    view(<CampaignAssets />);
    fireEvent.click(within(await openCard()).getByTestId('library-edit-content'));

    expect(await screen.findByTestId('studio-notice')).toHaveTextContent("le modifiche che salvi entrano nell'e-mail che partirà");
  });

  it('shows no notice for a draft campaign', async () => {
    serve('Draft');
    view(<CampaignAssets />);
    fireEvent.click(within(await openCard()).getByTestId('library-edit-content'));

    await screen.findByTestId('studio-dialog');
    await vi.waitFor(() => expect(ApiClient.get).toHaveBeenCalledWith('/campaigns/c1'));
    expect(screen.queryByTestId('studio-notice')).toBeNull();
  });
});

describe('libraryStudioNoticeOf', () => {
  it.each([
    ['Draft', null, null],
    ['PendingApproval', null, 'pending'],
    ['Approved', null, 'follows'],
    ['Scheduled', '2026-12-09T12:00:00Z', 'follows'],
    ['Scheduled', '2026-12-09T10:00:30Z', 'sent'],
    ['Sending', '2026-12-09T09:00:00Z', 'sent'],
    ['Sent', null, 'sent'],
    ['Failed', null, 'sent'],
  ] as const)('%s at %s gives %s', (status, scheduledAt, expected) => {
    expect(libraryStudioNoticeOf({ status, scheduledAt }, NOW)).toBe(expected);
  });
});
