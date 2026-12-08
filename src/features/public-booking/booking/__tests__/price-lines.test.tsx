import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import i18n from '@/i18n/config';
import { PriceLines } from '../price-lines';
import type { DirectBookingQuote } from '@/types';

const quote: DirectBookingQuote = {
  propertyId: '6f1c2b8e-3a4d-4e5f-8a9b-0c1d2e3f4a5b',
  checkInDate: '2026-10-12',
  checkOutDate: '2026-10-19',
  nights: 7,
  nightlyRate: 100,
  lodgingTotal: 700,
  cleaningFee: 0,
  basePrice: 905,
  touristTax: { status: 'Calculated', amount: 0, taxableNights: 7, ageRulesApply: false, categories: [] },
  totalPrice: 905,
  currency: 'EUR',
  paymentOptions: { deferredPaymentAvailable: false, deferredChargeDate: null, freeCancellationUntil: null },
  lines: [
    { kind: 'Nights', quantity: 7, unitAmountCents: 10000, amountCents: 70000 },
    { kind: 'ChildrenSupplement', quantity: 1, unitAmountCents: 1500, amountCents: 10500, fromAge: 3, toAge: 12 },
    { kind: 'ChildrenSupplement', quantity: 2, unitAmountCents: 500, amountCents: 7000, fromAge: 0, toAge: 17 },
    { kind: 'PetSupplement', quantity: 1, unitAmountCents: 3000, amountCents: 3000 },
    { kind: 'Total', quantity: null, unitAmountCents: null, amountCents: 90500 },
  ],
};

describe('PriceLines with the children and pet supplements', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
  });

  it('PriceLines_SupplementLines_NameTheBandTheChildrenAndThePets', () => {
    render(<PriceLines quote={quote} estimatedTax={false} />);

    expect(screen.getByText(/^1 bambino 3–12 anni × 15\s€ a notte$/)).toBeInTheDocument();
    expect(screen.getByText(/^2 bambini × 5\s€ a notte$/)).toBeInTheDocument();
    expect(screen.getByText('Supplemento animali')).toBeInTheDocument();
    expect(screen.getByTestId('price-breakdown-total')).toHaveTextContent(/905\s€/);
  });

  it('PriceLines_AgesNotGivenYet_CallsTheChildrenAnEstimate', () => {
    render(<PriceLines quote={quote} estimatedTax={false} estimatedChildren />);

    expect(screen.getByText(/^1 bambino 3–12 anni × 15\s€ a notte \(stima\)$/)).toBeInTheDocument();
  });

  it('PriceLines_PetFeePerNight_SaysTheNights', () => {
    const perNight = {
      ...quote,
      lines: quote.lines!.map((line) => (line.kind === 'PetSupplement' ? { ...line, quantity: 7, unitAmountCents: 500, amountCents: 3500 } : line)),
    };

    render(<PriceLines quote={perNight} estimatedTax={false} />);

    expect(screen.getByText(/^Animali: 7 notti × 5\s€$/)).toBeInTheDocument();
  });
});
