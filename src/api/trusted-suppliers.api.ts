import { ApiClient } from './client';

export interface TrustedSupplier {
  id: string;
  supplierOrgId: string;
  supplierName?: string | null;
  hostOrigin?: boolean;
  autoAcceptEnabled: boolean;
  assignedPropertyIds: string[];
  priority: number;
  visibleInMarketplace: boolean;
  delegatedAccessEnabled?: boolean;
  createdAt: string;
}

export interface InviteSupplierDto {
  vatNumber?: string;
  fiscalCode?: string;
  phone?: string;
  email: string;
  propertyIds: string[];
  delegatedAccess?: boolean;
}

export const trustedSuppliersApi = {
  getAll: () => ApiClient.get<TrustedSupplier[]>('/trusted-suppliers'),

  invite: (data: InviteSupplierDto) => ApiClient.post<void>('/trusted-suppliers/invite', data),

  updateAutoAccept: (id: string, enabled: boolean) =>
    ApiClient.put<void>(`/trusted-suppliers/${id}/auto-accept`, { enabled }),

  updateDelegatedAccess: (id: string, enabled: boolean) =>
    ApiClient.put<void>(`/trusted-suppliers/${id}/delegated-access`, { enabled }),

  remove: (id: string) => ApiClient.delete<void>(`/trusted-suppliers/${id}`),
};
