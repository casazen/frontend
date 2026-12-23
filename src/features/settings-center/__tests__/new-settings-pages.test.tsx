import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { bookingLabelsApi } from '@/api/booking-labels.api';
import { ownerPortalSettingsApi } from '@/api/owner-portal-settings.api';
import { propertyStartingValuesApi } from '@/api/property-starting-values.api';
import { touristTaxSettingsApi } from '@/api/tourist-tax-settings.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import i18n from '@/i18n/config';
import type { PropertyStartingValues } from '@/types/property-starting-values.types';
import { BookingLabelsPage } from '../pages/booking-labels-page';
import { OwnerPortalSettingsPage } from '../pages/owner-portal-settings-page';
import { PricingRulesPage } from '../pages/pricing-rules-page';
import { PropertyBulkPage } from '../pages/property-bulk-page';
import { TouristTaxSettingsPage } from '../pages/tourist-tax-settings-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/booking-labels.api', () => ({ bookingLabelsApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), ofBooking: vi.fn(), assign: vi.fn() } }));
vi.mock('@/api/owner-portal-settings.api', () => ({ ownerPortalSettingsApi: { get: vi.fn(), save: vi.fn() } }));
vi.mock('@/api/property-starting-values.api', () => ({ propertyStartingValuesApi: { get: vi.fn(), saveValues: vi.fn(), savePrices: vi.fn(), previewBulk: vi.fn(), applyBulk: vi.fn() } }));
vi.mock('@/api/tourist-tax-settings.api', () => ({ touristTaxSettingsApi: { inUse: vi.fn(), get: vi.fn(), save: vi.fn() } }));
vi.mock('@/queries/use-property-sheet', async (original) => ({
  ...(await original<typeof import('@/queries/use-property-sheet')>()),
  usePropertyGroups: () => ({ data: [{ id: 'g1', name: 'Lago', color: '#2F6F73' }] }) }));
vi.mock('@/queries/use-properties', async (original) => ({
  ...(await original<typeof import('@/queries/use-properties')>()),
  useCancellationPolicies: () => ({ data: [] }),
  useProperties: () => ({
    isLoading: false,
    isError: false,
    data: [
      { id: 'p1', name: 'Villa Ulivo', shortCode: 'VUL', groupId: 'g1', currency: 'EUR' },
      { id: 'p2', name: 'Casa Carpino', shortCode: 'CAR', groupId: null, currency: 'CHF' },
    ],
  }),
}));

const NO_VALUES: PropertyStartingValues = {
  checkInFrom: null, checkOutBy: null, lateArrivalUntil: null, damageDeposit: null, cleaningFee: null, cancellationPolicyId: null,
  minNights: 2, weekendSurchargePercent: 12.5, weeklyDiscountPercent: null, monthlyDiscountPercent: null, petFee: null, extraGuestFeePerNight: null,
  updatedAt: null, updatedBy: null,
};

function show(page: ReactNode, { canWrite = true, touristTaxOnlinePayment = false } = {}) {
  const workspace = { contexts: [], activeContext: 'account', isReady: true, setActiveContext: vi.fn(), hasPermission: () => canWrite, getDefaultRoute: () => '/' } as unknown as WorkspaceContextValue;
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <MemoryRouter>
          <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, touristTaxOnlinePayment }, isLoading: false }}>
            <WorkspaceContext.Provider value={workspace}>{page}</WorkspaceContext.Provider>
          </FeatureFlagsContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

describe('the settings pages added with the mockup', () => {
  beforeEach(async () => { await i18n.changeLanguage('it'); });
  afterEach(() => { cleanup(); vi.resetAllMocks(); });

  it('creates a booking label and does not send one without a name', async () => {
    vi.mocked(bookingLabelsApi.list).mockResolvedValue([{ id: 'l1', name: 'Ospite abituale', color: '#1f4fa8', bookingCount: 3 }]);
    vi.mocked(bookingLabelsApi.create).mockResolvedValue({ id: 'l2', name: 'Da richiamare', color: '#b45309', bookingCount: 0 });
    show(<BookingLabelsPage />);

    expect(await screen.findByText('Ospite abituale')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('booking-label-new'));
    const form = await screen.findByTestId('booking-label-form');
    fireEvent.submit(form);
    expect(form).toHaveTextContent(i18n.t('bookingLabels.nameRequired'));
    expect(bookingLabelsApi.create).not.toHaveBeenCalled();
    fireEvent.change(within(form).getByRole('textbox'), { target: { value: ' Da richiamare ' } });
    fireEvent.submit(form);
    await waitFor(() => expect(bookingLabelsApi.create).toHaveBeenCalledWith({ name: 'Da richiamare', color: '#b45309' }));
  });

  it('shows the booking labels without actions to who cannot write', async () => {
    vi.mocked(bookingLabelsApi.list).mockResolvedValue([{ id: 'l1', name: 'Ospite abituale', color: '#1f4fa8', bookingCount: 3 }]);
    show(<BookingLabelsPage />, { canWrite: false });
    expect(await screen.findByText('Ospite abituale')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('turns an item of the owner portal off only when it is saved', async () => {
    const settings = { showBookings: true, showStatements: true, showDocuments: true, allowMessages: true, defaultLanguage: 'it', updatedAt: null, updatedBy: null };
    vi.mocked(ownerPortalSettingsApi.get).mockResolvedValue(settings);
    vi.mocked(ownerPortalSettingsApi.save).mockResolvedValue({ ...settings, showDocuments: false });
    show(<OwnerPortalSettingsPage />);

    fireEvent.click(await screen.findByTestId('owner-portal-showDocuments'));
    expect(ownerPortalSettingsApi.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('sheet-save'));
    await waitFor(() => expect(ownerPortalSettingsApi.save).toHaveBeenCalled());
    expect(vi.mocked(ownerPortalSettingsApi.save).mock.calls[0][0]).toEqual({ showBookings: true, showStatements: true, showDocuments: false, allowMessages: true, defaultLanguage: 'it' });
  });

  it('saves the common price rules, an empty one as no rule, and stops one out of range', async () => {
    vi.mocked(propertyStartingValuesApi.get).mockResolvedValue(NO_VALUES);
    vi.mocked(propertyStartingValuesApi.savePrices).mockResolvedValue(NO_VALUES);
    show(<PricingRulesPage />);

    const weekly = await screen.findByTestId('pricing-rule-weeklyDiscountPercent');
    expect(screen.getByTestId('pricing-rule-weekendSurchargePercent')).toHaveValue('12,5');
    fireEvent.change(weekly, { target: { value: '120' } });
    expect(screen.getByTestId('sheet-save')).toBeDisabled();
    fireEvent.change(weekly, { target: { value: '10' } });
    fireEvent.change(screen.getByTestId('pricing-rule-minNights'), { target: { value: '' } });
    fireEvent.click(screen.getByTestId('sheet-save'));
    await waitFor(() => expect(propertyStartingValuesApi.savePrices).toHaveBeenCalled());
    expect(vi.mocked(propertyStartingValuesApi.savePrices).mock.calls[0][0]).toEqual({
      weekendSurchargePercent: 12.5, weeklyDiscountPercent: 10, monthlyDiscountPercent: null, minNights: null, petFee: null, extraGuestFeePerNight: null,
    });
  });

  it('changes many properties only after the preview, each amount in its own currency', async () => {
    const result = {
      field: 'cleaningFee' as const,
      changedCount: 1,
      items: [
        { propertyId: 'p1', name: 'Villa Ulivo', shortCode: 'VUL', current: '60', next: '60', changes: false },
        { propertyId: 'p2', name: 'Casa Carpino', shortCode: 'CAR', current: null, next: '60', changes: true },
      ],
    };
    vi.mocked(propertyStartingValuesApi.previewBulk).mockResolvedValue(result);
    vi.mocked(propertyStartingValuesApi.applyBulk).mockResolvedValue(result);
    show(<PropertyBulkPage />);

    expect(screen.getByTestId('bulk-next')).toBeDisabled();
    fireEvent.click(screen.getByTestId('bulk-select-all'));
    fireEvent.click(screen.getByTestId('bulk-next'));
    fireEvent.click(screen.getByTestId('bulk-field-cleaningFee'));
    fireEvent.change(screen.getByTestId('bulk-value'), { target: { value: 'sessanta' } });
    expect(screen.getByTestId('bulk-show-preview')).toBeDisabled();
    fireEvent.change(screen.getByTestId('bulk-value'), { target: { value: '60' } });
    fireEvent.click(screen.getByTestId('bulk-show-preview'));

    const preview = await screen.findByTestId('bulk-preview');
    expect(preview).toHaveTextContent('CHF');
    expect(preview).toHaveTextContent(i18n.t('settingsCenter.bulk.same'));
    expect(propertyStartingValuesApi.applyBulk).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('bulk-apply'));
    expect(await screen.findByTestId('bulk-done')).toBeInTheDocument();
    expect(vi.mocked(propertyStartingValuesApi.applyBulk).mock.calls[0][0]).toEqual({ propertyIds: ['p1', 'p2'], field: 'cleaningFee', value: '60' });
  });

  it('says which rate is missing and never invents who collects', async () => {
    vi.mocked(touristTaxSettingsApi.inUse).mockResolvedValue({
      comuni: [{ istatCode: '013075', city: 'Como', country: 'IT', propertyCount: 2, rates: [], collectors: [{ channel: 'Airbnb', collector: null }] }],
    });
    show(<TouristTaxSettingsPage />);
    expect(await screen.findByTestId('tourist-tax-rates')).toHaveTextContent(i18n.t('settingsCenter.touristTax.rateMissing'));
    expect(screen.getByTestId('tourist-tax-collectors')).toHaveTextContent(i18n.t('settingsCenter.touristTax.collectors.ask'));
    expect(screen.queryByTestId('tourist-tax-online')).not.toBeInTheDocument();
  });

  it('turns the payment before the access code off together with the online payment', async () => {
    vi.mocked(touristTaxSettingsApi.inUse).mockResolvedValue({ comuni: [] });
    vi.mocked(touristTaxSettingsApi.get).mockResolvedValue({ enabled: true, requiredBeforeAccessCode: true, paymentsReady: true });
    vi.mocked(touristTaxSettingsApi.save).mockResolvedValue({ enabled: false, requiredBeforeAccessCode: false, paymentsReady: true });
    show(<TouristTaxSettingsPage />, { touristTaxOnlinePayment: true });
    fireEvent.click(await screen.findByTestId('tourist-tax-online-switch'));
    fireEvent.click(screen.getByTestId('sheet-save'));
    await waitFor(() => expect(touristTaxSettingsApi.save).toHaveBeenCalled());
    expect(vi.mocked(touristTaxSettingsApi.save).mock.calls[0][0]).toEqual({ enabled: false, requiredBeforeAccessCode: false, paymentsReady: true });
  });
});
