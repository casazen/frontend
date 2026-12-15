import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, type AxiosResponse } from 'axios';
import i18n from '@/i18n/config';
import { delegationKey } from '@/queries/use-fiscal-delegation';
import type { OrgAddon } from '@/types';
import { SubscriptionAddonsGroup } from '../addons/subscription-addons-group';

const api = vi.hoisted(() => ({ getOrgAddons: vi.fn(), buyOrgAddon: vi.fn(), getSubscription: vi.fn(), getPlans: vi.fn() }));
const workspace = vi.hoisted(() => ({ contexts: [{ contextKey: 'short-rent', roleKey: 'property_owner' }] as Array<{ contextKey: string; roleKey: string }> }));
const redirectToStripe = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ success: vi.fn() }));

vi.mock('@/features/billing/billing-utils', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/features/billing/billing-utils')>(),
  redirectToStripe,
  CHECKOUT_CONFIRM_POLL_MS: 60,
}));
vi.mock('@/api/billing.api', () => ({ BillingApi: api }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ contexts: workspace.contexts }) }));
vi.mock('@/hooks/use-billing-context', () => ({ usePlanPagePath: () => '/app/short-rent/settings/plan' }));
vi.mock('@/queries/use-users', () => ({
  ENTITLEMENT_QUERY_KEY: ['entitlement'],
  useEntitlement: () => ({ data: { usage: { properties: 3 } } }),
}));
vi.mock('sonner', () => ({ toast: { success: toast.success, error: vi.fn() } }));

const base: OrgAddon = {
  code: 'revenue',
  context: 'short-rent',
  state: 'available',
  reason: null,
  includedInPlan: false,
  priceMonthly: 29,
  pricePerPropertyMonthly: null,
  currency: 'EUR',
  requires: [],
  includedMonthlySends: null,
};

const ADDONS: OrgAddon[] = [
  base,
  { ...base, code: 'channels', priceMonthly: 15, pricePerPropertyMonthly: 4 },
  { ...base, code: 'direct-booking', includedInPlan: true, priceMonthly: null },
  { ...base, code: 'crm', state: 'active' },
  { ...base, code: 'sdi', state: 'unavailable', reason: 'requires_other', requires: ['fiscal'], priceMonthly: 9 },
  { ...base, code: 'ai', state: 'unavailable', reason: 'plan_too_low' },
];

function renderGroup(client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })) {
  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <SubscriptionAddonsGroup />
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

describe('SubscriptionAddonsGroup', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    api.getOrgAddons.mockResolvedValue(ADDONS);
    api.getSubscription.mockResolvedValue({ planTier: 'Pro', status: 'active', billablePropertyCount: 3, enabledAddons: ['crm'] });
    api.getPlans.mockResolvedValue([{ tier: 'Pro', pricesIncludeVat: false }]);
    workspace.contexts = [{ contextKey: 'short-rent', roleKey: 'property_owner' }];
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows what each add-on costs on top of the subscription, what the plan includes and why one cannot be added', async () => {
    renderGroup();

    const revenue = await screen.findByTestId('marketplace-addon-revenue');
    expect(within(revenue).getByTestId('marketplace-addon-revenue-price')).toHaveTextContent('29,00');
    expect(within(revenue).getByText('Per tutta l\'organizzazione')).toBeInTheDocument();

    const channels = screen.getByTestId('marketplace-addon-channels-price');
    expect(channels).toHaveTextContent('15,00');
    expect(channels).toHaveTextContent('4,00');
    expect(channels).toHaveTextContent('per ogni immobile');

    expect(screen.getByTestId('marketplace-addon-direct-booking-price')).toHaveTextContent('Incluso nel tuo piano');
    expect(screen.getByTestId('marketplace-addon-direct-booking-action')).toHaveTextContent('Attiva');
    expect(screen.getByTestId('marketplace-addon-crm-status')).toHaveTextContent('Attivo');
    expect(screen.queryByTestId('marketplace-addon-crm-action')).toBeNull();
    expect(screen.getByTestId('marketplace-addon-sdi-reason')).toHaveTextContent('Richiede prima «Documenti fiscali»');
    expect(screen.getByTestId('marketplace-addon-ai-reason')).toHaveTextContent('Disponibile dal piano Pro');
    expect(screen.getByTestId('marketplace-addon-ai-plan')).toHaveAttribute('href', '/app/short-rent/settings/plan');
  });

  it('asks before charging: the monthly total, the per-property part and the way it reaches the invoice, then adds the add-on', async () => {
    api.buyOrgAddon.mockResolvedValue({ status: 'processing' });
    renderGroup();

    fireEvent.click(await screen.findByTestId('marketplace-addon-channels-action'));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByTestId('addon-dialog-total')).toHaveTextContent('27,00');
    expect(dialog).toHaveTextContent(/4,00\s€ × 3 immobili/);
    expect(dialog).toHaveTextContent('Il costo ricorrente è di');
    expect(api.buyOrgAddon).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: "Aggiungi all'abbonamento" }));

    await waitFor(() => expect(api.buyOrgAddon).toHaveBeenCalledWith('channels', { planTier: 'Pro', unitPriceMonthly: 15, quantity: 1, perUnitUsage: false, propertyUnitPriceMonthly: 4, propertyQuantity: 3 }));
    expect(await screen.findByText(i18n.t('commercial.addonProcessing'))).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
    api.getSubscription.mockResolvedValue({ planTier: 'Pro', status: 'active', billablePropertyCount: 3, enabledAddons: ['crm', 'channels'] });
    await waitFor(() => expect(toast.success).toHaveBeenCalled(), { timeout: 5000 });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('marketplace-addon-channels-status')).toHaveTextContent('Attivo');
  });

  it('opens the payment confirmation URL without granting access when the purchase needs authentication', async () => {
    const paymentUrl = 'https://invoice.stripe.com/example';
    api.buyOrgAddon.mockResolvedValue({ status: 'payment_required', paymentUrl });
    renderGroup();

    fireEvent.click(await screen.findByTestId('marketplace-addon-revenue-action'));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: "Aggiungi all'abbonamento" }));

    await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith(paymentUrl));
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByTestId('marketplace-addon-revenue-status')).toHaveTextContent('Non attivo');
  });

  it('carries the Starter quote from the Marketplace to purchase and shows the SDI prerequisite', async () => {
    api.getSubscription.mockResolvedValue({ planTier: 'Starter', status: 'active', enabledAddons: [] });
    api.getOrgAddons.mockResolvedValue([
      { ...base, code: 'fiscal', priceMonthly: 5 },
      { ...base, code: 'sdi', state: 'unavailable', reason: 'requires_other', requires: ['fiscal'] },
      { ...base, code: 'revenue', state: 'unavailable', reason: 'plan_too_low' },
    ]);
    api.buyOrgAddon.mockResolvedValue({ status: 'processing' });
    const client = new QueryClient();
    client.setQueryData(delegationKey(false), {});
    renderGroup(client);

    fireEvent.click(await screen.findByTestId('marketplace-addon-fiscal-action'));
    expect(screen.getByTestId('marketplace-addon-sdi-reason')).toHaveTextContent('Documenti fiscali');
    expect(screen.queryByTestId('marketplace-addon-revenue-action')).toBeNull();
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: "Aggiungi all'abbonamento" }));
    await waitFor(() => expect(api.buyOrgAddon).toHaveBeenCalledWith('fiscal', { planTier: 'Starter', unitPriceMonthly: 5, quantity: 1, perUnitUsage: false }));
    expect(toast.success).not.toHaveBeenCalled();
    expect(client.getQueryState(delegationKey(false))?.isInvalidated).toBe(false);
    api.getSubscription.mockResolvedValue({ planTier: 'Starter', status: 'active', enabledAddons: ['fiscal'] });
    await waitFor(() => expect(client.getQueryState(delegationKey(false))?.isInvalidated).toBe(true));
  });

  it('sends an agency to its plan to review the agency pricing before purchase', async () => {
    api.getSubscription.mockResolvedValue({ planTier: 'Agency', status: 'active', enabledAddons: [] });
    renderGroup();

    expect(await screen.findByTestId('marketplace-addon-revenue-plan')).toHaveAttribute('href', '/app/short-rent/settings/plan');
    expect(screen.queryByTestId('marketplace-addon-revenue-action')).toBeNull();
  });

  it.each(['Starter', 'Agency'])('routes Base 3.3 %s extras to billing with the correct units', async planTier => {
    workspace.contexts = [{ contextKey: 'account', roleKey: 'org_owner' }];
    api.getSubscription.mockResolvedValue({ planTier, commercialCatalog: 4, status: 'active', enabledAddons: ['channels'] });
    api.getOrgAddons.mockResolvedValue([
      { ...base, code: 'ai', priceMonthly: 9 },
      { ...base, code: 'sdi', priceMonthly: 16.9, includedMonthlySends: 50 },
      { ...base, code: 'channels', priceMonthly: null, includedInPlan: true, state: 'active' },
    ]);
    renderGroup();
    expect(await screen.findByTestId('marketplace-addon-ai-plan')).toHaveAttribute('href', '/app/account/billing');
    expect(screen.getByTestId('marketplace-addon-sdi-plan')).toHaveAttribute('href', '/app/account/billing');
    expect(screen.getByTestId('marketplace-addon-ai-price')).toHaveTextContent(/9,00\s€ al mese per organizzazione/);
    expect(screen.getByTestId('marketplace-addon-sdi-price')).toHaveTextContent(/16,90\s€ al mese per partita IVA/);
    expect(screen.getByTestId('marketplace-addon-sdi')).toHaveTextContent('50 fatture al mese per partita IVA');
    expect(screen.getByTestId('marketplace-addon-sdi')).not.toHaveTextContent('Per tutta l\'organizzazione');
    expect(screen.getByTestId('marketplace-addon-channels')).not.toHaveTextContent('per ogni immobile');
    expect(screen.queryByTestId('marketplace-addon-ai-action')).toBeNull();
    expect(screen.queryByTestId('marketplace-addon-sdi-action')).toBeNull();
    expect(api.buyOrgAddon).not.toHaveBeenCalled();
  });

  it('lets billing admins manage active Base SDI and keeps the pricing visible to collaborators without subscription access', async () => {
    api.getSubscription.mockResolvedValue({ planTier: 'Starter', commercialCatalog: 4, status: 'active', enabledAddons: ['sdi'] });
    api.getOrgAddons.mockResolvedValue([{ ...base, code: 'sdi', state: 'active', priceMonthly: 16.9, includedMonthlySends: 50 }]);
    const owner = renderGroup();
    expect(await screen.findByTestId('marketplace-addon-sdi-plan')).toHaveAttribute('href', '/app/short-rent/settings/plan');
    owner.unmount();
    api.getSubscription.mockClear();
    workspace.contexts = [{ contextKey: 'short-rent', roleKey: 'collaborator' }];
    const client = new QueryClient();
    client.setQueryData(['me'], { commercialCatalog: 4 });
    renderGroup(client);
    expect(await screen.findByTestId('marketplace-addon-sdi-price')).toHaveTextContent('per partita IVA');
    expect(screen.queryByTestId('marketplace-addon-sdi-plan')).toBeNull();
    expect(screen.queryByTestId('marketplace-addon-sdi-action')).toBeNull();
    expect(api.getSubscription).not.toHaveBeenCalled();
  });

  it('turns on an add-on the plan includes without talking about a price', async () => {
    api.buyOrgAddon.mockResolvedValue({ status: 'already_active' });
    renderGroup();

    fireEvent.click(await screen.findByTestId('marketplace-addon-direct-booking-action'));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('il costo dell\'abbonamento non cambia');
    expect(within(dialog).queryByTestId('addon-dialog-total')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Attiva' }));
    await waitFor(() => expect(api.buyOrgAddon).toHaveBeenCalledWith('direct-booking', { planTier: 'Pro', unitPriceMonthly: 0, quantity: 1, perUnitUsage: false }));
  });

  it('keeps the dialog open and says why when the server refuses', async () => {
    const response = { status: 422, data: { code: 'addon_plan_too_low' } } as AxiosResponse;
    api.buyOrgAddon.mockRejectedValue(new AxiosError('refused', 'ERR_BAD_REQUEST', undefined, undefined, response));
    renderGroup();

    fireEvent.click(await screen.findByTestId('marketplace-addon-revenue-action'));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: "Aggiungi all'abbonamento" }));

    expect(await screen.findByTestId('addon-dialog-error')).toHaveTextContent('Gli add-on richiedono il piano Pro o superiore.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('shows the price but no button to who does not manage the billing', async () => {
    workspace.contexts = [{ contextKey: 'short-rent', roleKey: 'collaborator' }];
    renderGroup();

    expect(await screen.findByTestId('marketplace-addon-revenue-price')).toHaveTextContent('29,00');
    expect(screen.queryByTestId('marketplace-addon-revenue-action')).toBeNull();
    expect(screen.getByTestId('marketplace-addon-revenue-admin-only')).toBeInTheDocument();
  });

  it('shows nothing for an organization that has no add-ons to buy', async () => {
    api.getOrgAddons.mockResolvedValue([]);
    const { container } = renderGroup();

    await waitFor(() => expect(api.getOrgAddons).toHaveBeenCalled());
    await waitFor(() => expect(container.querySelector('[data-testid="marketplace-group-subscriptionAddons"]')).toBeNull());
  });

  it('shows a retry instead of breaking the page when the add-ons cannot be read', async () => {
    api.getOrgAddons.mockRejectedValue(new Error('unexpected response'));
    renderGroup();

    expect(await screen.findByTestId('marketplace-group-subscriptionAddons')).toBeInTheDocument();
    expect(screen.queryByTestId('marketplace-addon-revenue')).toBeNull();
  });
});
