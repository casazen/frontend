import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { bookingLabelsApi } from '@/api/booking-labels.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import '@/i18n/config';
import { BookingLabelsRow } from '../components/booking-labels-menu';

vi.mock('@/api/booking-labels.api', () => ({ bookingLabelsApi: { list: vi.fn(), ofBooking: vi.fn(), assign: vi.fn() } }));

const REGULAR = { id: 'l1', name: 'Ospite abituale', color: '#1f4fa8' };
const CALL = { id: 'l2', name: 'Da richiamare', color: '#b45309' };

function show({ bookingLabels = true, canWrite = true } = {}) {
  const workspace = { contexts: [], activeContext: 'short-rent', isReady: true, setActiveContext: vi.fn(), hasPermission: () => true, getDefaultRoute: () => '/' } as unknown as WorkspaceContextValue;
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, bookingLabels }, isLoading: false }}>
          <WorkspaceContext.Provider value={workspace}><BookingLabelsRow bookingId="b1" canWrite={canWrite} /></WorkspaceContext.Provider>
        </FeatureFlagsContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('the labels of a booking', () => {
  afterEach(() => { cleanup(); vi.resetAllMocks(); });

  it('keeps the labels already there when one is added', async () => {
    vi.mocked(bookingLabelsApi.ofBooking).mockResolvedValue([REGULAR]);
    vi.mocked(bookingLabelsApi.list).mockResolvedValue([{ ...REGULAR, bookingCount: 1 }, { ...CALL, bookingCount: 0 }]);
    vi.mocked(bookingLabelsApi.assign).mockResolvedValue([REGULAR, CALL]);
    show();
    fireEvent.click(await screen.findByTestId('booking-labels-open'));
    fireEvent.click(await screen.findByTestId('booking-label-l2'));
    await waitFor(() => expect(bookingLabelsApi.assign).toHaveBeenCalledWith('b1', ['l1', 'l2']));
  });

  it('only shows them to who cannot change the booking', async () => {
    vi.mocked(bookingLabelsApi.ofBooking).mockResolvedValue([REGULAR]);
    show({ canWrite: false });
    expect(await screen.findByText('Ospite abituale')).toBeInTheDocument();
    expect(screen.queryByTestId('booking-labels-open')).not.toBeInTheDocument();
  });

  it('asks nothing to the server while the feature is off', () => {
    const { container } = show({ bookingLabels: false });
    expect(container).toBeEmptyDOMElement();
    expect(bookingLabelsApi.ofBooking).not.toHaveBeenCalled();
  });
});
