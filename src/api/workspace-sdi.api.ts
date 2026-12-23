import { ApiClient } from '@/api/client';

export interface WorkspaceSdiSettings {
  version: string;
  sandbox: boolean;
  hasToken: boolean;
  tokenSetAt?: string | null;
  updatedAt?: string | null;
  updatedByName?: string | null;
  enabled: boolean;
  preservationExternal: boolean;
  platformIssuerReady: boolean;
  checked: boolean;
  monthlyDocuments: number;
  monthlyPrice: number;
  topUpDocuments: number;
  topUpPrice: number;
  monthlyPriceId: string;
  supplierBusinessPrice: number;
  supplierBusinessDocuments: number;
  supplierBusinessPriceId: string;
  supplierProPrice: number;
  supplierProDocuments: number;
  supplierProPriceId: string;
  topUpPriceId: string;
  operationCost: number;
  annualCost: number;
  activeIssuers: number;
  used: number;
  estimatedCost: number;
  estimatedRevenue: number;
  estimatedMargin: number;
}

export type WorkspaceSdiUpdate = Omit<WorkspaceSdiSettings,
  'sandbox' | 'hasToken' | 'platformIssuerReady' | 'checked' | 'activeIssuers' | 'used' | 'estimatedCost' | 'estimatedRevenue' | 'estimatedMargin'
> & { token?: string; clearToken?: boolean };

export interface ServiceIssuer {
  id: string;
  orgName: string;
  vatSuffix: string;
  activatedAt: string;
  active: boolean;
  used: number;
}

export interface WorkspaceSdiIssuer {
  profileId: string;
  name: string;
  vat: string;
  owner: boolean;
  delegated: boolean;
  active: boolean;
  used: number;
  included: number;
  extra: number;
  remaining: number;
}

export interface WorkspaceSdiStatus {
  available: boolean;
  sandbox: boolean;
  addonActive: boolean;
  delegated: boolean;
  issuers: WorkspaceSdiIssuer[];
  topUpPrice: number;
  topUpDocuments: number;
}

export interface WorkspaceSdiResult {
  ok: boolean;
  code: string;
}

const servicePath = '/admin/workspace-sdi';
const statusPath = (supplier: boolean) => supplier ? '/supplier/fiscal/openapi' : '/fiscal/openapi';

export const WorkspaceSdiApi = {
  issuers: () => ApiClient.get<ServiceIssuer[]>(servicePath + '/issuers'),
  revokeService: (id: string) => ApiClient.post<void>(servicePath + '/issuers/' + encodeURIComponent(id) + '/revoke', {}),
  settings: () => ApiClient.get<WorkspaceSdiSettings>(servicePath + '/settings'),
  saveSettings: (body: WorkspaceSdiUpdate) => ApiClient.put<WorkspaceSdiSettings>(servicePath + '/settings', body),
  check: () => ApiClient.post<WorkspaceSdiResult>(servicePath + '/check', {}),
  status: (supplier: boolean) => ApiClient.get<WorkspaceSdiStatus>(statusPath(supplier)),
  activate: (supplier: boolean, profileId: string, email: string) =>
    ApiClient.post<WorkspaceSdiResult>(statusPath(supplier) + '/activate', { profileId, email, confirm: true }),
  revoke: (supplier: boolean, profileId: string) =>
    ApiClient.post<void>(statusPath(supplier) + '/revoke', { profileId }),
};
