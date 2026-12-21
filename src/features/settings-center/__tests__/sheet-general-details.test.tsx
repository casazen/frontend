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
const apiGet = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ ApiClient: { get: apiGet } }));
vi.mock('@/queries/use-properties', () => ({ useUpdateProperty: () => ({ mutateAsync, mutate: vi.fn(), isPending: false }) }));
vi.mock('@/queries/use-property-sheet', () => ({
  usePropertyGroups: () => ({ data: [] }),
  useSavePlannerIdentity: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const property = {
  id: 'p1', name: 'Villa Test', address: 'Via delle Prove 1', postalCode: '00100', city: 'Roma', country: 'IT', maxGuests: 5, currency: 'EUR',
  cinCode: '', timezone: 'Europe/Rome', isActive: true, isPaused: false, complianceStatus: 'Compliant', accommodationType: 'Apartment',
  standardOccupancy: 4, minimumOccupancy: 2,
  lateArrivalSupplement: { id: 'x1', name: 'Arrivo tardi TEST', price: 20, currency: 'EUR', pricing: 'Fixed', appliesAfter: '20:00:00' },
} as unknown as Property;

const workspace: WorkspaceContextValue = {
  contexts: [{ contextKey: 'short-rent', roleKey: 'property_owner', displayName: 'short-rent', permissions: ['property.write'], defaultRoute: '/app/short-rent' }],
  activeContext: 'short-rent',
  isReady: true,
  setActiveContext: () => undefined,
  hasPermission: (_context, permission) => permission === 'property.write',
  getDefaultRoute: (key) => `/app/${key}`,
};

const TIMES = {
  checkInFrom: { value: '15:00:00', source: 'Agency' as const },
  checkInTo: { value: '20:00:00', source: 'Property' as const },
  checkOutBy: { value: '10:00:00', source: 'Agency' as const },
};

function renderSection(details: boolean, value: Property = property) {
  return render(
    <WorkspaceContext.Provider value={workspace}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, propertyGeneralDetails: details }, isLoading: false }}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <MemoryRouter>
            <SheetDirtyProvider><SheetGeneralSection property={value} times={TIMES} /></SheetDirtyProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </WorkspaceContext.Provider>,
  );
}

function refused(code: string) {
  const headers = new AxiosHeaders();
  return new AxiosError('Unprocessable', '422', { headers }, undefined, {
    status: 422, statusText: 'Unprocessable Entity', headers: {}, config: { headers }, data: { code, detail: 'refused' },
  });
}

const save = () => fireEvent.click(screen.getByRole('button', { name: i18n.t('propertySheet.save.save') }));

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

beforeEach(() => {
  mutateAsync.mockReset().mockResolvedValue(undefined);
  apiGet.mockReset().mockResolvedValue([
    { id: 'x1', name: 'Arrivo tardi TEST', price: 20, published: true },
    { id: 'x2', name: 'Arrivo dopo mezzanotte TEST', price: 35, published: true },
    { id: 'x3', name: 'Colazione TEST', price: 12, published: false },
  ]);
});

describe('SheetGeneralSection with propertyGeneralDetails', () => {
  it('keeps the sheet of before with the flag off', () => {
    renderSection(false);
    expect(screen.queryByTestId('sheet-regional-code')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sheet-occupancy')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sheet-late-arrival')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sheet-late-supplement')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Numero massimo di ospiti')).toHaveValue(5);
    expect(apiGet).not.toHaveBeenCalled();
  });

  it('shows the regional code, the occupancy, the late arrival and the supplements offered on the property', async () => {
    renderSection(true);
    expect(screen.getByText('Il CIN non si ricava mai dal codice regionale.')).toBeInTheDocument();
    expect(screen.getByLabelText('Occupazione standard')).toHaveValue(4);
    expect(screen.getByLabelText('Minima')).toHaveValue(2);
    expect(screen.getByLabelText('Massima')).toHaveValue(5);
    expect(screen.getByTestId('sheet-late-arrival')).toHaveTextContent('Arrivo tardi fino alle');
    const supplement = screen.getByTestId('sheet-late-supplement');
    expect(await within(supplement).findByRole('option', { name: /^Arrivo dopo mezzanotte TEST · 35,00\s€$/ })).toBeInTheDocument();
    expect(within(supplement).queryByRole('option', { name: /Colazione/ })).not.toBeInTheDocument();
    expect(supplement).toHaveTextContent(/20,00\s€ dopo le 20:00\./);
    expect(within(supplement).getByRole('link', { name: 'Configura in Impostazioni' })).toHaveAttribute('href', '/app/settings/guests/extras?propertyId=p1');
    expect(apiGet).toHaveBeenCalledWith('/properties/p1/guest-host-extras');
  });

  it('saves only the changed details, the regional code normalized', async () => {
    renderSection(true);
    fireEvent.change(screen.getByTestId('sheet-regional-code'), { target: { value: ' cir 013250-cnI-00001 ' } });
    fireEvent.change(screen.getByLabelText('Occupazione standard'), { target: { value: '3' } });
    const supplement = screen.getByTestId('sheet-late-supplement');
    await within(supplement).findByRole('option', { name: /mezzanotte/ });
    fireEvent.change(within(supplement).getByRole('combobox'), { target: { value: 'x2' } });
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Codice regionale, Occupazione standard, Supplemento per arrivo tardi');
    save();
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({
      id: 'p1',
      data: { regionalCode: 'CIR013250-CNI-00001', standardOccupancy: 3, lateArrivalSupplementId: 'x2' },
    }));
  });

  it('customizes the late arrival and refuses one not after the latest check-in', async () => {
    renderSection(true);
    const late = screen.getByTestId('sheet-late-arrival');
    fireEvent.click(within(late).getByRole('button', { name: i18n.t('propertySheet.general.customize') }));
    fireEvent.change(within(late).getByLabelText('Arrivo tardi fino alle'), { target: { value: '19:00' } });
    save();
    expect(await within(late).findByText(i18n.t('propertySheet.general.errors.lateArrival'))).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
    fireEvent.change(within(late).getByLabelText('Arrivo tardi fino alle'), { target: { value: '22:30' } });
    save();
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ id: 'p1', data: { lateArrivalUntil: '22:30' } }));
  });

  it('shows the late arrival of the agency when the property has none of its own', () => {
    renderSection(true, { ...property, lateArrivalEffective: { value: '22:00:00', source: 'Agency' } } as Property);
    expect(within(screen.getByTestId('sheet-late-arrival')).getByTestId('inherited-time-value')).toHaveTextContent("22:00 (predefinito dell'agenzia)");
  });

  it('refuses a minimum above the standard occupancy without calling the API', async () => {
    renderSection(true);
    fireEvent.change(screen.getByLabelText('Minima'), { target: { value: '5' } });
    save();
    expect(await screen.findByText(i18n.t('propertySheet.general.errors.minimumOccupancy'))).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('shows a refusal of the server next to its field', async () => {
    mutateAsync.mockRejectedValueOnce(refused('property_standard_occupancy_invalid'));
    renderSection(true);
    fireEvent.change(screen.getByLabelText('Occupazione standard'), { target: { value: '5' } });
    save();
    const field = screen.getByLabelText('Occupazione standard');
    await waitFor(() => expect(field).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByText(i18n.t('propertySheet.general.errors.standardOccupancy'))).toBeInTheDocument();
  });

  it('shows the refusal of the supplement next to the supplement', async () => {
    mutateAsync.mockRejectedValueOnce(refused('property_late_arrival_supplement_invalid'));
    renderSection(true);
    const supplement = screen.getByTestId('sheet-late-supplement');
    await within(supplement).findByRole('option', { name: /mezzanotte/ });
    fireEvent.change(within(supplement).getByRole('combobox'), { target: { value: 'x2' } });
    save();
    expect(await within(supplement).findByText(i18n.t('propertySheet.general.errors.lateSupplement'))).toBeInTheDocument();
  });
});
