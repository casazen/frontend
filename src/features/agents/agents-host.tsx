import { lazy, Suspense } from 'react';
import { useAgentsOn } from './use-agents-on';

const AgentsOverlay = lazy(() => import('./nudges/agents-overlay'));

/** In the shell of the work area and of the administration: the panels and the notices of the agents, whatever page is open. */
export function AgentsHost() {
  const { on } = useAgentsOn();
  return on ? <Suspense fallback={null}><AgentsOverlay /></Suspense> : null;
}
