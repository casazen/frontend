import { MODULES, SUPPLIER_PLANS as catalog } from './site-pricing';

export type SupplierTier = Capitalize<typeof catalog[number]['id']>;
export const SUPPLIER_PLANS = catalog.map(({ id, monthly }) => ({
  id: (id[0].toUpperCase() + id.slice(1)) as SupplierTier,
  monthly,
}));
export const monthlySupplierPrice = (plan: typeof SUPPLIER_PLANS[number], ai: boolean) =>
  plan.monthly + (ai && plan.id !== 'Free' ? MODULES.ai.monthly : 0);
