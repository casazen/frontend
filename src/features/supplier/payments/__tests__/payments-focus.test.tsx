import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import type { SupplierPaymentsAccount } from '@/types/supplier-payments';
import { PaymentsFocus } from '../payments-focus';

const NOT_CONNECTED: SupplierPaymentsAccount = {
  hasAccount: false,
  chargesEnabled: false,
  payoutsEnabled: false,
  detailsSubmitted: false,
  requirementsDue: [],
  canReceivePayments: false,
  verified: false,
  verificationMissing: [],
};
const ACTIVE: SupplierPaymentsAccount = { ...NOT_CONNECTED, hasAccount: true, chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true, canReceivePayments: true, verified: true };

function renderFocus(account: SupplierPaymentsAccount) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PaymentsFocus account={account} mark={null} checking={false} onCheckAgain={() => undefined} />
    </QueryClientProvider>,
  );
}

describe('PaymentsFocus', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it.each([
    ['notConnected', NOT_CONNECTED],
    ['active', ACTIVE],
  ] as const)('PaymentsFocus_%s_ShowsTheStripeLogoNextToTheWordsThatNameIt', (state, account) => {
    renderFocus(account);

    const focus = screen.getByTestId('supplier-payments-focus');
    expect(focus).toHaveAttribute('data-state', state);
    expect(focus).toHaveTextContent('Stripe');
    expect(focus.querySelector('[data-brand-logo="Stripe"] img')).toHaveAttribute('alt', '');
  });
});
