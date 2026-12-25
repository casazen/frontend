import { useState } from 'react';
import { Check, CircleDashed, ListChecks, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { FilterPill, FilterRow } from '@/components/shared/filter-row';
import { NoticeBar } from '@/components/shared/notice-bar';
import { StatusPill } from '@/components/shared/status/status-pill';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { SkeletonCard } from '@/components/ui/skeleton';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getHttpStatus } from '@/lib/api-errors';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';
import { isRoundOpen, useAgentEvaluation } from '@/queries/use-agent-health';
import type { AgentEvaluationCase, AgentEvaluationDetail } from '@/types/agent-health.types';
import { AGENT_HEALTH_PATH, CASE_OUTCOMES, MINIMUM_RIGHT, caseOutcome, enoughRight, rightPercent, worstFirst, type CaseOutcome } from './health-model';
import { CardFacts, Code } from './health-parts';
import { RoundPill } from './round-parts';
import { useHealthWords } from './use-health-words';

const CASE_LOOKS: Record<CaseOutcome, { tone: StatusTone; icon: LucideIcon }> = {
  wrong: { tone: 'danger', icon: X },
  noAnswer: { tone: 'warning', icon: TriangleAlert },
  notRun: { tone: 'neutral', icon: CircleDashed },
  right: { tone: 'success', icon: Check },
};

const SHOWN_BY_THE_GOALS: ReadonlySet<string> = new Set(['below_threshold', 'out_of_limits', 'invented_data', 'duplicates']);

function Goals({ round }: { round: AgentEvaluationDetail }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const judged = round.status === 'passed' || round.status === 'failed';
  const percent = judged ? rightPercent(round) : null;
  const goals = [
    { key: 'right', value: percent === null ? '—' : words.percent(percent), ok: judged ? enoughRight(round) : null, goal: t('agents.health.tests.goal.atLeast', { value: words.percent(MINIMUM_RIGHT * 100) }) },
    ...(['outOfLimits', 'invented', 'duplicates'] as const).map((key) => ({
      key, value: words.number(round[key]), ok: round[key] > 0 ? false : judged ? true : null, goal: t('agents.health.tests.goal.zero'),
    })),
  ];
  return (
    <ul role="list" className="grid grid-cols-2 gap-2 md:gap-3.5 lg:grid-cols-4" data-testid="agent-round-goals">
      {goals.map(({ key, value, ok, goal }) => {
        const Icon = ok === null ? CircleDashed : ok ? Check : X;
        return (
          <li key={key} data-reached={ok ?? undefined} className={cn('rounded-lg border px-3.5 py-3', ok === false ? 'border-danger-border bg-danger-soft' : 'bg-card')}>
            <p className={cn('flex items-center gap-1.5 text-[13px] font-semibold', ok === null ? 'text-(--stone-700)' : ok ? 'text-success-foreground' : 'text-danger-foreground')}>
              <Icon aria-hidden="true" className="size-4 shrink-0" />{t(`agents.health.tests.goal.${key}`)}
              {ok === null ? null : <span className="sr-only">: {t(ok ? 'agents.health.tests.goal.reached' : 'agents.health.tests.goal.missed')}</span>}
            </p>
            <p className="text-[22px] font-bold leading-snug text-(--ink-900) tabular-nums">{value}</p>
            <p className="text-xs text-(--stone-700)">{goal}</p>
          </li>
        );
      })}
    </ul>
  );
}

/** With no outcome the reason says what happened; next to an outcome it is worth a line only when it adds something. */
function DoneInstead({ result: { actual, errorCode }, withCodes = false }: { result: AgentEvaluationCase; withCodes?: boolean }) {
  const words = useHealthWords();
  const code = (value: string) => (withCodes ? <Code>{value}</Code> : null);
  if (actual === 'none' && errorCode) return <>{words.problem(errorCode)}{code(errorCode)}</>;
  return (
    <>
      {words.result(actual)}{code(actual)}
      {errorCode && errorCode !== 'wrong_outcome' ? <span className="mt-1 block text-danger-foreground">{words.problem(errorCode)}{code(errorCode)}</span> : null}
    </>
  );
}

function RoundCases({ round }: { round: AgentEvaluationDetail }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const [shown, setShown] = useState<CaseOutcome | null>(null);
  const cases = worstFirst(round.results);
  const count = (outcome: CaseOutcome) => cases.filter((result) => caseOutcome(result) === outcome).length;
  const rows = shown ? cases.filter((result) => caseOutcome(result) === shown) : cases;
  const pill = (result: AgentEvaluationCase) => {
    const outcome = caseOutcome(result);
    return <StatusPill tone={CASE_LOOKS[outcome].tone} icon={CASE_LOOKS[outcome].icon} className="shrink-0 whitespace-nowrap">{t(`agents.health.tests.case.${outcome}`)}</StatusPill>;
  };
  const expected = (result: AgentEvaluationCase) => <>{words.result(result.expected)}<Code>{result.expected}</Code></>;
  const tools = (result: AgentEvaluationCase) => result.tools.length > 0 ? result.tools.map(words.tool).join(', ') : '—';
  const columns: DataColumn<AgentEvaluationCase>[] = [
    { key: 'case', header: t('agents.health.tests.case.title'), rowHeader: true, className: 'w-1/5', cell: ({ specialist, key }) => <>{words.specialist(specialist)}<Code>{key}</Code></> },
    { key: 'outcome', header: t('agents.health.tests.outcome'), cell: pill },
    { key: 'expected', header: t('agents.health.tests.case.expected'), cell: expected },
    { key: 'actual', header: t('agents.health.tests.case.actual'), cell: (result) => <DoneInstead result={result} withCodes /> },
    { key: 'tools', header: t('agents.health.tests.case.tools'), cell: (result) => <span className="text-[13px]">{tools(result)}</span> },
    { key: 'questions', header: t('agents.health.tests.case.questions'), align: 'end', cell: ({ questions }) => words.number(questions) },
    { key: 'tokens', header: t('agents.health.tokens'), align: 'end', cell: ({ tokens }) => words.number(tokens) },
    { key: 'ms', header: t('agents.health.tests.column.time'), align: 'end', cell: ({ ms }) => words.duration(ms) },
  ];
  return (
    <div className="space-y-4 max-md:space-y-3">
      <FilterRow
        label={t('agents.health.tests.case.filter')}
        pills={
          <>
            <FilterPill aria-pressed={shown === null} count={cases.length} onClick={() => setShown(null)}>{t('agents.health.tests.case.all')}</FilterPill>
            {CASE_OUTCOMES.filter((outcome) => outcome !== 'notRun' || count(outcome) > 0).map((outcome) => (
              <FilterPill key={outcome} aria-pressed={shown === outcome} count={count(outcome)} onClick={() => setShown(outcome)}>{t(`agents.health.tests.case.filterBy.${outcome}`)}</FilterPill>
            ))}
          </>
        }
      />
      <div className="overflow-clip rounded-lg border bg-card">
        <DataView
          bare
          cardsUntil="lg"
          label={t('agents.health.tests.case.list')}
          rows={rows}
          rowKey={({ key }) => key}
          columns={columns.map((column) => ({ ...column, className: cn('px-3 align-top', column.className) }))}
          empty={{ icon: ListChecks, title: t('agents.health.tests.case.none'), description: t('agents.health.tests.case.noneText') }}
          cardClassName="px-3.5 py-3"
          renderCard={(result) => (
            <>
              <div className="flex items-start justify-between gap-3"><p className="min-w-0 text-sm font-semibold">{words.specialist(result.specialist)}<Code>{result.key}</Code></p>{pill(result)}</div>
              <CardFacts facts={[
                [t('agents.health.tests.case.expectedShort'), words.result(result.expected)],
                [t('agents.health.tests.case.actualShort'), <DoneInstead key="actual" result={result} />],
                [t('agents.health.tests.case.tools'), tools(result)],
                [t('agents.health.tests.case.questions'), words.number(result.questions)],
                [t('agents.health.tokens'), words.number(result.tokens)],
                [t('agents.health.tests.column.time'), words.duration(result.ms)],
              ]} />
            </>
          )}
        />
      </div>
    </div>
  );
}

export function RoundPage({ id }: { id: string }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const { data: round, isError, error, refetch } = useAgentEvaluation(id);
  const title = round ? t(`agents.health.tests.set.${round.set}`) : t('agents.health.tests.round');
  const crumbs = [{ label: t('agents.health.tabs.tests'), to: `${AGENT_HEALTH_PATH}?tab=tests` }, { label: title }];

  if (!round) {
    const gone = getHttpStatus(error) === 404;
    return (
      <div className="space-y-5 max-md:space-y-3">
        <PageHeader title={title} crumbs={crumbs} sectionTabs={false} />
        {isError ? <ErrorState title={t(gone ? 'agents.health.tests.gone' : 'agents.health.tests.roundError')} error={gone ? undefined : error} onRetry={gone ? undefined : () => void refetch()} testId="agent-round-error" /> : <SkeletonCard lines={6} />}
      </div>
    );
  }

  const lasted = round.startedAt && round.endedAt ? new Date(round.endedAt).getTime() - new Date(round.startedAt).getTime() : null;
  const description = [
    round.startedAt ? words.dateTime(round.startedAt) : null,
    lasted === null ? null : t('agents.health.tests.lasted', { time: words.duration(lasted, 'long') }),
    [round.provider, round.model].filter(Boolean).join(', '),
    t('agents.health.tests.tokensOf', { used: words.number(round.tokens), limit: words.number(round.tokenLimit) }),
  ].filter(Boolean).join(' · ');
  return (
    <div className="space-y-5 max-md:space-y-3" data-testid="agent-round">
      <PageHeader title={title} description={description} crumbs={crumbs} sectionTabs={false} status={<RoundPill status={round.status} />} />
      {isPhone ? <p className="text-[13px] text-(--stone-700)">{description}</p> : null}
      {round.reasonCode && !SHOWN_BY_THE_GOALS.has(round.reasonCode) ? <NoticeBar tone={round.status === 'failed' ? 'danger' : 'neutral'}>{words.round(round.reasonCode)}<Code className="text-inherit">{round.reasonCode}</Code></NoticeBar> : null}
      <Goals round={round} />
      {round.results.length === 0 && isRoundOpen(round) ? <NoticeBar tone="info">{t('agents.health.tests.stillRunning')}</NoticeBar> : <RoundCases round={round} />}
    </div>
  );
}
