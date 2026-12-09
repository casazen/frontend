import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import i18n from '@/i18n/config';
import { PriceLines } from '../price-lines';
import type { DirectBookingQuote } from '@/types';

function quote(overrides: Partial<DirectBookingQuote> = {}): DirectBookingQuote {
  return {
    propertyId: '6f1c2b8e-3a4d-4e5f-8a9b-0c1d2e3f4a5b',
    checkInDate: '2026-10-16',
    checkOutDate: '2026-10-19',
    nights: 3,
    nightlyRate: 150,
    lodgingTotal: 450,
    cleaningFee: 0,
    basePrice: 450,
    touristTax: { status: 'Calculated', amount: 12, taxableNights: 3, ageRulesApply: false, categories: [] },
    totalPrice: 462,
    currency: 'EUR',
    paymentOptions: { deferredPaymentAvailable: false, deferredChargeDate: null, freeCancellationUntil: null },
    ...overrides,
  };
}

function swissQuote(touristTax: Partial<DirectBookingQuote['touristTax']>): DirectBookingQuote {
  return quote({
    currency: 'CHF',
    touristTax: { status: 'Calculated', amount: 12, taxableNights: 3, ageRulesApply: false, categories: [], ...touristTax },
  });
}

function taxLine() {
  return within(screen.getByTestId('tourist-tax-line'));
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

afterEach(() => {
  cleanup();
});

describe('PriceLines of a Swiss stay', () => {
  it('priceLines_SwissTaxCalculated_NamesTheCantonInFrancsAndExplainsTheCantonalRule', () => {
    render(<PriceLines quote={swissQuote({ switzerland: { canton: 'TI', gap: 'None' } })} estimatedTax={false} />);

    expect(taxLine().getByText('Imposta di soggiorno (cantone TI)')).toBeInTheDocument();
    expect(screen.getByTestId('tourist-tax-line')).toHaveTextContent('CHF');
    expect(screen.getByTestId('price-breakdown-total')).toHaveTextContent('CHF');

    fireEvent.click(taxLine().getByRole('button'));

    expect(screen.getByText(i18n.t('propertyBooking.lines.touristTaxSwissHelp'))).toBeInTheDocument();
    expect(screen.queryByText(i18n.t('propertyBooking.lines.touristTaxHelp'))).not.toBeInTheDocument();
  });

  it('priceLines_SwissTaxEstimated_SaysTheCantonAndTheEstimate', () => {
    render(<PriceLines quote={swissQuote({ switzerland: { canton: 'TI', gap: 'None' }, ageRulesApply: true })} estimatedTax />);

    expect(taxLine().getByText('Imposta di soggiorno, cantone TI (stimata)')).toBeInTheDocument();
  });

  it('priceLines_SwissCantonWithoutRule_SaysTheRateOfTheCantonIsNotAvailable', () => {
    render(
      <PriceLines
        quote={swissQuote({ status: 'RateUnavailable', amount: null, taxableNights: 0, switzerland: { canton: 'GR', gap: 'CantonRateUnknown' } })}
        estimatedTax={false}
      />,
    );

    expect(taxLine().getByText('Tassa di soggiorno (cantone GR)')).toBeInTheDocument();
    expect(taxLine().getByText(i18n.t('publicBooking.touristTaxUnavailable'))).toBeInTheDocument();
  });

  it('priceLines_TicinoLongStay_SaysTheTaxIsNotWorkedOutForIt', () => {
    render(
      <PriceLines
        quote={swissQuote({ status: 'RateUnavailable', amount: null, taxableNights: 0, switzerland: { canton: 'TI', gap: 'TicinoLongStay' } })}
        estimatedTax={false}
      />,
    );

    expect(taxLine().getByText(i18n.t('publicBooking.touristTaxSwissLongStay'))).toBeInTheDocument();
  });

  it('priceLines_SwissMunicipalityUnknown_KeepsTheGenericTaxName', () => {
    render(
      <PriceLines
        quote={swissQuote({ status: 'RateUnavailable', amount: null, taxableNights: 0, switzerland: { canton: null, gap: 'MunicipalityUnknown' } })}
        estimatedTax={false}
      />,
    );

    expect(taxLine().getByText(i18n.t('publicBooking.tassaSoggiorno'))).toBeInTheDocument();
    expect(screen.getByTestId('tourist-tax-line')).not.toHaveTextContent(/cantone/);
  });
});

describe('PriceLines of an Italian stay', () => {
  it('priceLines_ItalianTax_KeepsTheMunicipalWordingInEuro', () => {
    render(<PriceLines quote={quote()} estimatedTax={false} />);

    expect(taxLine().getByText(i18n.t('propertyBooking.lines.touristTax'))).toBeInTheDocument();
    expect(screen.getByTestId('tourist-tax-line')).toHaveTextContent('€');

    fireEvent.click(taxLine().getByRole('button'));

    expect(screen.getByText(i18n.t('propertyBooking.lines.touristTaxHelp'))).toBeInTheDocument();
  });
});
