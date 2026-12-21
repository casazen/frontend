import { useContext } from 'react';
import { staffAccess } from '@/config/staff-paths';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

export function useStaffAccess() {
  const workspace = useContext(WorkspaceContext);
  const { flags } = useFeatureFlags();
  return staffAccess(workspace?.hasPermission, flags, useCommercialRouteAccess());
}
