import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DeskSection } from '@/components/shared/desk/desk';
import { Button } from '@/components/ui/button';
import { useAgentRun, useAgentRuns, useTakeOverAgentRun } from '@/queries/agents.queries';
import type { ServiceRequest } from '@/types/service-request';
import { isOpenRun } from '../agents-model';
import { AGENTS_PATH, agentFlowPath, agentRunPath } from '../agents-paths';
import { useAgentsOn } from '../use-agents-on';
import { useCleaningFlow } from './flow-of-routine';

/** In a request to a supplier: which flow asked for it, its job, and the way to do the rest by hand. */
export function RequestOrigin({ request }: { request: ServiceRequest }) {
  return useAgentsOn().on ? <Origin request={request} /> : null;
}

function Origin({ request }: { request: ServiceRequest }) {
  const { t } = useTranslation();
  const { canWrite } = useAgentsOn();
  const cleaning = useCleaningFlow();
  // A routine that opens the request is the first step of a flow: its job is the one on the same stay.
  const byRoutine = Boolean(!request.agentRunId && request.createdByCleaningRoutine && request.bookingId && cleaning);
  const ofStay = useAgentRuns({ subjectId: request.bookingId ?? undefined, flowId: cleaning?.id }, byRoutine);
  const runId = request.agentRunId ?? (byRoutine ? ofStay.data?.[0]?.id : undefined);
  const run = useAgentRun(runId ?? '', Boolean(runId));
  const job = run.data;
  const takeOver = useTakeOverAgentRun();

  const flowName = job?.flowName ?? (request.createdByCleaningRoutine ? cleaning?.name : undefined);
  if (!flowName) return null;
  const agent = job?.steps.filter(({ kind, actor }) => kind === 'agent' && actor).at(-1)?.actor;
  return (
    <DeskSection title={t('agents.places.requestedBy')} testId="request-origin">
      <p className="text-sm font-semibold wrap-anywhere">{agent ? t('agents.places.agentOf', { name: agent, flow: flowName }) : flowName}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {job ? <Button asChild variant="outline" className="min-h-11 bg-card"><Link to={agentRunPath(AGENTS_PATH, job.id)}>{t('agents.places.openRun')}</Link></Button>
          : cleaning ? <Button asChild variant="outline" className="min-h-11 bg-card"><Link to={agentFlowPath(AGENTS_PATH, cleaning.id)}>{t('agents.places.openFlow')}</Link></Button> : null}
        {job && canWrite && isOpenRun(job.status) ? <Button type="button" variant="outline" className="min-h-11 bg-card" loading={takeOver.isPending} onClick={() => takeOver.mutate(job.id)} data-testid="request-take-over">{t('agents.run.takeOver')}</Button> : null}
      </div>
    </DeskSection>
  );
}
