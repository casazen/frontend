import type { InternalAxiosRequestConfig } from 'axios';

export const SUPPLIER_DELEGATION_HEADER = 'X-Casazen-Delegated-Supplier';

export interface SupplierDelegation {
  trustedSupplierId: string;
  supplierOrgId: string;
  supplierName: string;
}

let current: SupplierDelegation | null = null;
const listeners = new Set<() => void>();

export function getSupplierDelegation(): SupplierDelegation | null {
  return current;
}

export function setSupplierDelegation(delegation: SupplierDelegation | null): void {
  current = delegation;
  listeners.forEach((listener) => listener());
}

export function subscribeSupplierDelegation(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Only the supplier routes the backend lets an agency open on a supplier's behalf carry the header: the rest of the app keeps
// answering as the agency while the delegated portal is open.
const DELEGABLE_URL = /^\/?(?:api\/)?(?:supplier\/|service-requests\/[^/?#]+\/(?:take|start|checklist|photos|complete)(?:[?#]|$))/;

export function isDelegableUrl(url: string | undefined): boolean {
  return url !== undefined && DELEGABLE_URL.test(url);
}

export function attachSupplierDelegation(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  if (current && isDelegableUrl(config.url)) config.headers.set(SUPPLIER_DELEGATION_HEADER, current.supplierOrgId);
  return config;
}
