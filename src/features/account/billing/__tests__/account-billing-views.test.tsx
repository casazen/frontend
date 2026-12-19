import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { BillingPlan } from '@/types';
import { AccountBillingDetailsPage, AccountBillingPage, AccountBillingPlanPage } from '../account-billing-page';
import { PlanCompare } from '../plan-compare';

const subscription = { status: 'active', planTier: 'Agency', currentPeriodEnd: '2027-01-15T00:00:00Z', billingCountry: 'IT' };

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ contexts: [{ context: 'account', role: 'Owner', isOrgBillingAdmin: true }] }) }));
vi.mock('@/lib/org-billing-admin', () => ({ isOrgBillingAdmin: () => true }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: {} }) }));
vi.mock('@/queries/use-users', () => ({
  useCurrentUser: () => ({ planTier: 'Agency', user: { org: { id: 'org-1' } }, isLoading: false }),
  useEntitlement: () => ({ data: { planTier: 'Agency', usage: { properties: 7 }, limits: { maxProperties: -1 } }, isLoading: false }),
}));
vi.mock('@/queries/use-billing', () => ({
  useBillingPlans: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
  useOpenBillingPortal: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateBillingProfile: () => ({ mutate: vi.fn(), isPending: false }),
  useStartCheckout: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('../use-account-subscription', () => ({
  isCheckoutSettled: () => true,
  useAccountSubscription: () => ({ subscriptionQuery: { data: subscription, isError: false, refetch: vi.fn() }, checkoutReturn: null, timedOut: false }),
}));
vi.mock('@/features/platform-fiscal/platform-fiscal-page', () => ({ CustomerPlatformInvoices: () => <div data-testid="subscription-invoices-list" /> }));
vi.mock('@/features/fiscal/fiscal-delegation-panel', () => ({ HostFiscalDelegation: () => null }));
vi.mock('../plan-focus', () => ({ PlanFocus: () => <div data-testid="plan-focus" /> }));
vi.mock('../current-offer', () => ({ CurrentOffer: () => <div data-testid="current-offer" /> }));
vi.mock('../billing-data-section', () => ({ BillingDataSection: () => <div data-testid="billing-data" /> }));

function renderPage(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('the tabs of «Abbonamento CasaZen»', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it('keeps every part on the summary, under the name of the price list', () => {
    renderPage(<AccountBillingPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Abbonamento CasaZen' })).toBeInTheDocument();
    expect(screen.getByText('Piano Agency Base: utilizzo e pagamento di CasaZen.')).toBeInTheDocument();
    for (const id of ['plan-focus', 'current-offer', 'account-billing-payment', 'billing-data', 'subscription-invoices-list']) {
      expect(screen.getByTestId(id)).toBeInTheDocument();
    }
  });

  it('shows the plan and the plans to compare on «Piano e moduli»', () => {
    renderPage(<AccountBillingPlanPage />);
    expect(screen.getByTestId('account-billing-plan-view')).toBeInTheDocument();
    expect(screen.getByTestId('plan-focus')).toBeInTheDocument();
    expect(screen.getByTestId('current-offer')).toBeInTheDocument();
    expect(screen.queryByTestId('billing-data')).not.toBeInTheDocument();
    expect(screen.queryByTestId('subscription-invoices-list')).not.toBeInTheDocument();
  });

  it('shows the payments and the billing data on «Dati di fatturazione»', () => {
    renderPage(<AccountBillingDetailsPage />);
    expect(screen.getByTestId('account-billing-details-view')).toBeInTheDocument();
    expect(screen.getByTestId('account-billing-payment')).toBeInTheDocument();
    expect(screen.getByTestId('billing-data')).toBeInTheDocument();
    expect(screen.queryByTestId('plan-focus')).not.toBeInTheDocument();
  });
});

describe('the plans to compare', () => {
  it('shows no cap of properties for Host Base and Agency Base', async () => {
    await i18n.changeLanguage('it');
    const plan = (tier: BillingPlan['tier'], unitAllowance: number): BillingPlan => ({
      tier, displayName: tier, currency: 'EUR', features: [], priceMonthly: 12, unitAllowance, purchasable: true, billingUnit: 'plan',
    });
    const plansQuery = { isPending: false, isError: false, data: [plan('Starter', 3), plan('Agency', -1), plan('Pro', 50)], refetch: vi.fn() } as never;
    renderPage(
      <PlanCompare detailsRef={{ current: null }} plansQuery={plansQuery} subscription={{ status: 'none', planTier: 'Starter' } as never}
        tier="Starter" usage={{ properties: null, seats: null }} portal={{ open: vi.fn(), pending: false }} onAlreadySubscribed={vi.fn()} />,
    );
    expect(screen.queryByTestId('plan-properties-Starter')).not.toBeInTheDocument();
    expect(screen.getByTestId('plan-properties-Agency')).toHaveTextContent('Immobili illimitati');
    expect(screen.getByTestId('plan-properties-Pro')).toHaveTextContent('Fino a 50 immobili');
  });
});
