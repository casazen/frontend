import { MODULES } from './site-pricing';

export const SUPPLIER_PLANS = [
  { id: 'Free', cents: 0 },
  { id: 'Smart', cents: 690 },
  { id: 'Business', cents: 1290 },
  { id: 'Pro', cents: 1890 },
] as const;
export type SupplierTier = typeof SUPPLIER_PLANS[number]['id'];
export const monthlySupplierPrice = (plan: typeof SUPPLIER_PLANS[number], ai: boolean) =>
  plan.cents / 100 + (ai && plan.id !== 'Free' ? MODULES.ai.monthly : 0);
