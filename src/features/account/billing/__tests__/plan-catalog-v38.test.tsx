import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { usePlanTierLabel } from '@/hooks/use-plan-tier-label';
import type { BillingPlan } from '@/types';
import { baseOfferPrice } from '../account-billing-model';

const api = vi.hoisted(() => ({ getPlans: vi.fn() }));
vi.mock('@/api/billing.api', () => ({ BillingApi: api }));

const plan = (overrides: Partial<BillingPlan> = {}): BillingPlan => ({
  tier: 'Starter', displayName: 'Host Base', priceMonthly: 0, currency: 'EUR', unitAllowance: -1, features: [], purchasable: true, ...overrides,
});

const host = plan({ baseOffer: { audience: 'host', legacy: false, firstPropertyPriceMonthly: 12, extraPropertyPriceMonthly: 4, activeApartmentPriceMonthly: null, currency: 'EUR', pricesIncludeVat: false } });
const agency = plan({ tier: 'Agency', displayName: 'Agency Base', baseOffer: { audience: 'agency', legacy: false, firstPropertyPriceMonthly: null, extraPropertyPriceMonthly: null, activeApartmentPriceMonthly: 14, currency: 'EUR', pricesIncludeVat: false } });

function wrapper(v38: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const flags = { flags: { ...DEFAULT_FEATURE_FLAGS, planCatalogV38: v38 }, isLoading: false };
  return ({ children }: { children: ReactNode }) =>
    createElement(FeatureFlagsContext.Provider, { value: flags }, createElement(QueryClientProvider, { client }, children));
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});
afterEach(() => cleanup());

describe('baseOfferPrice', () => {
  it('reads the host and agency amounts the server gives', () => {
    expect(baseOfferPrice(host, 'it')).toMatchObject({ kind: 'host' });
    expect(i18n.t('accountBilling.compare.baseOffer.host', baseOfferPrice(host, 'it') ?? {}).replace(/\s/g, ' ')).toBe('12 € al mese + 4 € per immobile in più');
    expect(i18n.t('accountBilling.compare.baseOffer.agency', baseOfferPrice(agency, 'it') ?? {}).replace(/\s/g, ' ')).toBe('14 € per appartamento attivo al mese');
  });

  it('has no phrase for an earlier offer or a missing amount', () => {
    expect(baseOfferPrice(plan({ tier: 'Pro', baseOffer: { audience: 'host', legacy: true, currency: 'EUR', pricesIncludeVat: false } }), 'it')).toBeNull();
    expect(baseOfferPrice(plan(), 'it')).toBeNull();
  });
});

describe('usePlanTierLabel', () => {
  it('uses the name of the API with the flag on', async () => {
    api.getPlans.mockResolvedValue([plan({ displayName: 'Host Base API' })]);
    const { result } = renderHook(() => usePlanTierLabel(), { wrapper: wrapper(true) });
    await waitFor(() => expect(result.current('Starter')).toBe('Host Base API'));
    expect(result.current('Scale')).toBe(i18n.t('plan.tier.Scale'));
  });

  it('keeps the client labels and asks nothing with the flag off', () => {
    const { result } = renderHook(() => usePlanTierLabel(), { wrapper: wrapper(false) });
    expect(result.current('Starter')).toBe(i18n.t('plan.tier.Starter'));
    expect(api.getPlans).not.toHaveBeenCalled();
  });
});
