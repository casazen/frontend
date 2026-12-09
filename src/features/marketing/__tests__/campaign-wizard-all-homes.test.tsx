import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { useCampaignDraftStore } from '../campaign-draft-store';
import { CampaignWizard } from '../campaign-wizard';
import { apiPropertyId } from '../places/property-scope';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const ALL_HOMES_ON = { ...DEFAULT_FEATURE_FLAGS, marketingAllHomes: true };
let canEdit: boolean | undefined;
let segments: Array<Record<string, unknown>>;
let homes: Array<Record<string, unknown>>;

function view(flags = ALL_HOMES_ON) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
        <QueryClientProvider client={client}>
          <CampaignWizard open onOpenChange={vi.fn()} />
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  canEdit = undefined;
  segments = [];
  homes = [
    { id: 'house', name: 'Villa Sofia', photoUrls: ['https://img.example/villa.jpg'] },
    { id: 'sea', name: 'Casa del Mare', photoUrls: ['https://img.example/mare.jpg'] },
  ];
  useCampaignDraftStore.getState().forget();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/properties') return homes;
    if (path === '/campaigns/segments') return segments;
    if (path === '/campaigns/studio/settings') {
      return {
        voice: '',
        propertyNotes: {},
        propertyUrls: {},
        monthlyEmailLimit: 2,
        loyalStays: 3,
        lostMonths: 24,
        newsletter: { segmentId: null, propertyId: null, cadenceDays: 30, instructions: '', enabled: false },
        ...(canEdit === undefined ? {} : { canEdit }),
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
    if (path === '/campaigns/studio/generate') return { id: 'asset-1', subject: 'Le nostre case', body: 'Scegli la tua casa.' };
    throw new Error(path);
  });
});

describe('campaign wizard for all the homes', () => {
  it('maps the choice to what the API takes', () => {
    expect(apiPropertyId('all')).toBeNull();
    expect(apiPropertyId('')).toBeNull();
    expect(apiPropertyId('house')).toBe('house');
  });

  it('offers «Tutte le case» and writes the content without a home', async () => {
    view();

    fireEvent.click(await screen.findByTestId('campaign-goal-thanks'));
    const all = await screen.findByTestId('campaign-property-all');
    expect(screen.getByRole('radio', { name: /Tutte le case/ })).toBe(all);
    fireEvent.click(all);
    expect(all).toBeChecked();

    const next = await screen.findByTestId('campaign-wizard-next');
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next);
    fireEvent.click(await screen.findByTestId('campaign-generate'));

    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/generate', expect.objectContaining({ propertyId: null, channel: 'email' }), expect.anything()),
    );
  }, 20_000);

  it('offers «Nessuna casa» first even with one home and writes the e-mail about the brand', async () => {
    homes = [homes[0]];
    view();

    fireEvent.click(await screen.findByTestId('campaign-goal-thanks'));
    const none = await screen.findByTestId('campaign-property-brand');
    expect(screen.getAllByRole('radio', { name: /Nessuna casa|Villa Sofia/ })[0]).toBe(none);
    expect(screen.queryByTestId('campaign-property-all')).toBeNull();
    fireEvent.click(none);

    const next = await screen.findByTestId('campaign-wizard-next');
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next);
    fireEvent.click(await screen.findByTestId('campaign-generate'));

    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith(
        '/campaigns/studio/generate',
        expect.objectContaining({ propertyId: null, subjectKind: 'brand', channel: 'email' }),
        expect.anything(),
      ),
    );
  }, 20_000);

  it('hides the option while the flag is off', async () => {
    view(DEFAULT_FEATURE_FLAGS);

    fireEvent.click(await screen.findByTestId('campaign-goal-thanks'));
    expect(await screen.findByTestId('campaign-property-house')).toBeVisible();
    expect(screen.queryByTestId('campaign-property-all')).toBeNull();
  });

  it('hides the option from who cannot manage the whole organisation', async () => {
    canEdit = false;
    view();

    fireEvent.click(await screen.findByTestId('campaign-goal-thanks'));
    expect(await screen.findByTestId('campaign-property-house')).toBeVisible();
    await waitFor(() => expect(ApiClient.get).toHaveBeenCalledWith('/campaigns/studio/settings'));
    expect(screen.queryByTestId('campaign-property-all')).toBeNull();
    expect(screen.queryByTestId('campaign-property-brand')).toBeNull();
  });
});
