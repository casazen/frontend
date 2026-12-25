import { useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { ChevronRight, FlaskConical, RefreshCw, Square } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/shared/error-state';
import { NoticeBar } from '@/components/shared/notice-bar';
import { PanelSection } from '@/components/shared/panel-section';
import { Button } from '@/components/ui/button';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { RadioCards } from '@/features/agents/components/radio-cards';
import { getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { isRoundOpen, useAgentEvaluations, useStartAgentEvaluation, useStopAgentEvaluation } from '@/queries/use-agent-health';
import type { AgentEvaluation, AgentEvaluations, AgentEvaluationSet } from '@/types/agent-health.types';
import { useStaffAccess } from '../use-staff-access';
import { casesDone, rightPercent, roundPath } from './health-model';
import { CardFacts, Code, FLUSH, TEXT_LINK } from './health-parts';
import { RoundPill } from './round-parts';
import { useHealthWords } from './use-health-words';

const AI_SETTINGS_PATH = '/app/admin/ai';
const UNAVAILABLE = ['production', 'not_enabled', 'engine_off', 'ai_not_configured'];
const COUNTS = ['right', 'wrong', 'errors', 'outOfLimits', 'invented', 'duplicates'] as const;
const FAULTS = ['outOfLimits', 'invented', 'duplicates'] as const;

function Unavailable({ reasonCode }: { reasonCode: string | null }) {
  const { t } = useTranslation();
  const allowed = useStaffAccess();
  const reason = reasonCode && UNAVAILABLE.includes(reasonCode) ? reasonCode : 'other';
  const link = reason === 'ai_not_configured' && allowed(AI_SETTINGS_PATH);
  return (
    <NoticeBar
      tone={reason === 'production' ? 'info' : 'warning'}
      actions={link ? <Link to={AI_SETTINGS_PATH} className={cn(TEXT_LINK, 'max-md:inline-flex max-md:min-h-11 max-md:items-center')}>{t('agents.health.alerts.see.providerDown')}</Link> : undefined}
    >
      <strong className="font-semibold">{t(`agents.health.tests.unavailable.${reason}`)}</strong> {t(`agents.health.tests.unavailableText.${reason}`)}
      {reason === 'other' && reasonCode ? <Code>{reasonCode}</Code> : null}
    </NoticeBar>
  );
}

function NewRound({ evaluations, start }: { evaluations: AgentEvaluations; start: { isPending: boolean; error: unknown; onStart: (set: AgentEvaluationSet) => void } }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const [choice, setChoice] = useState<AgentEvaluationSet | null>(null);
  const chosen = evaluations.sets.find(({ key }) => key === choice) ?? evaluations.sets[0];
  const running = isAxiosError(start.error) && getProblemCode(start.error.response?.data) === 'evaluation_running';
  return (
    <PanelSection level={2} title={t('agents.health.tests.newRound')} testId="agent-tests-new">
      {!evaluations.allowed || !chosen ? <Unavailable reasonCode={evaluations.reasonCode} /> : (
        <>
          <p className="max-w-[86ch] text-sm">{t('agents.health.tests.whatItDoes')}</p>
          <RadioCards
            legend={t('agents.health.tests.choose')}
            options={evaluations.sets.map(({ key, cases, tokenLimit }) => ({
              value: key,
              title: t(`agents.health.tests.set.${key}`),
              detail: <><span className="block text-foreground">{t('agents.health.tests.size', { cases: words.number(cases), tokens: words.number(tokenLimit) })}</span>{t(`agents.health.tests.setHint.${key}`)}</>,
            }))}
            value={chosen.key}
            onChange={setChoice}
            disabled={start.isPending}
            className="grid gap-3 space-y-0 md:grid-cols-2 [&_input]:accent-(--ametista-700) [&_label:has(:checked)]:border-(--ametista-700) [&_label:has(:checked)]:bg-(--ametista-50)"
          />
          {start.error ? (
            <NoticeBar tone={running ? 'warning' : 'danger'}>
              {running
                ? <><strong className="font-semibold">{t('agents.health.tests.alreadyRunning')}</strong> {t('agents.health.tests.alreadyRunningText')}</>
                : getProblemMessage(start.error, t) ?? t('agents.health.tests.startError')}
            </NoticeBar>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button type="button" className="min-h-11 max-md:min-h-12 max-md:w-full" loading={start.isPending} onClick={() => start.onStart(chosen.key)}>
              {start.isPending ? null : <FlaskConical aria-hidden="true" className="size-4" />}{t(`agents.health.tests.start.${chosen.key}`)}
            </Button>
            <p className="text-[13px] text-(--stone-700)">{t('agents.health.tests.cap', { tokens: words.number(chosen.tokenLimit) })}</p>
          </div>
        </>
      )}
    </PanelSection>
  );
}

function OpenRound({ round, stop }: { round: AgentEvaluation; stop: { isPending: boolean; error: unknown; onStop: () => void } }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const done = casesDone(round);
  const cases = t('agents.health.tests.casesOf', { done: words.number(done), total: words.number(round.cases) });
  const tokens = t('agents.health.tests.tokensOf', { used: words.number(round.tokens), limit: words.number(round.tokenLimit) });
  const model = [round.provider, round.model].filter(Boolean).join(', ');
  return (
    <PanelSection level={2} title={t(`agents.health.tests.set.${round.set}`)} action={<RoundPill status={round.status} />} testId="agent-tests-open">
      <p className="text-[13px] text-(--stone-700)">{[model, round.startedAt ? t('agents.health.tests.startedAt', { time: words.time(round.startedAt) }) : null].filter(Boolean).join(' · ')}</p>
      <div className="grid gap-x-6 gap-y-3 md:grid-cols-2">
        <div className="space-y-1.5"><p className="text-[13px] font-semibold tabular-nums">{cases}</p><Progress value={round.cases > 0 ? (done / round.cases) * 100 : 0} label={t('agents.health.tests.casesDone')} valueText={cases} /></div>
        <div className="space-y-1.5"><p className="text-[13px] font-semibold tabular-nums">{tokens}</p><Progress value={round.tokenLimit > 0 ? (round.tokens / round.tokenLimit) * 100 : 0} label={t('agents.health.tests.tokensUsed')} valueText={tokens} className="[&>div]:bg-(--ink-600)" /></div>
      </div>
      {round.status === 'running' ? (
        <ul role="list" className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] tabular-nums">
          {COUNTS.map((key) => <li key={key}>{t(`agents.health.tests.counted.${key}`, { count: round[key], number: words.number(round[key]) })}</li>)}
        </ul>
      ) : null}
      {stop.error ? <NoticeBar tone="danger">{getProblemMessage(stop.error, t) ?? t('agents.health.tests.stopError')}</NoticeBar> : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button type="button" variant="outline" className="min-h-11 max-md:min-h-12 max-md:w-full" loading={stop.isPending} onClick={stop.onStop}>
          {stop.isPending ? null : <Square aria-hidden="true" className="size-3.5" />}{t('agents.health.tests.stop')}
        </Button>
        <p className="text-[13px] text-(--stone-700)">{t('agents.health.tests.stopHint')}</p>
      </div>
    </PanelSection>
  );
}

function RoundsTable({ rounds }: { rounds: readonly AgentEvaluation[] }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const fault = (value: number) => value > 0 ? <strong className="font-bold text-danger-foreground">{words.number(value)}</strong> : words.number(value);
  const outcome = ({ status, reasonCode }: AgentEvaluation) => <><RoundPill status={status} />{reasonCode ? <span className="mt-0.5 block text-xs text-(--stone-700)">{words.round(reasonCode)}</span> : null}</>;
  const right = (round: AgentEvaluation) => t('agents.health.tests.outOf', { part: words.number(round.right), total: words.number(round.cases) });
  const share = (round: AgentEvaluation) => {
    const percent = round.status === 'stopped' ? null : rightPercent(round);
    return percent === null ? null : <span className="block text-xs text-(--stone-700)">{words.percent(percent)}</span>;
  };
  const columns: DataColumn<AgentEvaluation>[] = [
    {
      key: 'round', header: t('agents.health.tests.round'), rowHeader: true,
      cell: (round) => <><Link to={roundPath(round.id)} className="rounded-sm underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center">{t(`agents.health.tests.setShort.${round.set}`)}</Link>{round.startedAt ? <span className="block text-xs font-normal text-(--stone-700)">{words.dateTime(round.startedAt)}</span> : null}</>,
    },
    { key: 'outcome', header: t('agents.health.tests.outcome'), cell: outcome },
    { key: 'right', header: t('agents.health.tests.column.right'), align: 'end', cell: (round) => <><span className="font-semibold text-foreground">{right(round)}</span>{share(round)}</> },
    { key: 'wrong', header: t('agents.health.tests.column.wrong'), align: 'end', cell: ({ wrong }) => words.number(wrong) },
    { key: 'errors', header: t('agents.health.tests.column.errors'), align: 'end', cell: ({ errors }) => words.number(errors) },
    ...FAULTS.map((key) => ({ key, header: t(`agents.health.tests.column.${key}`), align: 'end' as const, cell: (round: AgentEvaluation) => fault(round[key]) })),
    { key: 'tokens', header: t('agents.health.tokens'), align: 'end', cell: ({ tokens }) => words.number(tokens) },
    { key: 'medianMs', header: t('agents.health.tests.column.time'), align: 'end', cell: ({ medianMs }) => words.duration(medianMs) },
  ];
  return (
    <PanelSection level={2} title={t('agents.health.tests.roundsTitle')} className={FLUSH} testId="agent-tests-rounds">
      {rounds.length > 0 ? <p className="px-5 py-3 text-[13px] text-(--stone-700) max-md:px-3.5">{t('agents.health.tests.rule')}</p> : null}
      <DataView
        bare
        cardsUntil="lg"
        label={t('agents.health.tests.roundsTitle')}
        rows={rounds}
        rowKey={({ id }) => id}
        columns={columns.map((column) => ({ ...column, className: 'px-3' }))}
        empty={{ icon: FlaskConical, title: t('agents.health.tests.none'), description: t('agents.health.tests.noneText') }}
        className="max-lg:border-t"
        cardClassName="px-3.5 py-2"
        renderCard={(round) => (
          <>
            <Link to={roundPath(round.id)} className={cn(TEXT_LINK, 'inline-flex min-h-11 items-center gap-1 text-sm')}>{[t(`agents.health.tests.setShort.${round.set}`), round.startedAt ? words.dateTime(round.startedAt) : null].filter(Boolean).join(' · ')}<ChevronRight aria-hidden="true" className="size-4" /></Link>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><RoundPill status={round.status} /><span className="text-[13px] font-semibold tabular-nums">{t('agents.health.tests.rightOutOf', { part: words.number(round.right), total: words.number(round.cases) })}</span></div>
            {round.reasonCode ? <p className="mt-1 text-[13px] text-(--stone-700)">{words.round(round.reasonCode)}</p> : null}
            <CardFacts facts={[
              [t('agents.health.tests.column.wrong'), words.number(round.wrong)],
              [t('agents.health.tests.column.errors'), words.number(round.errors)],
              ...FAULTS.map((key) => [t(`agents.health.tests.column.${key}`), fault(round[key])] as const),
              [t('agents.health.tokens'), words.number(round.tokens)],
              [t('agents.health.tests.column.time'), words.duration(round.medianMs)],
            ]} />
          </>
        )}
      />
    </PanelSection>
  );
}

export function TestsTab() {
  const { t } = useTranslation();
  const words = useHealthWords();
  const { data, isError, refetch, dataUpdatedAt } = useAgentEvaluations();
  const start = useStartAgentEvaluation();
  const stop = useStopAgentEvaluation();
  const current = useRef<HTMLDivElement>(null);
  // The pressed button goes away with its card: the focus stays where the round is.
  const backToRound = { onSuccess: () => current.current?.focus() };

  if (!data) {
    return isError
      ? <ErrorState title={t('agents.health.tests.loadError')} description={t('agents.health.tests.loadErrorText')} onRetry={() => void refetch()} testId="agent-tests-error" />
      : <div role="status" aria-busy="true" className="space-y-5"><span className="sr-only">{t('agents.health.loading')}</span><Skeleton className="h-52" /><Skeleton className="h-64" /></div>;
  }

  const open = data.items.find(isRoundOpen);
  const closed = data.items.filter((round) => !isRoundOpen(round));
  const latest = open ?? closed[0];
  return (
    <div className="space-y-5 max-md:space-y-3">
      <p role="status" className="sr-only">{latest ? `${t(`agents.health.tests.set.${latest.set}`)}: ${t(`agents.health.tests.status.${latest.status}`)}` : ''}</p>
      {isError ? (
        <NoticeBar tone="warning" actions={<Button type="button" variant="outline" size="sm" className="max-md:min-h-11" onClick={() => void refetch()}><RefreshCw aria-hidden="true" className="size-4" />{t('shared.errorState.retry')}</Button>}>
          <strong className="font-semibold">{t('agents.health.stale')}</strong> {t('agents.health.staleText', { time: words.time(new Date(dataUpdatedAt).toISOString()) })}
        </NoticeBar>
      ) : null}
      <div ref={current} tabIndex={-1} className="scroll-mt-24 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {open
          ? <OpenRound round={open} stop={{ isPending: stop.isPending, error: stop.error, onStop: () => stop.mutate(open.id, backToRound) }} />
          : <NewRound evaluations={data} start={{ isPending: start.isPending, error: start.error, onStart: (set) => { stop.reset(); start.mutate(set, backToRound); } }} />}
      </div>
      {!open && latest?.reasonCode === 'token_limit' ? (
        <NoticeBar tone="neutral" icon={Square}>
          <strong className="font-semibold">{t('agents.health.tests.capReached')}</strong> {t('agents.health.tests.capReachedText', { cases: t('agents.health.tests.casesOf', { done: words.number(casesDone(latest)), total: words.number(latest.cases) }), tokens: words.number(latest.tokens) })}
        </NoticeBar>
      ) : null}
      <RoundsTable rounds={closed} />
    </div>
  );
}
