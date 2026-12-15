import { ApiClient } from './client';

export type SupplierSdiPlan = 'business' | 'pro';

interface SdiModulePlan {
  code: SupplierSdiPlan;
  monthlyPrice: number;
  monthlyDocuments: number;
  available: boolean;
}

export interface SdiModule {
  plans?: SdiModulePlan[] | null;
  activePlan?: SupplierSdiPlan | null;
  active: boolean;
  available: boolean;
  sandbox: boolean;
  issuerProfileId: string | null;
  monthlyDocuments: number;
  topUpDocuments: number;
  monthlyPrice: number;
  topUpPrice: number;
  extraDocuments: number;
  version: string;
  reason: string | null;
}

const path = (supplier: boolean) => supplier ? '/supplier/billing/sdi-module' : '/billing/sdi-module';

export const sdiModuleApi = {
  supplierPortal: () => ApiClient.post<{ url: string }>(path(true) + '/portal'),
  offer: (supplier: boolean, issuerProfileId?: string | null) =>
    ApiClient.get<SdiModule>(path(supplier), issuerProfileId ? { issuerProfileId } : undefined),
  checkout: (supplier: boolean, order: { issuerProfileId: string; version: string; kind: 'subscription' | 'topup'; plan?: SupplierSdiPlan }) =>
    ApiClient.post<{ url: string }>(path(supplier) + '/checkout', order),
};
