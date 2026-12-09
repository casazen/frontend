import type { ReactNode } from 'react';
import { useCurrentUser } from '@/queries/use-users';
import { AgencyLogoContext, agencyLogoOf } from '../lib/site-logo';

export function AgencyLogoProvider({ children }: { children: ReactNode }) {
  const { org } = useCurrentUser();
  return <AgencyLogoContext.Provider value={agencyLogoOf(org)}>{children}</AgencyLogoContext.Provider>;
}
