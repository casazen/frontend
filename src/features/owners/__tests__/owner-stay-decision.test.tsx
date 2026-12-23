import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/config';
import { ownerStaysApi } from '@/api/owner-stays.api';
import { OwnerStayDecision } from '../owner-stay-decision';

vi.mock('@/api/owner-stays.api', () => ({ ownerStaysApi: { list: vi.fn(), decide: vi.fn() } }));

const stayOf = (state: string) => [{
  ownerName: 'Proprietario di prova',
  autoApprove: false,
  stay: { id: 'stay-1', propertyId: 'p-1', propertyName: 'Casa di prova', startDate: '2026-12-26', endDate: '2026-12-29', nights: 3, state },
}];

const open = (query: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
    <MemoryRouter initialEntries={[`/app/short-rent/owners${query}`]}><OwnerStayDecision /></MemoryRouter>
  </QueryClientProvider>,
);

describe('OwnerStayDecision', () => {
  beforeEach(() => vi.clearAllMocks());

  it('asks nothing without a stay in the address', () => {
    open('');
    expect(screen.queryByTestId('owner-stay-decision')).not.toBeInTheDocument();
    expect(ownerStaysApi.list).not.toHaveBeenCalled();
  });

  it.each(['approve', 'reject'] as const)('sends the decision of the agency (%s) and closes', async (decision) => {
    vi.mocked(ownerStaysApi.list).mockResolvedValue(stayOf('requested') as never);
    vi.mocked(ownerStaysApi.decide).mockResolvedValue(stayOf('requested')[0] as never);
    open('?stay=stay-1');
    fireEvent.click(await screen.findByTestId(`owner-stay-${decision}`));
    await waitFor(() => expect(screen.queryByTestId('owner-stay-decision')).not.toBeInTheDocument());
    expect(ownerStaysApi.decide).toHaveBeenCalledWith('stay-1', decision);
  });

  it('only sends the dates again when the block was refused', async () => {
    vi.mocked(ownerStaysApi.list).mockResolvedValue(stayOf('sync_failed') as never);
    open('?stay=stay-1');
    expect(await screen.findByTestId('owner-stay-retry-sync')).toBeEnabled();
    expect(screen.queryByTestId('owner-stay-approve')).not.toBeInTheDocument();
  });

  it('keeps the dialog open and says why when the decision fails', async () => {
    vi.mocked(ownerStaysApi.list).mockResolvedValue(stayOf('requested') as never);
    vi.mocked(ownerStaysApi.decide).mockRejectedValue(new Error('offline'));
    open('?stay=stay-1');
    fireEvent.click(await screen.findByTestId('owner-stay-approve'));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByTestId('owner-stay-decision')).toBeInTheDocument();
  });

  it('offers no decision for a stay that is not in the list', async () => {
    vi.mocked(ownerStaysApi.list).mockResolvedValue([]);
    open('?stay=stay-1');
    expect(await screen.findByText("Questa richiesta non c'è più.")).toBeInTheDocument();
    expect(screen.queryByTestId('owner-stay-reject')).not.toBeInTheDocument();
    expect(screen.queryByTestId('owner-stay-approve')).not.toBeInTheDocument();
  });
});
