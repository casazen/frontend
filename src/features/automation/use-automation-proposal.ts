import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useAutomationProposals } from '@/queries/use-host-automations';
import type { HostAutomationProposal } from '@/types/host-automation.types';
import { HOST_KIND_OF, type HostKind } from './automation-model';

/** What the automation prepared for this very work, if any: the booking, or the version of the document of the owner. */
export function useAutomationProposal(kind: HostKind, subjectId: string | null | undefined): HostAutomationProposal | undefined {
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const proposals = useAutomationProposals(Boolean(subjectId) && flags.dashboardTodayCards && hasPermission('short-rent', 'property.write'));
  return (Array.isArray(proposals.data) ? proposals.data : []).find((item) => item.kind === HOST_KIND_OF[kind] && item.subjectId === subjectId);
}
