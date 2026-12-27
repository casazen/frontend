import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useAgentOverview } from '@/queries/agents.queries';
import { deadlineText, isAsking, mayAnswer, type AskingRun } from '../agents-model';
import { AGENTS_PATH, agentRunPath, agentTabPath } from '../agents-paths';
import { AgentCard, Row, RowList } from '../components/agent-parts';
import { useAgentText } from '../use-agent-text';
import { portalInputOf } from '../portals/portal-model';
import { useOpenPortal } from '../portals/use-open-portal';
import { useAgentsOn } from '../use-agents-on';
import { useActiveFlows } from './use-active-flows';

const SHOWN = 3;

/** On the Cruscotto: the decisions that wait for the person, then how many flows work. Nothing to say, nothing shown. */
export function TodayAgents() {
  return useAgentsOn().on ? <Today /> : null;
}

function Today() {
  const { t, i18n } = useTranslation();
  const say = useAgentText();
  const { canWrite } = useAgentsOn();
  const { data: overview } = useAgentOverview();
  const { active } = useActiveFlows();
  if (!overview) return null;
  const asking = overview.questions.filter(isAsking);
  if (asking.length === 0 && active === 0) return null;
  return (
    <AgentCard testId="today-agents" title={t('nav.agents')}>
      <RowList>
        {asking.slice(0, SHOWN).map((run) => (
          <Row
            key={run.id}
            title={run.question.title}
            detail={[run.flowName, say(deadlineText(run.question.deadline ?? run.deadline, i18n.language))].filter(Boolean).join(' · ')}
            end={<Answer run={run} canAnswer={mayAnswer(run.question, canWrite)} />}
          />
        ))}
        {asking.length > SHOWN ? (
          <Row title={t('agents.places.moreDecisions', { count: asking.length - SHOWN })} end={<See to={AGENTS_PATH} />} />
        ) : null}
        {active > 0 ? <Row title={t('agents.places.activeFlows', { count: active })} detail={t('agents.places.doneToday', { count: overview.counts.runsToday })} end={<See to={agentTabPath(AGENTS_PATH, 'runs')} />} /> : null}
      </RowList>
    </AgentCard>
  );
}

function Answer({ run, canAnswer }: { run: AskingRun; canAnswer: boolean }) {
  const { t } = useTranslation();
  const openPortal = useOpenPortal();
  const portal = portalInputOf(run.question);
  if (portal && canAnswer && openPortal) {
    return <Button type="button" size="sm" className="min-h-11 max-md:w-full" aria-haspopup="dialog" onClick={() => openPortal(portal.value.connectionId)}>{t('agents.places.answer')}</Button>;
  }
  return (
    <Button asChild size="sm" variant={canAnswer ? 'default' : 'outline'} className="min-h-11 max-md:w-full">
      <Link to={agentRunPath(AGENTS_PATH, run.id)}>{t(canAnswer ? 'agents.places.answer' : 'agents.question.see')}</Link>
    </Button>
  );
}

function See({ to }: { to: string }) {
  const { t } = useTranslation();
  return <Button asChild size="sm" variant="outline" className="min-h-11 max-md:w-full"><Link to={to}>{t('agents.question.see')}</Link></Button>;
}
