import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { expectNoAxeViolations } from '@/test/axe';
import type { ServiceRequest } from '@/types/service-request';
import { InterventionRatingSection } from '../intervention-rating';

const api = vi.hoisted(() => ({ rateServiceRequestSupplier: vi.fn() }));
vi.mock('@/api/service-requests.api', async (original) => ({
  ...(await original<typeof import('@/api/service-requests.api')>()),
  ...api,
}));

const REQUEST = { id: 'sr-1', supplierName: 'Pulizie Test Srl', status: 'Completato', hostRating: null } as ServiceRequest;

function renderSection(overrides: Partial<ServiceRequest> = {}, { flag = true, canRate = true } = {}) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const view = render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, supplierRatings: flag }, isLoading: false }}>
      <QueryClientProvider client={client}>
        <InterventionRatingSection request={{ ...REQUEST, ...overrides }} canRate={canRate} />
      </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
  return { ...view, invalidate };
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
beforeEach(() => {
  api.rateServiceRequestSupplier.mockReset();
});
afterEach(cleanup);

describe('InterventionRatingSection', () => {
  it('is there only with the flag, on a finished job, for who can request', () => {
    renderSection({}, { flag: false });
    renderSection({}, { canRate: false });
    renderSection({ status: 'InCorso' });
    expect(screen.queryByTestId('intervention-rating')).not.toBeInTheDocument();

    renderSection({ status: 'Pagato' });
    expect(screen.getByTestId('intervention-rating')).toHaveTextContent("Com'è andata?");
  });

  it('sends the chosen star and refreshes the suppliers', async () => {
    api.rateServiceRequestSupplier.mockResolvedValue({ ...REQUEST, hostRating: 4 });
    const { container, invalidate } = renderSection();
    expect(screen.getByRole('group', { name: 'Dai un voto a Pulizie Test Srl per questo lavoro.' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: '4 stelle su 5' }));

    await waitFor(() => expect(api.rateServiceRequestSupplier).toHaveBeenCalledWith('sr-1', 4));
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['suppliers'] }));
    await expectNoAxeViolations(container);
  });

  it('shows the vote already given and, after an error, goes back to it', async () => {
    api.rateServiceRequestSupplier.mockRejectedValue(new Error('offline'));
    renderSection({ hostRating: 5 });
    expect(screen.getByRole('radio', { name: '5 stelle su 5' })).toBeChecked();

    fireEvent.click(screen.getByRole('radio', { name: '2 stelle su 5' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '5 stelle su 5' })).toBeChecked();
  });
});
