import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { Comune } from '@/types/comune.types';
import type { SupplierProfile } from '@/types/supplier';
import { SupplierProfilePage } from '../supplier-profile-page';

const api = vi.hoisted(() => ({ getStatus: vi.fn(), search: vi.fn(), getByIstatCode: vi.fn() }));
const supplier = vi.hoisted(() => ({
  profile: undefined as unknown,
  query: undefined as unknown,
  activation: undefined as unknown,
  updateProfile: vi.fn(),
  uploadPhotos: vi.fn(),
}));
const hoursPayload = vi.hoisted(() => ({
  days: [
    { weekday: 'Monday', bands: [{ startMinute: 540, endMinute: 1080 }] },
    { weekday: 'Tuesday', bands: [] },
    { weekday: 'Wednesday', bands: [] },
    { weekday: 'Thursday', bands: [] },
    { weekday: 'Friday', bands: [] },
    { weekday: 'Saturday', bands: [] },
    { weekday: 'Sunday', bands: [] },
  ],
  configuredAt: '2026-10-01T10:00:00Z',
}));

vi.mock('@/api/comuni.api', () => ({ COMUNE_SEARCH_MIN_LENGTH: 2, ComuniApi: api }));
vi.mock('@/queries/supplier/use-profile', () => ({
  useSupplierProfile: () => supplier.query ?? { data: supplier.profile, isLoading: false },
  useSupplierActivation: () => ({ data: supplier.activation, isPending: false }),
  useUpdateSupplierProfile: () => ({ mutateAsync: supplier.updateProfile, isPending: false }),
  useUploadSupplierPhotos: () => ({ mutateAsync: supplier.uploadPhotos, isPending: false })
}));
vi.mock('@/queries/supplier/use-calendar', () => ({
  useSupplierHours: () => ({
    data: hoursPayload,
    isLoading: false,
    isError: false,
  }),
  useSaveSupplierHours: () => ({ mutateAsync: vi.fn(), isPending: false })
}));
vi.mock('@/queries/use-service-categories', () => ({ useServiceCategories: () => ({ data: undefined }) }));
vi.mock('@/features/service-requests/components/service-category-picker', () => ({
  ServiceCategoryPicker: () => null,
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, media }: { title: string; media?: ReactNode }) => (
    <div data-testid="page-header">
      {media}
      <h1>{title}</h1>
    </div>
  ),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const COMO: Comune = {
  istatCode: '013075',
  cadastralCode: 'C933',
  name: 'Como',
  displayName: 'Como',
  provinceCode: 'CO',
  regionCode: 'LOM',
  regionIstatCode: '03',
  regionName: 'Lombardia',
  isActive: true,
};

function profile(patch: Partial<SupplierProfile> = {}): SupplierProfile {
  return {
    orgId: 'org-1',
    status: 'Active',
    legalName: 'Idraulica Rossi',
    vatNumber: 'IT01234567890',
    phone: '+390312345678',
    email: 'rossi@example.com',
    categories: [],
    comuni: ['Roma'],
    comuneIstatCodes: ['013075'],
    operatingComuni: [COMO],
    bio: '',
    photoUrls: [],
    ...patch,
  };
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <SupplierProfilePage />
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  api.getStatus.mockResolvedValue({ datasetAvailable: true });
  api.search.mockResolvedValue({ datasetAvailable: true, items: [] });
  supplier.profile = profile();
  supplier.query = undefined;
  supplier.activation = undefined;
  supplier.updateProfile.mockResolvedValue({});
});

describe('SupplierProfilePage comuni', () => {
  it('shows the chosen comuni by name, province and region, and what was written as text apart', async () => {
    renderPage();

    expect(await screen.findByTestId('supplier-comune-chip-013075')).toHaveTextContent('Como (CO)');
    expect(await screen.findByTestId('supplier-comune-legacy-Roma')).toBeInTheDocument();
  });

  it('saves the ISTAT codes of the chosen comuni and the text left, once the list is available', async () => {
    renderPage();
    expect(await screen.findByTestId('supplier-comune-chip-013075')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Rimuovi Roma' }));
    fireEvent.click(screen.getByRole('button', { name: /Salva i dati/ }));

    await waitFor(() => expect(supplier.updateProfile).toHaveBeenCalledTimes(1));
    expect(supplier.updateProfile.mock.calls[0][0]).toMatchObject({ comuni: [], comuneIstatCodes: ['013075'] });
  });

  it('while the list is not imported leaves the stored ISTAT codes alone: they are not sent', async () => {
    api.getStatus.mockResolvedValue({ datasetAvailable: false });
    renderPage();
    await screen.findByTestId('comune-picker-unavailable');
    fireEvent.change(screen.getByTestId('supplier-comuni-text'), { target: { value: 'Roma, Milano' } });
    fireEvent.click(screen.getByRole('button', { name: /Salva i dati/ }));

    await waitFor(() => expect(supplier.updateProfile).toHaveBeenCalledTimes(1));
    const payload = supplier.updateProfile.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.comuni).toEqual(['Roma', 'Milano']);
    expect(payload).not.toHaveProperty('comuneIstatCodes');
  });
  it('shows the initials of the supplier in the head, and its first photo once it has one', () => {
    const { unmount } = renderPage();
    expect(screen.getByTestId('page-header').querySelector('[data-monogram]')).toHaveTextContent('IR');
    unmount();

    supplier.profile = profile({ photoUrls: ['https://cdn.example/rossi.jpg'] });
    renderPage();
    expect(screen.getByTestId('supplier-profile-photo')).toHaveAttribute('src', 'https://cdn.example/rossi.jpg');
    expect(screen.getByTestId('page-header').querySelector('[data-monogram]')).toBeNull();
  });

  it('links the preview of the public showcase (SU-13)', () => {
    renderPage();

    expect(screen.getByTestId('supplier-showcase-preview-link')).toHaveAttribute('href', '/app/supplier/showcase');
  });

  it('says the profile could not be loaded, with a retry, instead of an endless spinner (SU-06, A4-25)', () => {
    const refetch = vi.fn();
    supplier.query = { data: undefined, isLoading: false, isError: true, error: new Error('403'), refetch };
    renderPage();

    expect(screen.getByTestId('supplier-profile-error')).toHaveTextContent('Impossibile caricare il profilo fornitore.');
    expect(screen.queryByText('Caricamento profilo...')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
