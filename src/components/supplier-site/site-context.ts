import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import type { SupplierShowcaseDto } from '@/api/public-supplier.api';
import type { SiteModel } from '@/lib/supplier-site/site-model';
import { siteThemeProps, type SiteThemeProps } from '@/lib/supplier-site/style-config';

export interface SupplierSiteContextValue {
  slug: string;
  showcase: SupplierShowcaseDto;
  model: SiteModel;
}

export const SupplierSiteContext = createContext<SupplierSiteContextValue | null>(null);

export function useSupplierSite(): SupplierSiteContextValue {
  const value = useContext(SupplierSiteContext);
  if (!value) throw new Error('useSupplierSite must be used inside SupplierSiteShell');
  return value;
}

// Like useSiteMoney, it does not need the shell: a dialog opened outside it keeps the default look.
export function useSiteDialogTheme(): SiteThemeProps | undefined {
  const model = useContext(SupplierSiteContext)?.model;
  return model ? siteThemeProps(model.style, model.font, model.buttonColor) : undefined;
}

export function useSiteMoney(currency?: string | null): (cents: number) => string {
  const { i18n } = useTranslation();
  const fromSite = useContext(SupplierSiteContext)?.showcase.currency;
  return (cents) => formatMoney(cents, i18n.language, currency ?? fromSite);
}
