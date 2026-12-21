export const LONG_RENT_TENANTS_PATH = '/app/long-rent/tenants';
export const TENANT_DRAWER_KIND = 'tenant';
export const TENANTS_PAGE_SIZE = 25;

export function longRentTenantPath(id: string): string {
  return `${LONG_RENT_TENANTS_PATH}/${encodeURIComponent(id)}`;
}
