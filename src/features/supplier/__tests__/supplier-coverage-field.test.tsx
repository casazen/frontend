import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { SupplierCoverageValue } from '@/lib/supplier-coverage';
import type { Comune } from '@/types/comune.types';
import type { SupplierProfile } from '@/types/supplier';
import { SupplierCoverageField } from '../components/supplier-coverage-field';
import { SupplierProfilePage } from '../supplier-profile-page';

const api = vi.hoisted(() => ({ getStatus: vi.fn(), search: vi.fn(), getByIstatCode: vi.fn() }));
const state = vi.hoisted(() => ({ coverageOn: true, profile: undefined as unknown, updateProfile: vi.fn() }));

vi.mock('@/api/comuni.api', () => ({ COMUNE_SEARCH_MIN_LENGTH: 2, ComuniApi: api }));
vi.mock('@/hooks/use-feature-flags', () => ({
  useFeatureFlags: () => ({ flags: { supplierCoverageAreas: state.coverageOn }, isLoading: false }),
}));
vi.mock('@/queries/supplier/use-profile', () => ({
  useSupplierProfile: () => ({ data: state.profile, isLoading: false }),
  useSupplierActivation: () => ({ data: undefined, isPending: false }),
  useUpdateSupplierProfile: () => ({ mutateAsync: state.updateProfile, isPending: false }),
  useUploadSupplierPhotos: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/queries/supplier/use-calendar', () => ({
  useSupplierHours: () => ({ data: undefined, isLoading: false, isError: false }),
  useSaveSupplierHours: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/queries/use-service-categories', () => ({ useServiceCategories: () => ({ data: undefined }) }));
vi.mock('@/features/service-requests/components/service-category-picker', () => ({ ServiceCategoryPicker: () => null }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const MILANO: Comune = {
  istatCode: '015146',
  cadastralCode: 'F205',
  name: 'Milano',
  displayName: 'Milano',
  provinceCode: 'MI',
  regionCode: 'LOM',
  regionIstatCode: '03',
  regionName: 'Lombardia',
  isActive: true,
};

const EMPTY: SupplierCoverageValue = { regions: [], radiusAreas: [] };

function Harness({ initial, onValue }: { initial: SupplierCoverageValue; onValue: (v: SupplierCoverageValue) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <SupplierCoverageField
      id="coverage"
      value={value}
      onChange={(next) => {
        setValue(next);
        onValue(next);
      }}
    />
  );
}

function withProviders(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>{node}</MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

function renderField(initial: SupplierCoverageValue = EMPTY) {
  const onValue = vi.fn();
  withProviders(<Harness initial={initial} onValue={onValue} />);
  return onValue;
}

function profile(patch: Partial<SupplierProfile> = {}): SupplierProfile {
  return {
    orgId: 'org-1',
    status: 'Active',
    legalName: 'Pulizie Toscane',
    vatNumber: 'IT01234567890',
    phone: '+390551234567',
    email: 'pulizie@example.com',
    categories: [],
    comuni: [],
    comuneIstatCodes: [],
    operatingComuni: [],
    coverage: {
      regions: [{ istatCode: '09', code: 'TOS', name: 'Toscana' }],
      radiusAreas: [{ comuneIstatCode: '015146', comuneName: 'Milano', provinceCode: 'MI', radiusKm: 20 }],
    },
    bio: '',
    photoUrls: [],
    ...patch,
  };
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  api.getStatus.mockResolvedValue({ datasetAvailable: true });
  api.search.mockResolvedValue({ datasetAvailable: true, items: [] });
  state.coverageOn = true;
  state.profile = profile();
  state.updateProfile.mockResolvedValue(profile());
});

describe('SupplierCoverageField', () => {
  it('adds the whole of Toscana and removes it again', async () => {
    const onValue = renderField();

    fireEvent.change(screen.getByTestId('supplier-coverage-region'), { target: { value: '09' } });

    expect(onValue).toHaveBeenLastCalledWith({ regions: ['09'], radiusAreas: [] });
    expect(await screen.findByTestId('supplier-coverage-region-09')).toHaveTextContent('Toscana (tutta la regione)');

    fireEvent.click(screen.getByRole('button', { name: 'Rimuovi Toscana (tutta la regione)' }));
    expect(onValue).toHaveBeenLastCalledWith(EMPTY);
  });

  it('adds a zone of 20 km around Milano', async () => {
    api.search.mockResolvedValue({ datasetAvailable: true, items: [MILANO] });
    const onValue = renderField();

    fireEvent.change(await screen.findByRole('combobox', { name: 'Comune di partenza' }), { target: { value: 'mila' } });
    fireEvent.mouseDown(await screen.findByTestId('comune-option-015146'));
    expect(screen.getByTestId('supplier-coverage-km')).toHaveValue(20);
    fireEvent.click(screen.getByTestId('supplier-coverage-add-radius'));

    expect(onValue).toHaveBeenLastCalledWith({ regions: [], radiusAreas: [{ comuneIstatCode: '015146', radiusKm: 20 }] });
    expect(await screen.findByTestId('supplier-coverage-radius-015146')).toHaveTextContent('Entro 20 km da Milano (MI)');
  });

  it('does not add a zone with a distance out of range', async () => {
    api.search.mockResolvedValue({ datasetAvailable: true, items: [MILANO] });
    const onValue = renderField();

    fireEvent.change(await screen.findByRole('combobox', { name: 'Comune di partenza' }), { target: { value: 'mila' } });
    fireEvent.mouseDown(await screen.findByTestId('comune-option-015146'));
    fireEvent.change(screen.getByTestId('supplier-coverage-km'), { target: { value: '0' } });

    expect(screen.getByRole('alert')).toHaveTextContent('tra 1 e 200');
    expect(screen.getByTestId('supplier-coverage-add-radius')).toBeDisabled();
    expect(onValue).not.toHaveBeenCalled();
  });
});

describe('SupplierProfilePage coverage', () => {
  it('enables cleaning in both currencies without changing catalogue prices', async () => {
    withProviders(<SupplierProfilePage />);
    fireEvent.click(await screen.findByRole('checkbox', { name: /EUR e CHF/ }));
    fireEvent.click(screen.getByRole('button', { name: /Salva i dati/ }));
    await waitFor(() => expect(state.updateProfile).toHaveBeenCalledTimes(1));
    expect(state.updateProfile.mock.calls[0][0]).toMatchObject({ acceptsEurAndChfCleaning: true });
    expect(state.updateProfile.mock.calls[0][0]).not.toHaveProperty('currency');
  });

  it('with the flag on shows the regions and radii of the profile and saves them', async () => {
    withProviders(<SupplierProfilePage />);

    expect(await screen.findByTestId('supplier-coverage-region-09')).toHaveTextContent('Toscana (tutta la regione)');
    expect(screen.getByTestId('supplier-coverage-radius-015146')).toHaveTextContent('Entro 20 km da Milano (MI)');
    fireEvent.click(screen.getByRole('button', { name: /Salva i dati/ }));

    await waitFor(() => expect(state.updateProfile).toHaveBeenCalledTimes(1));
    expect(state.updateProfile.mock.calls[0][0]).toMatchObject({
      coverageRegions: ['09'],
      coverageRadiusAreas: [{ comuneIstatCode: '015146', radiusKm: 20 }],
    });
  });

  it('with the flag off has no coverage field and sends no regions or radii', async () => {
    state.coverageOn = false;
    withProviders(<SupplierProfilePage />);

    fireEvent.click(await screen.findByRole('button', { name: /Salva i dati/ }));

    await waitFor(() => expect(state.updateProfile).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('supplier-coverage-field')).not.toBeInTheDocument();
    const payload = state.updateProfile.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty('coverageRegions');
    expect(payload).not.toHaveProperty('coverageRadiusAreas');
  });
});
