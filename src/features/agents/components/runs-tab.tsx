import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { FilterPill, FilterRow, FilterSearchInput, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Select } from '@/components/ui/select';
import { useAgentFlows, useAgentRuns } from '@/queries/agents.queries';
import { deadlineText, isOpenRun, matchesRunFilter, matchesRunText, momentText, RUN_FILTERS, type RunFilter } from '../agents-model';
import { agentRunPath } from '../agents-paths';
import { useAgentsBase } from '../use-agents-base';
import { RunStatusPill } from './agent-parts';
import { ListLoading, NothingFound } from './list-states';
import { useAgentText } from '../use-agent-text';

/** The address keeps the flow, so that «Tutte le esecuzioni» of a flow opens here on its jobs only. */
export const RUNS_FLOW_PARAM = 'flow';

export function RunsTab({ phone }: { phone: boolean }) {
  const { t, i18n } = useTranslation();
  const say = useAgentText();
  const base = useAgentsBase();
  const [params, setParams] = useSearchParams();
  const flowId = params.get(RUNS_FLOW_PARAM) ?? '';
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<RunFilter>('all');
  const flows = useAgentFlows();
  const runs = useAgentRuns(flowId ? { flowId } : {});

  const chooseFlow = (id: string) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (id) next.set(RUNS_FLOW_PARAM, id);
    else next.delete(RUNS_FLOW_PARAM);
    return next;
  }, { replace: true });
  const clear = () => {
    setText('');
    setFilter('all');
    chooseFlow('');
  };

  if (runs.isPending) return <ListLoading testId="agent-runs-loading" />;
  if (runs.isError) return <ErrorState title={t('agents.runs.loadError')} error={runs.error} onRetry={() => void runs.refetch()} testId="agent-runs-error" />;
  if (runs.data.length === 0 && !flowId) {
    return <EmptyState icon={ClipboardList} title={t('agents.runs.empty.title')} description={t('agents.runs.empty.text')} />;
  }

  const managed = new Set((flows.data ?? []).filter((flow) => flow.canEdit).map((flow) => flow.id));
  const matching = runs.data.filter((run) => matchesRunText(run, text));
  const under = (value: RunFilter) => matching.filter((run) => matchesRunFilter(run, value, managed.has(run.flowId)));
  const shown = under(filter);
  const time = (run: (typeof shown)[number]) => {
    if (run.endedAt) return t('agents.runs.ended', { moment: say(momentText(run.endedAt, i18n.language)) });
    if (!isOpenRun(run.status)) return null;
    const answerBy = run.status === 'waitingPerson' ? deadlineText(run.question?.deadline ?? null, i18n.language) : null;
    if (answerBy) return t('agents.runs.toAnswer', { deadline: say(answerBy) });
    const deadline = deadlineText(run.deadline, i18n.language);
    return deadline ? t('agents.runs.toFinish', { deadline: say(deadline) }) : null;
  };

  return (
    <div className="space-y-3">
      <FilterRow
        label={t('listView.filters.title')}
        search={<FilterSearchInput label={t('agents.runs.search')} placeholder={t('agents.runs.search')} value={text} onChange={(event) => setText(event.target.value)} />}
        pillsLabel={t('agents.runs.byStatus')}
        pills={RUN_FILTERS.map((value) => (
          <FilterPill key={value} aria-pressed={filter === value} count={under(value).length} onClick={() => setFilter(value)}>
            {t(`agents.runs.filter.${value}`)}
          </FilterPill>
        ))}
        end={(
          <FiltersMenu count={flowId ? 1 : 0} onClear={flowId ? () => chooseFlow('') : undefined}>
            <FiltersFields>
              <label className="block text-sm font-semibold">
                {t('agents.runs.flow')}
                <Select className="h-11 font-normal" wrapperClassName="mt-1.5" value={flowId} onChange={(event) => chooseFlow(event.target.value)}>
                  <option value="">{t('agents.runs.everyFlow')}</option>
                  {(flows.data ?? []).map((flow) => <option key={flow.id} value={flow.id}>{flow.name}</option>)}
                </Select>
              </label>
            </FiltersFields>
          </FiltersMenu>
        )}
      />
      {shown.length === 0 ? <NothingFound onClear={clear}>{t('agents.runs.nothing')}</NothingFound> : phone ? (
        <ul role="list" className="space-y-3.5" data-testid="agent-runs">
          {shown.map((run) => (
            <li key={run.id} className="relative rounded-lg border bg-card p-3.5 has-focus-visible:ring-2 has-focus-visible:ring-ring">
              <div className="flex items-start gap-3">
                <h2 className="min-w-0 flex-1 font-sans text-[15px] font-semibold leading-6 tracking-normal wrap-anywhere">
                  <Link to={agentRunPath(base, run.id)} className='outline-none after:absolute after:inset-0 after:content-[""]'>{run.subject?.label ?? run.flowName}</Link>
                </h2>
                <RunStatusPill run={run} managesFlow={managed.has(run.flowId)} />
              </div>
              <p className="mt-1 text-sm text-(--stone-700) wrap-anywhere">{[run.flowName, time(run)].filter(Boolean).join(' · ')}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full border-collapse text-sm" data-testid="agent-runs">
            <caption className="sr-only">{t('agents.tabs.runs')}</caption>
            <thead>
              <tr className="border-b text-left text-[13px] text-(--stone-600)">
                {(['job', 'flow', 'started', 'status'] as const).map((column) => <th key={column} scope="col" className="px-4 py-3 font-semibold">{t(`agents.runs.columns.${column}`)}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-(--stone-100)">
              {shown.map((run) => (
                <tr key={run.id}>
                  <th scope="row" className="min-w-44 px-4 py-4 text-left font-normal">
                    <Link to={agentRunPath(base, run.id)} className="rounded-sm text-[15px] font-semibold text-primary-text underline underline-offset-2 wrap-anywhere hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{run.subject?.label ?? run.flowName}</Link>
                  </th>
                  <td className="px-4 py-4 wrap-anywhere">{run.flowName}</td>
                  <td className="px-4 py-4">
                    {say(momentText(run.startedAt, i18n.language))}
                    {time(run) ? <span className="mt-0.5 block text-[13px] text-(--stone-700)">{time(run)}</span> : null}
                  </td>
                  <td className="px-4 py-4"><RunStatusPill run={run} managesFlow={managed.has(run.flowId)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
