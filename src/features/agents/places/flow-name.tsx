import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AGENTS_PATH, agentFlowPath } from '../agents-paths';
import { LINK_BUTTON } from '../components/agent-looks';
import { useAgentsOn } from '../use-agents-on';
import { useFlowOfRoutine } from './flow-of-routine';

/** Under a scheduled message: the flow that will send it. */
export function FlowOfRoutine({ routineId }: { routineId: string | null }) {
  return useAgentsOn().on && routineId ? <FlowLink routineId={routineId} /> : null;
}

function FlowLink({ routineId }: { routineId: string }) {
  const { t } = useTranslation();
  const flow = useFlowOfRoutine()(routineId);
  return flow ? <Link to={agentFlowPath(AGENTS_PATH, flow.id)} className={LINK_BUTTON} data-testid="message-flow">{t('agents.places.flowNamed', { name: flow.name })}</Link> : null;
}
