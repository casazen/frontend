import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAgentRun, useTakeOverAgentRun } from '@/queries/agents.queries';
import { isOpenRun } from '../agents-model';
import { AGENTS_PATH, agentRunPath } from '../agents-paths';
import { LINK_BUTTON } from '../components/agent-looks';
import { useAgentsOn } from '../use-agents-on';

interface AgentReplyProps {
  agent: { name: string; runId: string };
  canReply: boolean;
}

/** Under a message an agent wrote: the person can answer from here on, and the agent stops. */
export function AgentReply({ agent, canReply }: AgentReplyProps) {
  return useAgentsOn().on ? <Reply agent={agent} canReply={canReply} /> : null;
}

function Reply({ agent, canReply }: AgentReplyProps) {
  const { t } = useTranslation();
  const { canWrite } = useAgentsOn();
  const run = useAgentRun(agent.runId);
  const takeOver = useTakeOverAgentRun();
  return (
    <div className="flex flex-wrap gap-x-4" data-testid="agent-reply">
      {canReply && canWrite && run.data && isOpenRun(run.data.status) ? (
        <button type="button" className={LINK_BUTTON} disabled={takeOver.isPending} onClick={() => takeOver.mutate(agent.runId)} data-testid="agent-reply-yourself">{t('agents.places.replyYourself')}</button>
      ) : null}
      <Link to={agentRunPath(AGENTS_PATH, agent.runId)} className={LINK_BUTTON}>{t('agents.places.openRun')}</Link>
    </div>
  );
}
