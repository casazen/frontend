import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { SegmentsPage } from '@/pages/SegmentsPage';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

const loyal = {
  id: 'audience',
  name: 'Loyal guests',
  createdAt: '2026-11-01T10:00:00Z',
  condition: { version: '1.0', groups: [{ operator: 'AND', rules: [{ fieldId: 'stage', operator: 'in', value: ['loyal'] }] }] },
  campaignCount: 1,
  activeCampaignCount: 1,
  contentCount: 0,
  usedByNewsletter: false,
};
let segments: Array<Record<string, unknown>>;

function view(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('en');
  segments = [loyal];
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/campaigns/segments') return segments;
    if (path === '/properties') return [];
    if (path.endsWith('/preview')) return { count: 5 };
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string) => {
    if (path === '/campaigns/segments/preview') return { count: 5 };
    throw new Error(path);
  });
  vi.mocked(ApiClient.put).mockImplementation(async (_path: string, data?: unknown) => ({ ...loyal, ...(data as object) }));
});

it('edits a group from its card and shows the list with the new name', async () => {
  view(<SegmentsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit the group “Loyal guests”' }));

  const wizard = await screen.findByTestId('segment-wizard');
  expect(within(wizard).getByText('Edit group')).toBeVisible();
  expect(within(wizard).getByText('Guests: loyal')).toBeVisible();

  fireEvent.click(screen.getByTestId('segment-wizard-next'));
  fireEvent.change(await screen.findByLabelText('Name of the group'), { target: { value: 'Best guests' } });
  expect(screen.getByTestId('segment-edit-impact')).toHaveTextContent('1 campaign not yet sent will use the new rules.');
  segments = [{ ...loyal, name: 'Best guests' }];
  fireEvent.click(screen.getByTestId('segment-wizard-next'));

  await waitFor(() => expect(ApiClient.put).toHaveBeenCalledWith('/campaigns/segments/audience', { name: 'Best guests', condition: loyal.condition }));
  expect(await screen.findByText('Group updated')).toBeVisible();
  fireEvent.click(screen.getByTestId('segment-wizard-close'));
  expect(await screen.findByText('Best guests')).toBeVisible();
});

it('offers to change the rules of a group in use instead of deleting it, and opens them', async () => {
  view(<SegmentsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Delete the group “Loyal guests”' }));

  const dialog = await screen.findByTestId('group-delete-dialog');
  expect(within(dialog).getByText('The group “Loyal guests” is in use')).toBeVisible();
  fireEvent.click(within(dialog).getByTestId('group-delete-edit'));

  const wizard = await screen.findByTestId('segment-wizard');
  expect(within(wizard).getByText('Edit group')).toBeVisible();
  expect(screen.queryByTestId('group-delete-dialog')).toBeNull();
  expect(ApiClient.delete).not.toHaveBeenCalled();
});

it('deletes a group nobody uses and shows the empty page', async () => {
  segments = [{ ...loyal, campaignCount: 0, activeCampaignCount: 0 }];
  vi.mocked(ApiClient.delete).mockImplementation(async () => {
    segments = [];
    return undefined;
  });
  view(<SegmentsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Delete the group “Loyal guests”' }));
  fireEvent.click(await screen.findByTestId('group-delete-confirm'));

  await waitFor(() => expect(ApiClient.delete).toHaveBeenCalledWith('/campaigns/segments/audience'));
  expect(await screen.findByTestId('groups-empty')).toBeVisible();
  expect(screen.queryByTestId('group-delete-dialog')).toBeNull();
});
