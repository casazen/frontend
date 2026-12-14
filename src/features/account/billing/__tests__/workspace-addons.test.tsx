import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { CommercialSignupApi } from '@/api/commercial-signup.api';
import { delegationKey } from '@/queries/use-fiscal-delegation';
import { ApiClient } from '@/api/client';
import type { BillingSubscription } from '@/types';
import { WorkspaceAddons } from '../workspace-addons';

vi.mock('@/api/client', () => ({ ApiClient: { post: vi.fn() } }));
vi.mock('@/api/commercial-signup.api', () => ({
  CommercialSignupApi: { getSubscriptionCatalog: vi.fn(async () => [
    { code: 'revenue', context: 'short-rent', priceMonthly: 9, currency: 'EUR', purchasable: true, agencyPurchasable: true, agencyPriceMonthly: 4 },
    { code: 'operations', context: 'all', includedInPlans: ['Pro'] },
  ]) },
}));
const subscription: BillingSubscription = {
  commercialCatalog: 2, planTier: 'Pro', status: 'active', currentPeriodEnd: null, seats: 1,
  enabledAddons: ['operations'], billingCountry: 'IT', vatId: null,
};
function start(plan = subscription, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  const view = (current: BillingSubscription) => <QueryClientProvider client={client}>
    <WorkspaceAddons subscription={current} rentalType="ShortTerm" pricesIncludeVat={false} />
  </QueryClientProvider>;
  const { rerender } = render(view(plan));
  return (next: BillingSubscription) => rerender(view(next));
}
beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe('workspace add-ons', () => {
  it('shows the recurring price before charging and waits for the workspace entitlement', async () => {
    vi.mocked(ApiClient.post).mockResolvedValue({ status: 'processing' });
    const updatePlan = start();
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('commercial.activateAddon') }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('9');
    expect(ApiClient.post).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('commercial.activateAddon') }));
    expect(await screen.findByText(i18n.t('commercial.addonProcessing'))).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith('/billing/addons/revenue', { planTier: 'Pro', unitPriceMonthly: 9, quantity: 1, perUnitUsage: false });
    expect(screen.getByRole('button', { name: i18n.t('commercial.activateAddon') })).toBeDisabled();
    expect(screen.getByText(i18n.t('commercial.includedInSubscription'))).toBeVisible();
    updatePlan({ ...subscription, enabledAddons: ['operations', 'revenue'] });
    expect(await screen.findByText(i18n.t('commercial.moduleActive'))).toBeVisible();
    updatePlan(subscription);
    expect(screen.queryByText(i18n.t('commercial.addonProcessing'))).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: i18n.t('commercial.activateAddon') })).toBeEnabled();
  });

  it('allows Starter to buy fiscal documents first and then SDI at the Starter price', async () => {
    vi.mocked(CommercialSignupApi.getSubscriptionCatalog).mockResolvedValue([
      { code: 'fiscal', context: 'all', priceMonthly: 5, currency: 'EUR', purchasable: true },
      { code: 'sdi', context: 'all', priceMonthly: 4, currency: 'EUR', purchasable: true, requires: ['fiscal'], ownerOffer: { priceMonthly: 10, purchasable: true } },
      { code: 'revenue', context: 'short-rent', priceMonthly: 9, currency: 'EUR', purchasable: true },
    ]);
    const starter = { ...subscription, planTier: 'Starter' as const, enabledAddons: [] };
    const client = new QueryClient();
    client.setQueryData(delegationKey(false), {});
    const updatePlan = start(starter, client);
    const buy = { name: i18n.t('commercial.activateAddon') };
    const row = (code: string) => within(screen.getByText(i18n.t(`commercial.addons.${code}.title`)).closest('li')!);
    await screen.findByRole('button', buy);
    expect(row('fiscal').getByRole('button', buy)).toBeEnabled();
    expect(row('sdi').queryByRole('button')).toBeNull();
    expect(row('revenue').queryByRole('button')).toBeNull();
    updatePlan({ ...starter, enabledAddons: ['fiscal'] });
    vi.mocked(ApiClient.post).mockResolvedValue({ status: 'processing' });
    fireEvent.click(row('sdi').getByRole('button', buy));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', buy));
    expect(await screen.findByText(i18n.t('commercial.addonProcessing'))).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith('/billing/addons/sdi', { planTier: 'Starter', unitPriceMonthly: 4, quantity: 1, perUnitUsage: false });
    expect(client.getQueryState(delegationKey(false))?.isInvalidated).toBe(false);
    updatePlan({ ...starter, enabledAddons: ['fiscal', 'sdi'] });
    expect(client.getQueryState(delegationKey(false))?.isInvalidated).toBe(true);
  });

  it('confirms the fixed and per-property amounts and blocks SDI without fiscal documents', async () => {
    vi.mocked(CommercialSignupApi.getSubscriptionCatalog).mockResolvedValueOnce([
      { code: 'channels', context: 'short-rent', priceMonthly: 15, pricePerPropertyMonthly: 4, currency: 'EUR', purchasable: true },
      { code: 'sdi', context: 'all', priceMonthly: 5, requires: ['fiscal'], currency: 'EUR', purchasable: true },
    ]);
    vi.mocked(ApiClient.post).mockResolvedValue({ status: 'processing' });
    start({ ...subscription, billablePropertyCount: 3 });
    const buyButton = await screen.findByRole('button', { name: i18n.t('commercial.activateAddon') });
    expect(CommercialSignupApi.getSubscriptionCatalog).toHaveBeenCalledWith(2);
    expect(screen.getByText(i18n.t('commercial.moduleInactive'))).toBeVisible();
    fireEvent.click(buyButton);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('27');
    fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('commercial.activateAddon') }));
    await screen.findByText(i18n.t('commercial.addonProcessing'));
    expect(ApiClient.post).toHaveBeenCalledWith('/billing/addons/channels', {
      planTier: 'Pro', unitPriceMonthly: 15, quantity: 1, perUnitUsage: false,
      propertyUnitPriceMonthly: 4, propertyQuantity: 3,
    });
  });

  it.each([
    { metered: true, unitPriceMonthly: 4, quantity: null },
    { metered: false, unitPriceMonthly: 9, quantity: 8 },
  ])('confirms the Agency price and units from its existing contract (metered=$metered)', async ({ metered, unitPriceMonthly, quantity }) => {
    vi.mocked(ApiClient.post).mockResolvedValue({ status: 'processing' });
    start({ ...subscription, planTier: 'Agency', usesMeteredAgencyBilling: metered, roomQuantity: 8 });
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('commercial.activateAddon') }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(String(quantity ? unitPriceMonthly * quantity : unitPriceMonthly));
    fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('commercial.activateAddon') }));
    await screen.findByText(i18n.t('commercial.addonProcessing'));
    expect(ApiClient.post).toHaveBeenCalledWith('/billing/addons/revenue', { planTier: 'Agency', unitPriceMonthly, quantity, perUnitUsage: metered });
  });

  it('keeps the confirmation open and the add-on unavailable after a payment error', async () => {
    vi.mocked(ApiClient.post).mockRejectedValue(new Error('declined'));
    start();
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('commercial.activateAddon') }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('commercial.activateAddon') }));
    expect(await within(dialog).findByRole('alert')).toBeVisible();
    expect(screen.queryByText(i18n.t('commercial.addonProcessing'))).not.toBeInTheDocument();
  });
});
