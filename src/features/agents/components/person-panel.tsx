import { useState } from 'react';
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
import { REJECT_OPTION, RejectReason } from './reject-reason';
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
  const [refusal, setRefusal] = useState<'closed' | 'open' | 'left'>('closed');
  const { question } = run;
  const options = orderedOptions(question.options);
  const attempts = detail.data ? attemptsOf(detail.data) : { rows: [], reminders: 0 };
  const rejecting = refusal === 'open' ? options.find((option) => option.key === REJECT_OPTION) : undefined;
  const send = (option: string, reason?: string) =>
    answer.mutate({ id: run.id, answer: { waitId: question.id, option, ...(reason ? { reason } : {}) } }, { onSuccess: onClose });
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
      footer={rejecting ? undefined : (
        <>
          {options.length < 2 ? <Button asChild variant="outline"><Link to={agentRunPath(base, run.id)}>{t('agents.person.seeJob')}</Link></Button> : null}
          {options.map((option) => (
            <Button key={option.key} type="button" variant={option.primary ? 'default' : 'outline'} disabled={answer.isPending} className="h-auto whitespace-normal"
              autoFocus={refusal === 'left' && option.key === REJECT_OPTION}
              onClick={() => (option.key === REJECT_OPTION ? setRefusal('open') : send(option.key))}>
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
      {rejecting ? <RejectReason label={rejecting.label} busy={answer.isPending} onBack={() => setRefusal('left')} onReject={(reason) => send(rejecting.key, reason)} /> : null}
    </AgentPanel>
  );
}
