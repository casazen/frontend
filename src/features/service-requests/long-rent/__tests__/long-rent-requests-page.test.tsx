import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { useAllLongRentServiceRequests } from '@/queries/use-service-requests';
import { LongRentRequestsPage } from '../long-rent-requests-page';

vi.mock('@/queries/use-service-requests', async (original) => ({
  ...(await original<typeof import('@/queries/use-service-requests')>()),
  useAllLongRentServiceRequests: vi.fn(),
}));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => false }) }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: {} }) }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: () => null }));

const reads = vi.mocked(useAllLongRentServiceRequests);

function Address() {
  return <output data-testid="address">{useLocation().search}</output>;
}

beforeEach(() => {
  reads.mockReset();
  reads.mockReturnValue({ data: [], isLoading: false, isError: false, error: null, refetch: vi.fn() } as unknown as ReturnType<typeof useAllLongRentServiceRequests>);
});

it('keeps the three views in the single row of filters and in the address', () => {
  render(
    <MemoryRouter initialEntries={['/?page=2']}>
      <LongRentRequestsPage />
      <Address />
    </MemoryRouter>,
  );
  const pills = within(screen.getByTestId('list-chips'));
  expect(pills.getByTestId('long-rent-requests-tab-open')).toHaveAttribute('aria-pressed', 'true');
  const openView = reads.mock.lastCall;

  fireEvent.click(pills.getByTestId('long-rent-requests-tab-closed'));
  expect(screen.getByTestId('address')).toHaveTextContent('?tab=closed');
  expect(pills.getByTestId('long-rent-requests-tab-closed')).toHaveAttribute('aria-pressed', 'true');
  expect(reads.mock.lastCall).not.toEqual(openView);

  fireEvent.click(pills.getByTestId('long-rent-requests-tab-open'));
  expect(screen.getByTestId('address')).toBeEmptyDOMElement();
});
