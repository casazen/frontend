import { ContextRouteGuard } from '@/components/auth/context-route-guard';
import { AgentFlowPage } from './agent-flow-page';
import { AgentRunPage } from './agent-run-page';
import { AGENTS_READ_PERMISSION } from './agents-paths';

function guarded(page: React.ReactNode) {
  return (
    <ContextRouteGuard contextKey="short-rent" requiredPermissions={[AGENTS_READ_PERMISSION]} featureFlag="agentEngine">
      {page}
    </ContextRouteGuard>
  );
}

export function AgentFlowSettingsPage() {
  return guarded(<AgentFlowPage />);
}

export function AgentRunSettingsPage() {
  return guarded(<AgentRunPage />);
}
