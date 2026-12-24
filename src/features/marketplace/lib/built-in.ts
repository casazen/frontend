import type { MarketplaceCardStatus } from '@/types';
import type { IntegrationId, IntegrationStatus } from './use-integrations';

/** The kind that names in the address (`?entry=`) what CasaZen connects by itself: the catalog of the server does not have it. */
export const BUILT_IN_KIND = 'BuiltIn';

export const builtInKey = (id: IntegrationId) => `marketplace.integrations.items.${id}`;

export function builtInStatusOf(status: IntegrationStatus): MarketplaceCardStatus | null {
  switch (status) {
    case 'active':
      return 'Active';
    case 'pending':
      return 'Pending';
    case 'inactive':
      return 'NotActive';
    default:
      return null;
  }
}
