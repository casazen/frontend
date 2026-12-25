import { useLocation } from 'react-router-dom';
import { useWorkspace } from '@/hooks/use-workspace';
import { canManageSettings } from '@/features/settings-center/settings-access';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { AGENTS_WRITE_PERMISSION, agentsBase } from './agents-paths';

export function useAgentsBase(): string {
  return agentsBase(useLocation().pathname);
}

export function useAgentAccess() {
  const { contexts, hasPermission } = useWorkspace();
  return {
    canWrite: hasPermission('short-rent', AGENTS_WRITE_PERMISSION),
    /** The rules for everybody and the addresses of the webhooks: the owner and the administrators only. */
    canManage: canManageSettings(hasPermission) || isOrgBillingAdmin(contexts),
  };
}
