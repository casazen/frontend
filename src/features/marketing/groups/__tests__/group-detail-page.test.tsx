import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { useWorkspace } from '@/hooks/use-workspace';
import i18n from '@/i18n/config';
import { GroupDetailPage } from '../group-detail-page';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, primary, secondary }: { title: string; primary?: { label: string; onClick?: () => void }; secondary?: Array<{ label: string; onClick?: () => void; testId?: string }> }) => (
    <header>
      <h1>{title}</h1>
      {primary ? <button onClick={primary.onClick}>{primary.label}</button> : null}
      {(secondary ?? []).map((item) => (
        <button key={item.label} onClick={item.onClick} data-testid={item.testId}>
          {item.label}
        </button>
      ))}
    </header>
  ),
}));

const families = {
  id: 'families-id',
  name: 'Families with children',
  systemKey: 'families',
  isSystem: true,
  theme: 'trip',
  createdAt: '2026-12-01T10:00:00Z',
  canEdit: false,
  condition: { version: '1.0', groups: [{ operator: 'AND', rules: [{ fieldId: 'tripType', operator: 'in', value: ['family'] }] }] },
};

const preview = {
  count: 1,
  eligible: 1,
  matching: 6,
  consentCollectionActive: true,
  reasons: { reachable: 1, not_confirmed: 2, ota_forward: 1, test_address: 2 },
};

const member = (id: string, reason: string, extra: Record<string, unknown> = {}) => ({
  id,
  displayName: `Guest ${id}`,
  emailMasked: 'g***@example.org',
  audienceReason: reason,
  canRequestConfirmation: false,
  bestEmailContactId: null,
  ...extra,
});

let permissions: string[];
let previewResult: Record<string, unknown>;

function view(flags: Partial<FeatureFlags> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={['/app/short-rent/crm/segments/families-id']}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, crmMarketing: true, marketingAudienceInsights: true, ...flags }, isLoading: false }}>
        <QueryClientProvider client={client}>
          <Routes>
            <Route path="/app/short-rent/crm/segments/:segmentId" element={<GroupDetailPage />} />
          </Routes>
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('en');
  permissions = ['guest.read', 'guest.write', 'marketing.manage'];
  previewResult = preview;
  vi.mocked(useWorkspace).mockImplementation(() => ({ hasPermission: (_area: string, permission: string) => permissions.includes(permission) }) as never);
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/campaigns/segments/families-id') return families;
    if (path === '/campaigns/segments/families-id/preview') return previewResult;
    if (path === '/properties') return [];
    if (path === '/campaigns/segments') return [families];
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
    if (path === '/crm/guests/search') {
      const reason = (data as { audienceReason?: string }).audienceReason;
      const items = [
        member('anna', 'not_confirmed', { canRequestConfirmation: true, bestEmailContactId: 'contact-anna' }),
        member('demo', 'test_address'),
      ].filter((item) => !reason || item.audienceReason === reason);
      return { items, totalCount: items.length, page: 1, pageSize: 20 };
    }
    if (path === '/crm/contacts/contact-anna/send-confirmation') return { sent: true };
    if (path === '/campaigns/segments/families-id/request-confirmations') return { queued: 2, remaining: 0 };
    throw new Error(path);
  });
});

describe('group detail', () => {
  it('explains why the guests are not reached, test addresses included, and lists the members with their reason', async () => {
    view();

    expect(await screen.findByRole('heading', { name: 'Families with children' })).toBeVisible();
    expect(screen.getByText('Travel as a family with children')).toBeVisible();
    expect(await screen.findByTestId('group-detail-summary')).toHaveTextContent('1 reachable guest of 6');
    expect(screen.getByTestId('group-reach-bar')).toBeVisible();
    expect(within(screen.getByTestId('group-reason-test_address')).getByText('Test addresses')).toBeVisible();
    expect(within(screen.getByTestId('group-reason-test_address')).getByText('2 guests')).toBeVisible();
    expect(within(screen.getByTestId('group-reason-ota_forward')).getByRole('link', { name: 'Ask for consent at check-in and on the guest page' })).toHaveAttribute(
      'href',
      '/app/short-rent/settings/guest-portal',
    );
    expect(screen.queryByTestId('group-consent-off')).toBeNull();

    const rows = await screen.findAllByTestId('group-member');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('To confirm')).toBeVisible();
    expect(within(rows[1]).getByText('Test addresses')).toBeVisible();
    expect(within(rows[1]).queryByTestId('group-member-confirm')).toBeNull();
    expect(ApiClient.post).toHaveBeenCalledWith('/crm/guests/search', expect.objectContaining({ segmentId: 'families-id', page: 1 }), { read: true });
  });

  it('narrows the members to one reason and asks one guest to confirm', async () => {
    view();

    fireEvent.click(await screen.findByTestId('group-reason-members-not_confirmed'));
    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith('/crm/guests/search', expect.objectContaining({ audienceReason: 'not_confirmed' }), { read: true }),
    );
    await waitFor(() => expect(screen.getAllByTestId('group-member')).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: 'Send Guest anna the request to confirm the e-mail' }));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/crm/contacts/contact-anna/send-confirmation'));
    expect(screen.queryByTestId('group-confirm-all')).toBeNull();
  });

  it('offers the bulk confirmation only with its flag and the permission to write to guests', async () => {
    view({ marketingImportConfirmation: true });

    fireEvent.click(await screen.findByTestId('group-confirm-all'));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/segments/families-id/request-confirmations'));
  });

  it('says when consent collection is not configured and shows counts only without the permission to read guests', async () => {
    permissions = ['marketing.manage'];
    previewResult = { ...preview, consentCollectionActive: false };
    view({ marketingImportConfirmation: true });

    expect(await screen.findByTestId('group-consent-off')).toHaveTextContent('Consent collection is not active yet');
    expect(screen.getByTestId('group-members-counts-only')).toBeVisible();
    expect(screen.queryByTestId('group-confirm-all')).toBeNull();
    expect(ApiClient.post).not.toHaveBeenCalledWith('/crm/guests/search', expect.anything(), expect.anything());
  });

  it('duplicates an automatic group into a new group of the host', async () => {
    view();

    fireEvent.click(await screen.findByTestId('group-detail-duplicate'));
    const wizard = await screen.findByTestId('segment-wizard');
    expect(within(wizard).getByText('Travel as a family with children')).toBeVisible();
  });
});
