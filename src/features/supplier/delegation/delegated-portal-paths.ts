export const TRUSTED_SUPPLIERS_PATH = '/app/short-rent/trusted-suppliers';

export function delegatedPortalBase(trustedSupplierId: string): string {
  return `${TRUSTED_SUPPLIERS_PATH}/${encodeURIComponent(trustedSupplierId)}/portal`;
}
