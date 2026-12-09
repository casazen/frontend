import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, configure, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import i18n from '@/i18n/config';
import { checkInWizardApi } from '@/api/checkin-wizard.api';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import type { CheckInWizardState, StayTouristTax } from '@/types/checkin-wizard.types';
import { taxCurrencyOf, type CheckInWizardValues } from '../lib/checkin-wizard-model';
import { TaxStep } from '../steps/tax-step';

vi.mock('@/api/checkin-wizard.api', () => ({
  checkInWizardApi: {
    getTouristTax: vi.fn(),
    recordTouristTaxPaidAtProperty: vi.fn(),
    setExemptions: vi.fn(),
    setCollector: vi.fn(),
    getMunicipalityRate: vi.fn(),
    saveMunicipalityRate: vi.fn(),
  },
}));

configure({ asyncUtilTimeout: 15_000 });

const PROPERTY_ID = 'p-ascona';

function swissTax(overrides: Partial<StayTouristTax> = {}): StayTouristTax {
  return {
    bookingId: 'b-1',
    status: 'Calculated',
    rateSource: 'Canton',
    missingRate: false,
    nights: 3,
    taxableNights: 3,
    ageRulesApply: true,
    categories: [],
    total: 12,
    amountDue: 12,
    collector: 'Host',
    collectorSource: 'Default',
    collectorNeeded: false,
    guests: [
      { position: 0, nights: 3, taxableNights: 3, amount: 6, exemptionKind: 'None' },
      { position: 1, nights: 3, taxableNights: 3, amount: 6, exemptionKind: 'None' },
      { position: 2, nights: 3, taxableNights: 0, amount: 0, exemptionKind: 'Age', exemptionCode: 'minor_age' },
    ],
    reasons: [],
    stale: false,
    currency: 'CHF',
    switzerland: { canton: 'TI', gap: 'None' },
    ...overrides,
  };
}

function notWorkedOut(gap: 'MunicipalityUnknown' | 'CantonRateUnknown' | 'TicinoLongStay', canton: string | null): StayTouristTax {
  return swissTax({
    status: 'RateUnavailable',
    rateSource: 'None',
    missingRate: true,
    taxableNights: 0,
    total: null,
    amountDue: null,
    guests: [0, 1, 2].map((position) => ({ position, nights: 3, taxableNights: 0, amount: null, exemptionKind: 'None' as const })),
    switzerland: { canton, gap },
  });
}

function HostTaxStep() {
  const form = useForm<CheckInWizardValues>({
    defaultValues: {
      guests: [
        { firstName: 'Anna', lastName: 'Verdi', taxExemptionCode: '' },
        { firstName: 'Marco', lastName: 'Verdi', taxExemptionCode: '' },
        { firstName: 'Luca', lastName: 'Verdi', taxExemptionCode: '' },
      ] as unknown as CheckInWizardValues['guests'],
    },
  });
  const state = { booking: { bookingId: 'b-1', propertyId: PROPERTY_ID, checkIn: '2026-12-10' } } as unknown as CheckInWizardState;
  return <TaxStep bookingId="b-1" form={form} state={state} />;
}

function renderStep(options: { canEditProperty?: boolean } = {}) {
  const workspace = {
    contexts: [],
    activeContext: 'short-rent',
    isReady: true,
    setActiveContext: vi.fn(),
    hasPermission: (_context: string, permission: string) => (options.canEditProperty ?? true) && permission === 'property.write',
    getDefaultRoute: vi.fn().mockReturnValue('/app/short-rent'),
  } as unknown as WorkspaceContextValue;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <WorkspaceContext.Provider value={workspace}>
          <HostTaxStep />
        </WorkspaceContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('TaxStep of a stay in Switzerland', () => {
  it('ticinoStay_ShowsTheTaxOfTheCantonInFrancs_NeverARateOfAComuneToEnter', async () => {
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue(swissTax());
    renderStep();

    const step = await screen.findByTestId('checkin-wizard-tax');
    expect(screen.getByTestId('tax-guest-0-amount')).toHaveTextContent(/6,00\s*CHF/);
    expect(screen.getByTestId('tax-guest-2-age')).toHaveTextContent('Esente per età (automatico)');
    const breakdown = screen.getByTestId('checkin-wizard-tax-breakdown');
    expect(breakdown).toHaveTextContent(/2,00\s*CHF a persona per notte \(del cantone TI\)/);
    expect(breakdown).toHaveTextContent(/12,00\s*CHF/);
    expect(breakdown).not.toHaveTextContent('Limite di notti');
    expect(screen.queryByTestId('tax-exemption-0')).not.toBeInTheDocument();
    expect(screen.queryByTestId('checkin-wizard-tax-enter-rate')).not.toBeInTheDocument();
    expect(screen.queryByTestId('checkin-wizard-tax-edit-rate')).not.toBeInTheDocument();
    expect(step).not.toHaveTextContent(/comune|€/i);
  });

  it('municipalityUnknown_SaysWhyThereIsNoAmountAndLeadsToThePropertyDetails', async () => {
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue(notWorkedOut('MunicipalityUnknown', null));
    renderStep();

    const gap = await screen.findByTestId('checkin-wizard-tax-swiss-gap');
    expect(gap).toHaveAttribute('data-gap', 'MunicipalityUnknown');
    expect(gap).toHaveTextContent('Tassa di soggiorno non calcolata');
    expect(gap).toHaveTextContent('Indica il comune svizzero nei dati dell');
    expect(within(gap).getByTestId('checkin-wizard-tax-swiss-property')).toHaveAttribute('href', `/app/short-rent/properties/${PROPERTY_ID}/edit`);
    expect(screen.queryByTestId('checkin-wizard-tax-missing-rate')).not.toBeInTheDocument();
    expect(screen.queryByTestId('checkin-wizard-tax-enter-rate')).not.toBeInTheDocument();
    expect(screen.queryByText(/Manca l'imposta del comune/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('checkin-wizard-tax-breakdown')).not.toBeInTheDocument();
  });

  it('municipalityUnknown_WhoCannotEditTheProperty_ReadsWhyWithoutALink', async () => {
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue(notWorkedOut('MunicipalityUnknown', null));
    renderStep({ canEditProperty: false });

    expect(await screen.findByTestId('checkin-wizard-tax-swiss-gap')).toBeInTheDocument();
    expect(screen.queryByTestId('checkin-wizard-tax-swiss-property')).not.toBeInTheDocument();
  });

  it.each([
    ['CantonRateUnknown' as const, 'GR', 'del cantone GR'],
    ['TicinoLongStay' as const, 'TI', 'almeno tre mesi in Ticino'],
  ])('%s_NamesTheReasonAndNoAmount', async (gap, canton, words) => {
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue(notWorkedOut(gap, canton));
    renderStep();

    const notice = await screen.findByTestId('checkin-wizard-tax-swiss-gap');
    expect(notice).toHaveTextContent(words);
    expect(screen.queryByTestId('checkin-wizard-tax-swiss-property')).not.toBeInTheDocument();
    expect(screen.queryByTestId('checkin-wizard-tax-guests')).not.toBeInTheDocument();
  });

  it('childAgesRequired_AsksForTheDatesOfBirthWithTheRuleOfTicino', async () => {
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue(
      swissTax({ status: 'ChildAgesRequired', total: null, amountDue: null, taxableNights: 0, guests: [] }),
    );
    renderStep();

    const notice = await screen.findByTestId('checkin-wizard-tax-not-calculable');
    expect(notice).toHaveTextContent('In Ticino chi ha meno di 14 anni non paga');
    expect(notice).not.toHaveTextContent(/comune/i);
  });

  it('portalCollectsIt_NothingToCollectAndNoComuneIsNamed', async () => {
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue(swissTax({ collector: 'Channel', amountDue: 0 }));
    renderStep();

    const notice = await screen.findByTestId('checkin-wizard-tax-channel');
    expect(notice).toHaveTextContent(/la tassa di soggiorno \(12,00\s*CHF\) la incassa il portale/);
    expect(notice).not.toHaveTextContent(/comune/i);
  });

  it('english_TheSameStayReadsInEnglish', async () => {
    await i18n.changeLanguage('en');
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue(notWorkedOut('MunicipalityUnknown', null));
    renderStep();

    const gap = await screen.findByTestId('checkin-wizard-tax-swiss-gap');
    expect(gap).toHaveTextContent('Tourist tax not worked out');
    expect(gap).toHaveTextContent('Enter the Swiss municipality in the property details');
    expect(screen.getByTestId('checkin-wizard-tax-swiss-property')).toHaveTextContent('Open the property details');
  });
});

describe('taxCurrencyOf', () => {
  it('isTheCollectionsWhileThereIsOne_ElseThePropertys_ElseTheEuroOfAnOlderAnswer', () => {
    expect(taxCurrencyOf(swissTax())).toBe('CHF');
    expect(taxCurrencyOf(swissTax({ currency: undefined }))).toBe('EUR');
    expect(taxCurrencyOf(swissTax({ collection: { currency: '' } as StayTouristTax['collection'] }))).toBe('');
    expect(taxCurrencyOf(null)).toBe('EUR');
  });
});
