import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ltrReferenceDataApi as api, type AdminAgreementDetail, type AdminImuChannel } from '@/api/ltr-reference-data.api';
import i18n from '@/i18n/config';
import { AdminLtrReferenceDataPage } from '../admin-ltr-reference-data-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: () => null }));
vi.mock('@/api/ltr-reference-data.api', async (load) => ({
  ...(await load<typeof import('@/api/ltr-reference-data.api')>()),
  ltrReferenceDataApi: {
    getAgreements: vi.fn(), getAgreement: vi.fn(), updateAgreement: vi.fn(), updateBand: vi.fn(), markAgreementVerified: vi.fn(),
    getImuChannels: vi.fn(), updateImuChannel: vi.fn(), markImuChannelVerified: vi.fn(), getAudit: vi.fn(),
  },
}));

const agreement: AdminAgreementDetail = {
  id: 'a1', comune: 'Comune Test', region: 'LAZ', agreementName: 'Accordo TEST', dataCompleteness: 'Complete', bandCount: 1, zoneNames: ['A'],
  sourceUrl: null, lastVerifiedAt: null, verificationSource: null, expiresAt: null, remainsInForceUntilReplaced: false, updatedAt: '2026-12-01T00:00:00Z',
  signedDate: '2023-01-01', effectiveDate: '2023-01-01', expiryNote: null, signatories: [],
  requiredTypeACount: 3, subFascia2MinTypeBCount: 3, subFascia3MinTypeCCount: 3, subFascia3MinQualifyingTypeDCount: 1, subFascia3QualifyingTypeDElements: null,
  subFascia3MaxMinTypeDCount: 3, stoveHeatingMinTypeBCount: 4, coefficientCombination: 'Additive', furnishedUpliftPercent: 10, airConditioningUpliftPercent: 5,
  smallSqmMax: 50, smallSqmUpliftPercent: 10, midSqmMin: 50, midSqmMax: 70, midSqmUpliftPercent: 5, largeSqmMin: 120, largeSqmReductionPercent: 5,
  garageAppurtenancePercent: 50, balconyAppurtenancePercent: 25, otherAppurtenancePercent: 20, greenAreaAppurtenancePercent: 10,
  duration4UpliftPercent: 2, duration5UpliftPercent: 4, duration6UpliftPercent: 6,
  bands: [{
    id: 'b1', zoneName: 'A', cadastralSheets: null, minSqm: 0, maxSqm: 70, subFascia1MinEurSqmYear: 40, subFascia1MaxEurSqmYear: 50,
    subFascia2MinEurSqmYear: 50, subFascia2MaxEurSqmYear: 60, subFascia3MinEurSqmYear: 60, subFascia3MaxEurSqmYear: 72,
  }],
};

const channel: AdminImuChannel = {
  id: 'c1', comune: 'Lago Test', region: 'LOM', recipientOffice: 'Ufficio TEST', email: 'tributi@example.com', pec: null, postalAddress: null, instructions: null,
  ratePercent: 1.06, effectiveRatePercent: null, rateYear: 2026, rateKind: 'Derived', rateNotes: null, rateSourceUrl: null, sourceUrl: null,
  dataCompleteness: 'Partial', lastVerifiedAt: null, verificationSource: null, updatedAt: null,
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><AdminLtrReferenceDataPage /></QueryClientProvider>);
}

describe('AdminLtrReferenceDataPage', () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    await i18n.changeLanguage('it');
    vi.mocked(api.getAgreements).mockResolvedValue([agreement, { ...agreement, id: 'a2', comune: 'Senza Dati', dataCompleteness: 'Missing', bandCount: 0 }]);
    vi.mocked(api.getAgreement).mockResolvedValue(agreement);
    vi.mocked(api.getImuChannels).mockResolvedValue([channel]);
    vi.mocked(api.getAudit).mockResolvedValue([]);
  });

  it('list_Default_HidesTheMunicipalitiesWithoutDataAndSaysWhenARateIsNotOfficial', async () => {
    renderPage();
    expect(await screen.findAllByTestId('ltr-agreement-row')).toHaveLength(1);
    expect(await screen.findByTestId('ltr-imu-row')).toHaveTextContent('1,06% (2026, derivata — non ufficiale)');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Solo con dati' }));
    expect(screen.getAllByTestId('ltr-agreement-row')).toHaveLength(2);
  });

  it('verify_WithoutSource_CannotBeSavedThenSendsDateAndSource', async () => {
    vi.mocked(api.markAgreementVerified).mockResolvedValue(agreement);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Segna verificato\s*Comune Test/ }));
    const panel = within(screen.getByRole('dialog', { name: 'Comune Test' }));
    expect(panel.getByRole('button', { name: 'Salva' })).toBeDisabled();
    fireEvent.change(panel.getByLabelText('Data della verifica'), { target: { value: '2026-01-10' } });
    fireEvent.change(panel.getByLabelText('Fonte'), { target: { value: ' https://example.com/accordo ' } });
    fireEvent.click(panel.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(api.markAgreementVerified).toHaveBeenCalledWith('a1', { verifiedAt: '2026-01-10', source: 'https://example.com/accordo' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('edit_Agreement_SavesTheRulesFromTheFooterOfThePanelAndEachBandOnItsOwn', async () => {
    vi.mocked(api.updateAgreement).mockResolvedValue(agreement);
    vi.mocked(api.updateBand).mockResolvedValue(agreement);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Modifica\s*Comune Test/ }));
    const panel = within(screen.getByRole('dialog', { name: 'Comune Test' }));
    fireEvent.change(await panel.findByLabelText('URL della fonte'), { target: { value: 'https://example.com/accordo' } });
    fireEvent.click(panel.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(api.updateAgreement).toHaveBeenCalledWith('a1', expect.objectContaining({ sourceUrl: 'https://example.com/accordo', midSqmMax: 70 })));

    fireEvent.click(panel.getByRole('button', { name: 'Modifica fascia A' }));
    fireEvent.change(panel.getByLabelText('Max 3'), { target: { value: '80' } });
    fireEvent.click(panel.getByRole('button', { name: 'Salva fascia' }));
    await waitFor(() => expect(api.updateBand).toHaveBeenCalledWith('a1', 'b1', expect.objectContaining({ zoneName: 'A', subFascia3MaxEurSqmYear: 80 })));
  });
});
