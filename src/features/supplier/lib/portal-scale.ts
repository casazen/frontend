import { useLayoutEffect } from 'react';

export const SUPPLIER_SCALE_ATTRIBUTE = 'data-supplier-scale';

/**
 * Boards 63, 64 and 69: with the new supplier portal the cards of the portal and of the supplier's public site take the radii and
 * shadows of the app. The mark goes on <html> because dialogs and sheets render in portals outside the page; the styles that read
 * it are in `workspace.css` and `supplier-site.css`.
 */
export function useSupplierPortalScale(enabled: boolean) {
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    const root = document.documentElement;
    root.setAttribute(SUPPLIER_SCALE_ATTRIBUTE, 'app');
    return () => root.removeAttribute(SUPPLIER_SCALE_ATTRIBUTE);
  }, [enabled]);
}
