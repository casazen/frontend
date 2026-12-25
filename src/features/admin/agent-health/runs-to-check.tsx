import { useState, type RefObject } from 'react';
import { CircleCheck, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { FilterPill, FilterRow } from '@/components/shared/filter-row';
import { useReturnFocus } from '@/components/shared/list-view/use-return-focus';
import { Button } from '@/components/ui/button';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { useAgentHealthRuns } from '@/queries/use-agent-health';
import type { AgentHealthPeriod, AgentHealthRun, AgentHealthTotals, AgentRunSelection } from '@/types/agent-health.types';
import { CopyId } from '../components/copy-id';
import { useStaffAccess } from '../use-staff-access';
import { FlowVersionsPanel } from './flow-versions-panel';
import { RUN_SELECTIONS, shortTrace, traceHref } from './health-model';
import { CardFacts, Code, TEXT_LINK } from './health-parts';
import { useHealthWords } from './use-health-words';

const PAGE_SIZE = 10;
const WORKSPACES_PATH = '/app/admin/workspaces';
const phoneLink = 'max-md:inline-flex max-md:min-h-11 max-md:items-center pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center';

function TraceCell({ run: { traceId, traceUrl } }: { run: AgentHealthRun }) {
  const { t } = useTranslation();
  const href = traceHref(traceUrl);
  if (!traceId) return <span className="text-[13px] text-(--stone-700)">{t('agents.health.trace.none')}</span>;
  return (
    <span className="flex flex-col items-start max-md:flex-row max-md:flex-wrap max-md:items-center max-md:gap-x-5">
      <CopyId id={traceId} shown={shortTrace(traceId)} label={t('agents.health.trace.id')} />
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={`${TEXT_LINK} inline-flex items-center gap-1 ${phoneLink}`}>
          {t('agents.health.trace.open')}<span className="sr-only"> {t('agents.health.trace.newTab')}</span><ExternalLink aria-hidden="true" className="size-3.5" />
        </a>
      ) : null}
    </span>
  );
}

interface RunsToCheckProps {
  period: AgentHealthPeriod;
  totals: AgentHealthTotals;
  selection: AgentRunSelection;
  page: number;
  onSelect: (selection: AgentRunSelection) => void;
  onPage: (page: number) => void;
  sectionRef: RefObject<HTMLElement | null>;
}

export function RunsToCheck({ period, totals, selection, page, onSelect, onPage, sectionRef }: RunsToCheckProps) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const canOpenWorkspace = useStaffAccess()(WORKSPACES_PATH);
  const [compared, setCompared] = useState<AgentHealthRun | null>(null);
  const { remember, onCloseAutoFocus } = useReturnFocus();
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useAgentHealthRuns({ status: selection, period, page, pageSize: PAGE_SIZE });
  const total = data?.total ?? 0;
  const first = (page - 1) * PAGE_SIZE + 1;

  const workspace = (run: AgentHealthRun) => canOpenWorkspace
    ? <Link to={`${WORKSPACES_PATH}?q=${encodeURIComponent(run.workspaceId)}`} className={`rounded-sm font-semibold text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:text-primary-text max-md:underline ${phoneLink}`}>{run.workspaceName}</Link>
    : <span className="font-semibold text-foreground">{run.workspaceName}</span>;
  const version = (run: AgentHealthRun) => run.flowId && run.flowVersion !== null
    ? <button type="button" className={`${TEXT_LINK} text-start ${phoneLink}`} onClick={({ currentTarget }) => { remember(currentTarget); setCompared(run); }}>{t('agents.health.versions.compare', { number: run.flowVersion })}</button>
    : null;
  const reason = ({ code }: AgentHealthRun) => code ? <>{words.reason(code)}<Code>{code}</Code></> : '—';

  const columns: DataColumn<AgentHealthRun>[] = [
    { key: 'startedAt', header: t('agents.health.run.started'), cell: ({ startedAt }) => words.dateTime(startedAt) },
    { key: 'workspace', header: t('agents.health.run.workspace'), cell: workspace },
    { key: 'specialist', header: t('agents.health.specialist'), cell: (run) => <span className="flex flex-col items-start">{words.specialist(run.specialist)}{version(run)}</span> },
    { key: 'code', header: t('agents.health.run.reason'), rowHeader: true, cell: reason },
    { key: 'tokens', header: t('agents.health.tokens'), align: 'end', cell: ({ tokens }) => words.number(tokens) },
    { key: 'trace', header: t('agents.health.trace.title'), cell: (run) => <TraceCell run={run} /> },
  ];

  return (
    <section ref={sectionRef} tabIndex={-1} aria-labelledby="agent-health-runs-title" className="scroll-mt-24 space-y-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4" data-testid="agent-health-runs">
      <h2 id="agent-health-runs-title" className="font-sans text-lg font-semibold tracking-normal max-md:text-base">{t('agents.health.runsTitle')}</h2>
      <FilterRow
        label={t('agents.health.run.filter')}
        pills={RUN_SELECTIONS.map((key) => <FilterPill key={key} aria-pressed={key === selection} count={totals[key]} onClick={() => onSelect(key)}>{t(`agents.health.run.selection.${key}`)}</FilterPill>)}
      />
      <div className={`overflow-clip rounded-lg border bg-card transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`} aria-busy={isPlaceholderData}>
        <DataView
          bare
          label={t('agents.health.runsTitle')}
          rows={data?.items ?? []}
          rowKey={({ id }) => id}
          columns={columns.map((column) => ({ ...column, className: 'px-3 align-top' }))}
          isLoading={isLoading}
          isError={isError && !data}
          error={error}
          errorTitle={t('agents.health.run.loadError')}
          onRetry={() => void refetch()}
          empty={{ icon: CircleCheck, title: t(`agents.health.run.none.${selection}`), description: t('agents.health.run.noneText') }}
          cardClassName="px-3.5 py-3"
          renderCard={(run) => (
            <>
              <p className="text-sm font-semibold">{reason(run)}</p>
              <CardFacts facts={[
                [t('agents.health.run.workspace'), workspace(run)],
                [t('agents.health.specialist'), words.specialist(run.specialist)],
                [t('agents.health.run.started'), words.dateTime(run.startedAt)],
                [t('agents.health.tokens'), words.number(run.tokens)],
              ]} />
              <div className="flex flex-wrap items-center gap-x-5"><TraceCell run={run} />{version(run)}</div>
            </>
          )}
        />
        {total > PAGE_SIZE && data ? (
          <nav aria-label={t('listView.pagination.label')} className="flex flex-wrap items-center justify-end gap-2 border-t px-4 py-2.5 text-[13px] max-md:*:min-h-11 max-md:[&>span]:content-center">
            <span className="tabular-nums text-(--stone-700) max-md:flex-1">{t('agents.health.run.range', { first: words.number(first), last: words.number(Math.min(first + data.items.length - 1, total)), total: words.number(total) })}</span>
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t('listView.pagination.previous')}</Button>
            <Button type="button" variant="outline" size="sm" disabled={page * PAGE_SIZE >= total} onClick={() => onPage(page + 1)}>{t('listView.pagination.next')}</Button>
          </nav>
        ) : null}
      </div>
      {compared?.flowId ? <FlowVersionsPanel flowId={compared.flowId} specialist={compared.specialist} workspaceName={compared.workspaceName} onClose={() => setCompared(null)} onCloseAutoFocus={onCloseAutoFocus} /> : null}
    </section>
  );
}
