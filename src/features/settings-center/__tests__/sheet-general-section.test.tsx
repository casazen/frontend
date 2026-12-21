import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import type { Property } from '@/types';
import { SheetGeneralSection } from '../property-sheet/sheet-general-section';
import { SheetDirtyProvider } from '../property-sheet/sheet-dirty';

const mutateAsync = vi.fn().mockResolvedValue(undefined);
vi.mock('@/queries/use-properties', () => ({ useUpdateProperty: () => ({ mutateAsync, mutate: vi.fn(), isPending: false }) }));
vi.mock('@/queries/use-property-sheet', () => ({
  usePropertyGroups: () => ({ data: [] }),
  useSavePlannerIdentity: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const property = {
  id: 'p1', name: 'Villa Test', address: 'Via delle Prove 1', postalCode: '00100', city: 'Roma', country: 'IT', maxGuests: 4, currency: 'EUR',
  cinCode: '', timezone: 'Europe/Rome', isActive: true, isPaused: false, complianceStatus: 'Compliant', accommodationType: 'Apartment',
} as unknown as Property;

const workspace: WorkspaceContextValue = {
  contexts: [{ contextKey: 'short-rent', roleKey: 'property_owner', displayName: 'short-rent', permissions: ['property.write'], defaultRoute: '/app/short-rent' }],
  activeContext: 'short-rent',
  isReady: true,
  setActiveContext: () => undefined,
  hasPermission: (_context, permission) => permission === 'property.write',
  getDefaultRoute: (key) => `/app/${key}`,
};

type Times = NonNullable<Parameters<typeof SheetGeneralSection>[0]['times']>;

const AGENCY_TIMES: Times = {
  checkInFrom: { value: '15:00:00', source: 'Agency' },
  checkInTo: { value: '22:00:00', source: 'Agency' },
  checkOutBy: { value: '10:00:00', source: 'Agency' },
};

function renderSection(times: Times = AGENCY_TIMES) {
  return render(
    <WorkspaceContext.Provider value={workspace}>
      <FeatureFlagsContext.Provider value={{ flags: DEFAULT_FEATURE_FLAGS, isLoading: false }}>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <SheetDirtyProvider><SheetGeneralSection property={property} times={times} /></SheetDirtyProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </WorkspaceContext.Provider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

beforeEach(() => {
  mutateAsync.mockReset().mockResolvedValue(undefined);
});

function windowRefused() {
  const headers = new AxiosHeaders();
  return new AxiosError('Unprocessable', '422', { headers }, undefined, {
    status: 422, statusText: 'Unprocessable Entity', headers: {}, config: { headers },
    data: { code: 'property_check_in_window_invalid', detail: 'refused' },
  });
}

const OWN_WINDOW: Times = {
  ...AGENCY_TIMES,
  checkInFrom: { value: '15:00:00', source: 'Property' },
  checkInTo: { value: '20:00:00', source: 'Property' },
};

describe('SheetGeneralSection: type, state and check-in until', () => {
  it('shows the type, the state and the latest check-in with where it comes from', () => {
    renderSection();
    expect(screen.getByTestId('sheet-accommodation-type')).toHaveValue('Apartment');
    expect(screen.getByText('Stato')).toBeInTheDocument();
    const checkInTo = screen.getByTestId('sheet-check-in-to');
    expect(checkInTo).toHaveTextContent('Check-in fino alle');
    expect(checkInTo).toHaveTextContent('22:00');
    expect(checkInTo).toHaveTextContent(i18n.t('propertySheet.general.agencyValue'));
  });

  it('saves a new type of the property', async () => {
    renderSection();
    fireEvent.change(screen.getByTestId('sheet-accommodation-type'), { target: { value: 'HouseOrVilla' } });
    fireEvent.click(screen.getByRole('button', { name: i18n.t('propertySheet.save.save') }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ id: 'p1', data: { accommodationType: 'HouseOrVilla' } }));
  });

  it('customizes and saves the latest check-in time of the property', async () => {
    renderSection({ ...AGENCY_TIMES, checkInTo: { value: null, source: 'Agency' } });
    const checkInTo = screen.getByTestId('sheet-check-in-to');
    fireEvent.click(within(checkInTo).getByRole('button', { name: i18n.t('propertySheet.general.customize') }));
    fireEvent.change(within(checkInTo).getByLabelText('Check-in fino alle'), { target: { value: '21:30' } });
    fireEvent.click(screen.getByRole('button', { name: i18n.t('propertySheet.save.save') }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ id: 'p1', data: { checkInTo: '21:30' } }));
  });

  it('refuses a latest check-in not after the earliest one without calling the API', async () => {
    renderSection(OWN_WINDOW);
    fireEvent.change(screen.getByLabelText('Check-in fino alle'), { target: { value: '14:00' } });
    fireEvent.click(screen.getByRole('button', { name: i18n.t('propertySheet.save.save') }));
    expect(await within(screen.getByTestId('sheet-check-in-to')).findByText(i18n.t('propertySheet.general.errors.checkInWindow'))).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('shows the refusal of the server next to the latest check-in', async () => {
    mutateAsync.mockRejectedValueOnce(windowRefused());
    renderSection(OWN_WINDOW);
    fireEvent.change(screen.getByLabelText('Check-in fino alle'), { target: { value: '21:00' } });
    fireEvent.click(screen.getByRole('button', { name: i18n.t('propertySheet.save.save') }));
    expect(await within(screen.getByTestId('sheet-check-in-to')).findByText(i18n.t('propertySheet.general.errors.checkInWindow'))).toBeInTheDocument();
  });
});
