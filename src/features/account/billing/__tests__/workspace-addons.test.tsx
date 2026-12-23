import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { CommercialSignupApi } from '@/api/commercial-signup.api';
import { delegationKey } from '@/queries/use-fiscal-delegation';
import { ADDON_USAGE_QUERY_KEY } from '@/queries/use-billing';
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
  it.each(['Starter', 'Agency'] as const)('Base 3.3 %s bills AI once for the whole workspace', async planTier => {
    vi.mocked(CommercialSignupApi.getSubscriptionCatalog).mockResolvedValueOnce([
      { code: 'ai', context: 'all', priceMonthly: 9, currency: 'EUR', purchasable: true },
      { code: 'channels', context: 'short-rent', priceMonthly: null, currency: 'EUR', purchasable: false, includedInPlans: ['Starter', 'Agency'] },
    ]);
    vi.mocked(ApiClient.post).mockResolvedValue({ status: 'processing' });
    start({ ...subscription, commercialCatalog: 4, planTier, roomQuantity: 250, usesMeteredAgencyBilling: true, enabledAddons: ['channels'] });
    const buy = { name: i18n.t('commercial.activateAddon') };
    const button = await screen.findByRole('button', buy);
    expect(CommercialSignupApi.getSubscriptionCatalog).toHaveBeenCalledWith(4);
    expect(screen.getByText(i18n.t('commercial.includedInSubscription'))).toBeVisible();
    fireEvent.click(button);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('9');
    expect(dialog).not.toHaveTextContent('250');
    fireEvent.click(within(dialog).getByRole('button', buy));
    await screen.findByText(i18n.t('commercial.addonProcessing'));
    expect(ApiClient.post).toHaveBeenCalledWith('/billing/addons/ai', { planTier, unitPriceMonthly: 9, quantity: 1, perUnitUsage: false });
  });

  it.each(['Starter', 'Agency'] as const)('Base 3.3 %s sells SDI per VAT number without an extra fiscal purchase', async planTier => {
    vi.mocked(CommercialSignupApi.getSubscriptionCatalog).mockResolvedValueOnce([
      { code: 'sdi', context: 'all', priceMonthly: 16.9, currency: 'EUR', purchasable: true },
    ]);
    vi.mocked(ApiClient.post).mockResolvedValue({ status: 'processing' });
    const plan = { ...subscription, commercialCatalog: 4, planTier, roomQuantity: 250, enabledAddons: [], vatCount: 0 };
    const updatePlan = start(plan);
    const buy = { name: i18n.t('commercial.activateAddon') };
    fireEvent.click(await screen.findByRole('button', buy));
    const dialog = await screen.findByRole('dialog');
    const count = within(dialog).getByRole('spinbutton', { name: i18n.t('commercial.totalVats') });
    const confirm = within(dialog).getByRole('button', buy);
    expect(count).toHaveValue(1);
    for (const value of ['', '0', '-1', '1.5', '10001']) {
      fireEvent.change(count, { target: { value } });
      expect(confirm).toBeDisabled();
    }
    fireEvent.change(count, { target: { value: '10000' } });
    expect(confirm).toBeEnabled();
    fireEvent.change(count, { target: { value: '3' } });
    expect(dialog).toHaveTextContent(/50[.,]70/);
    expect(ApiClient.post).not.toHaveBeenCalled();
    fireEvent.click(confirm);
    await screen.findByText(i18n.t('commercial.addonProcessing'));
    expect(ApiClient.post).toHaveBeenCalledWith('/billing/addons/sdi', { planTier, unitPriceMonthly: 16.9, quantity: 3, perUnitUsage: false });
    updatePlan({ ...plan, enabledAddons: ['sdi'], vatCount: 3 });
    expect(await screen.findByText(i18n.t('commercial.coveredVats', { count: 3 }))).toBeVisible();
    expect(screen.queryByText(i18n.t('commercial.addonProcessing'))).not.toBeInTheDocument();
  });

  it('waits for the increased SDI quantity before refreshing the credit and delegation', async () => {
    vi.mocked(CommercialSignupApi.getSubscriptionCatalog).mockResolvedValueOnce([
      { code: 'sdi', context: 'all', priceMonthly: 16.9, currency: 'EUR', purchasable: true },
    ]);
    vi.mocked(ApiClient.post).mockResolvedValue({ status: 'processing' });
    const client = new QueryClient();
    client.setQueryData(delegationKey(false), {});
    client.setQueryData(ADDON_USAGE_QUERY_KEY, {});
    const plan: BillingSubscription = { ...subscription, commercialCatalog: 4, planTier: 'Agency', enabledAddons: ['sdi'], vatCount: 2 };
    const updatePlan = start(plan, client);
    const increase = { name: i18n.t('commercial.increaseVatCount') };
    fireEvent.click(await screen.findByRole('button', increase));
    const dialog = await screen.findByRole('dialog');
    const count = within(dialog).getByRole('spinbutton');
    const confirm = within(dialog).getByRole('button', increase);
    expect(count).toHaveValue(3);
    fireEvent.change(count, { target: { value: '2' } });
    expect(confirm).toBeDisabled();
    fireEvent.change(count, { target: { value: '4' } });
    fireEvent.click(confirm);
    await screen.findByText(i18n.t('commercial.addonProcessing'));
    expect(ApiClient.post).toHaveBeenCalledWith('/billing/addons/sdi', { planTier: 'Agency', unitPriceMonthly: 16.9, quantity: 4, perUnitUsage: false });
    updatePlan({ ...plan, vatCount: 3 });
    expect(screen.getByText(i18n.t('commercial.addonProcessing'))).toBeVisible();
    expect(screen.getByRole('button', increase)).toBeDisabled();
    expect(client.getQueryState(delegationKey(false))?.isInvalidated).toBe(false);
    updatePlan({ ...plan, vatCount: 4 });
    expect(screen.queryByText(i18n.t('commercial.addonProcessing'))).not.toBeInTheDocument();
    expect(client.getQueryState(delegationKey(false))?.isInvalidated).toBe(true);
    expect(client.getQueryState(ADDON_USAGE_QUERY_KEY)?.isInvalidated).toBe(true);
    updatePlan({ ...plan, vatCount: 10000 });
    expect(screen.queryByRole('button', increase)).not.toBeInTheDocument();
  });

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
    expect(screen.getAllByText(i18n.t('commercial.moduleActive'))).toHaveLength(1);
    updatePlan({ ...subscription, enabledAddons: ['operations', 'revenue'] });
    await waitFor(() => expect(screen.getAllByText(i18n.t('commercial.moduleActive'))).toHaveLength(2));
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
    const row = (code: string) => within(screen.getByText(i18n.t(`commercial.addons.${code}.title`)).closest('tr')!);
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
    expect(screen.getAllByText(i18n.t('commercial.moduleInactive'))).toHaveLength(2);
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
