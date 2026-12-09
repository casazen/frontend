import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { SegmentsPage } from '@/pages/SegmentsPage';
import { describeRule } from '../../segment-rules';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

const condition = (fieldId: string, value: unknown, operator = 'in') => ({ version: '1.0', groups: [{ operator: 'AND', rules: [{ fieldId, operator, value }] }] });

const system = [
  { id: 'loyal-id', name: 'Loyal guests', systemKey: 'loyal', isSystem: true, theme: 'moment', canEdit: false, createdAt: '2026-12-01T10:00:00Z', condition: condition('stage', ['loyal']) },
  { id: 'families-id', name: 'Families with children', systemKey: 'families', isSystem: true, theme: 'trip', canEdit: false, createdAt: '2026-12-01T10:00:00Z', condition: condition('tripType', ['family']) },
];
const own = { id: 'mine', name: 'Germans', canEdit: true, createdAt: '2026-11-01T10:00:00Z', condition: condition('country', ['DE']) };

function view(node: ReactNode, insights = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <MemoryRouter>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, crmMarketing: true, marketingAudienceInsights: insights }, isLoading: false }}>
        <QueryClientProvider client={client}>{node}</QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('en');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/campaigns/segments') return [...system, own];
    if (path === '/properties') return [];
    if (path === '/campaigns/segments/families-id/preview') return { count: 0, eligible: 0, matching: 26, reasons: { ota_forward: 24, no_basis: 2 } };
    if (path.endsWith('/preview')) return { count: 3, eligible: 3, matching: 3, reasons: { reachable: 3 } };
    throw new Error(path);
  });
});

describe('groups page with audience insights', () => {
  it('shows the automatic groups by theme and the groups of the host, each card opening its detail', async () => {
    view(<SegmentsPage />);

    const trip = await screen.findByTestId('groups-theme-trip');
    expect(within(trip).getByText('Type of trip')).toBeVisible();
    const families = within(trip).getByTestId('group-card');
    expect(within(families).getByRole('link', { name: 'Open the group “Families with children”' })).toHaveAttribute('href', '/app/short-rent/crm/segments/families-id');
    expect(await within(families).findByTestId('group-card-top-reason')).toHaveTextContent('24 only have the portal’s address');
    expect(within(families).getByText('0 reachable guests of 26')).toBeVisible();
    expect(within(families).queryByTestId('group-edit')).toBeNull();
    expect(within(families).getByTestId('group-duplicate')).toBeVisible();

    const mine = within(screen.getByTestId('groups-own')).getByTestId('group-card');
    expect(within(mine).getByTestId('group-edit')).toBeVisible();
    expect(await within(mine).findByText('Everyone can receive the e-mails.')).toBeVisible();
    expect(screen.queryByTestId('group-recipe-recent')).toBeNull();
  });

  it('duplicates an automatic group into a group of the host named as a copy', async () => {
    view(<SegmentsPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Duplicate the group “Loyal guests” and edit the copy' }));
    const wizard = await screen.findByTestId('segment-wizard');
    fireEvent.click(within(wizard).getByTestId('segment-wizard-next'));
    await waitFor(() => expect(screen.getByLabelText('Name of the group')).toHaveValue('Loyal guests (copy)'));
  });

  it('keeps the old page while the flag is off', async () => {
    vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
      if (path === '/campaigns/segments') return [own];
      if (path === '/properties') return [];
      if (path.endsWith('/preview')) return { count: 3 };
      throw new Error(path);
    });
    vi.mocked(ApiClient.post).mockResolvedValue({ count: 3 });
    view(<SegmentsPage />, false);

    expect(await screen.findByTestId('groups-list')).toBeVisible();
    expect(screen.queryByTestId('groups-system')).toBeNull();
  });
});

describe('rules of the automatic groups', () => {
  const env = { t: i18n.t.bind(i18n), language: 'en', propertyName: () => undefined };

  it('reads every insight field in words', () => {
    expect(describeRule({ fieldId: 'tripType', operator: 'in', value: ['couple', 'withPets'] }, env)).toBe('Travel as a couple and with pets');
    expect(describeRule({ fieldId: 'bookingChannel', operator: 'in', value: ['ota'] }, env)).toBe('Booked on a portal');
    expect(describeRule({ fieldId: 'staySeason', operator: 'notIn', value: ['summer'] }, env)).toBe('Did not stay in summer');
    expect(describeRule({ fieldId: 'spendBand', operator: 'in', value: ['upper'] }, env)).toBe('Spending: the highest among your guests');
    expect(describeRule({ fieldId: 'profileOrigin', operator: 'in', value: ['welcomeLead'] }, env)).toBe('Came from the welcome page');
    expect(describeRule({ fieldId: 'contactState', operator: 'in', value: ['awaitingConfirmation'] }, env)).toBe('E-mail: to confirm');
    expect(describeRule({ fieldId: 'upcomingStay', operator: 'is', value: true }, env)).toBe('Have a stay coming up');
  });
});
