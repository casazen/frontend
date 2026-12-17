import { createContext, useContext } from 'react';
import type { SupplierDelegation } from '@/lib/supplier-delegation';
import { OWN_SUPPLIER_PORTAL_PATHS, type SupplierPortalPaths } from '../services/lib/service-paths';

export interface SupplierPortal {
  paths: SupplierPortalPaths;
  delegation: SupplierDelegation | null;
}

export const SupplierPortalContext = createContext<SupplierPortal>({ paths: OWN_SUPPLIER_PORTAL_PATHS, delegation: null });

export function useSupplierPortal(): SupplierPortal {
  return useContext(SupplierPortalContext);
}
