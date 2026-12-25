import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAgentRun, useAnswerAgentRun } from '@/queries/agents.queries';
import { attemptsOf, momentText, orderedOptions, type AskingRun } from '../agents-model';
import { agentRunPath } from '../agents-paths';
import { useAgentsBase } from '../use-agents-base';
import { AgentPanel, PanelAlert } from './agent-panel';
import { FactList } from './agent-parts';
import { useAgentText } from '../use-agent-text';

interface PersonPanelProps {
  run: AskingRun;
  onClose: () => void;
}

/** CasaZen tried and stops: what is missing, who was asked, and the choices left to a person. */
export function PersonPanel({ run, onClose }: PersonPanelProps) {
  const { t, i18n } = useTranslation();
  const say = useAgentText();
  const base = useAgentsBase();
  const detail = useAgentRun(run.id);
  const answer = useAnswerAgentRun();
  const { question } = run;
  const options = orderedOptions(question.options);
  const attempts = detail.data ? attemptsOf(detail.data) : { rows: [], reminders: 0 };
  const facts = [
    ...attempts.rows.map((row) => ({ key: String(row.key), term: row.who, value: row.answer ?? say(momentText(row.at, i18n.language)) })),
    ...(attempts.reminders > 0 ? [{ key: 'reminders', term: t('agents.person.attempts'), value: t('agents.person.reminders', { count: attempts.reminders }) }] : []),
  ];

  return (
    <AgentPanel
      title={t('agents.person.title', { subject: run.subject?.label ?? run.flowName })}
      busy={answer.isPending}
      onClose={onClose}
      testId="agent-person-panel"
      footer={(
        <>
          {options.length < 2 ? <Button asChild variant="outline"><Link to={agentRunPath(base, run.id)}>{t('agents.person.seeJob')}</Link></Button> : null}
          {options.map((option) => (
            <Button key={option.key} type="button" variant={option.primary ? 'default' : 'outline'} disabled={answer.isPending} className="h-auto whitespace-normal"
              onClick={() => answer.mutate({ id: run.id, answer: { waitId: question.id, option: option.key } }, { onSuccess: onClose })}>
              {option.label}
            </Button>
          ))}
        </>
      )}
    >
      <PanelAlert tone="danger" title={question.title}>{question.detail}</PanelAlert>
      {detail.isPending ? (
        <div role="status" className="space-y-2"><Skeleton className="h-5" /><Skeleton className="h-5" /><span className="sr-only">{t('agents.loading')}</span></div>
      ) : facts.length > 0 ? <FactList facts={facts} /> : null}
    </AgentPanel>
  );
}
