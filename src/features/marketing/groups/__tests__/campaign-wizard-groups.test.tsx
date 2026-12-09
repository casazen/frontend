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

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const condition = (fieldId: string, value: unknown) => ({ version: '1.0', groups: [{ operator: 'AND', rules: [{ fieldId, operator: 'in', value }] }] });
const recent = { id: 'recent-id', name: 'Guests of the last 60 days', systemKey: 'recent60', isSystem: true, theme: 'moment', createdAt: '2026-12-01T10:00:00Z', condition: condition('lastStayAt', ['60']) };
const families = { id: 'families-id', name: 'Families with children', systemKey: 'families', isSystem: true, theme: 'trip', createdAt: '2026-12-01T10:00:00Z', condition: condition('tripType', ['family']) };

let previews: Record<string, Record<string, unknown>>;

function view() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, crmMarketing: true, marketingAudienceInsights: true }, isLoading: false }}>
        <QueryClientProvider client={client}>
          <CampaignWizard open onOpenChange={vi.fn()} />
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  useCampaignDraftStore.getState().forget();
  await i18n.changeLanguage('en');
  previews = {
    'recent-id': { count: 4, eligible: 4, matching: 5, reasons: { reachable: 4, no_basis: 1 } },
    'families-id': { count: 0, eligible: 0, matching: 3, reasons: { ota_forward: 2, test_address: 1 } },
  };
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/properties') return [{ id: 'house', name: 'Villa Sofia', photoUrls: [] }];
    if (path === '/campaigns/segments') return [recent, families];
    if (path === '/campaigns/studio/settings') return { monthlyEmailLimit: 2, newsletter: { enabled: false } };
    const id = /^\/campaigns\/segments\/([^/]+)\/preview$/.exec(path)?.[1];
    if (id && previews[id]) return previews[id];
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string) => {
    throw new Error(path);
  });
});

describe('campaign wizard with automatic groups', () => {
  it('picks the automatic group of the goal instead of creating a copy of its rules', async () => {
    view();

    fireEvent.click(await screen.findByTestId('campaign-goal-thanks'));
    expect(await screen.findByTestId('campaign-group-recent-id')).toBeChecked();
    expect(screen.queryByTestId('campaign-recipe-recent')).toBeNull();

    const next = await screen.findByTestId('campaign-wizard-next');
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next);
    await waitFor(() => expect(screen.queryByTestId('campaign-group-recent-id')).toBeNull());
    expect(ApiClient.post).not.toHaveBeenCalledWith('/campaigns/segments', expect.anything());
  });

  it('explains why a chosen group reaches nobody and links to its detail', async () => {
    view();

    fireEvent.click(await screen.findByTestId('campaign-goal-thanks'));
    fireEvent.click(await screen.findByTestId('campaign-theme-trip'));
    fireEvent.click(await screen.findByTestId('campaign-group-families-id'));

    const notice = await screen.findByTestId('campaign-group-unreachable');
    expect(notice).toHaveTextContent('This group reaches nobody for now');
    expect(await screen.findByTestId('campaign-zero-ota_forward')).toHaveTextContent('2 only have the portal’s address');
    expect(screen.getByTestId('campaign-zero-test_address')).toHaveTextContent('1 has a test address');
    expect(screen.getByTestId('campaign-group-detail-link')).toHaveAttribute('href', '/app/short-rent/crm/segments/families-id');
  });
});
