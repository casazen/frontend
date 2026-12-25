import { useRef } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { NoticeBar } from '@/components/shared/notice-bar';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useAgentHealth } from '@/queries/use-agent-health';
import type { AgentAlertKind, AgentRunSelection } from '@/types/agent-health.types';
import { GuardrailsCard, ServicesCard } from './health-checks';
import { PERIODS, RUN_SELECTIONS, oneOf, pageOf } from './health-model';
import { HealthFacts, HealthNumbers } from './health-numbers';
import { ModelsCard, ReasonsCard, SpecialistsCard, ToolsCard } from './health-tables';
import { OpenAlerts } from './open-alerts';
import { RunsToCheck } from './runs-to-check';
import { useHealthWords } from './use-health-words';

const GUARDRAILS_ID = 'agent-health-limits';
const SPECIALISTS_ID = 'agent-health-consumption';

// The choice of the staff boards: joined buttons on white, the chosen one in ink.
const BOARD_SEGMENTED = 'gap-0 border border-(--stone-400) bg-card p-0 max-md:flex max-md:w-full [&>button]:min-h-10 [&>button]:rounded-none [&>button]:border-s [&>button]:border-(--stone-400) [&>button]:px-4 [&>button:first-child]:border-s-0 [&>button[aria-pressed=true]]:bg-(--ink-700) [&>button[aria-pressed=true]]:text-white max-md:[&>button]:min-h-11 max-md:[&>button]:flex-1';

function TrendSkeleton() {
  const { t } = useTranslation();
  return (
    <div role="status" aria-busy="true" data-testid="agent-health-loading" className="space-y-5 max-md:space-y-3">
      <span className="sr-only">{t('agents.health.loading')}</span>
      <div aria-hidden="true" className="grid grid-cols-2 gap-2 md:gap-3.5 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => <div key={index} className="space-y-2.5 rounded-lg border bg-card p-4"><Skeleton className="h-3.5 w-2/3" /><Skeleton className="h-7 w-2/5" /><Skeleton className="h-3 w-1/2" /></div>)}
      </div>
      <div aria-hidden="true" className="grid gap-5 max-md:gap-3 lg:grid-cols-2">
        {[0, 1].map((index) => <Skeleton key={index} className="h-64" />)}
      </div>
    </div>
  );
}

export function TrendTab() {
  const { t } = useTranslation();
  const words = useHealthWords();
  const [params, setParams] = useSearchParams();
  const runsSection = useRef<HTMLElement>(null);
  const period = oneOf(params.get('period'), PERIODS, 'week');
  const selection = oneOf(params.get('runs'), RUN_SELECTIONS, 'failed');
  const { data, isError, refetch, isPlaceholderData, isFetching } = useAgentHealth(period);

  const change = (values: Record<string, string>) => setParams((current) => {
    const next = new URLSearchParams(current);
    next.delete('page');
    for (const [name, value] of Object.entries(values)) next.set(name, value);
    return next;
  }, { replace: true, preventScrollReset: true });
  const select = (runs: AgentRunSelection) => change({ runs });
  const see = (kind: AgentAlertKind) => {
    if (kind === 'failures' || kind === 'stuck') {
      select(kind === 'stuck' ? 'stuck' : 'failed');
      runsSection.current?.focus();
    } else {
      const section = document.getElementById(kind === 'tokens' ? SPECIALISTS_ID : GUARDRAILS_ID);
      if (section) section.focus();
      else change({ period: 'month' });
    }
  };
  const retry = () => void refetch();

  return (
    <div className="space-y-5 max-md:space-y-3">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
        <Segmented
          label={t('agents.health.period.label')}
          options={PERIODS.map((value) => ({ value, label: t(`agents.health.period.${value}`) }))}
          value={period}
          onValueChange={(value) => change({ period: value })}
          className={BOARD_SEGMENTED}
        />
        {data ? <p className="text-[13px] text-(--stone-700)">{t(`agents.health.period.compared.${data.period}`)} · {t('agents.health.updatedAt', { time: words.time(data.generatedAt) })}</p> : null}
      </div>

      {!data ? (isError ? <ErrorState title={t('agents.health.loadError')} description={t('agents.health.loadErrorText')} onRetry={retry} testId="agent-health-error" /> : <TrendSkeleton />) : (
        <>
          {isError ? (
            <NoticeBar tone="warning" actions={<Button type="button" variant="outline" size="sm" className="max-md:min-h-11" loading={isFetching} onClick={retry}>{isFetching ? null : <RefreshCw aria-hidden="true" className="size-4" />}{t('shared.errorState.retry')}</Button>}>
              <strong className="font-semibold">{t('agents.health.stale')}</strong> {t('agents.health.staleText', { time: words.time(data.generatedAt) })}
            </NoticeBar>
          ) : null}
          <div className={cn('space-y-5 transition-opacity max-md:space-y-3', isPlaceholderData && 'opacity-60')} aria-busy={isPlaceholderData}>
            <OpenAlerts alerts={data.alerts} onSee={see} />
            {data.totals.runs === 0 ? (
              <div className="rounded-lg border bg-card px-4"><EmptyState icon={Activity} titleAs="h2" title={t('agents.health.empty')} description={t('agents.health.emptyText')} /></div>
            ) : (
              <>
                <HealthNumbers totals={data.totals} previous={data.previous} />
                <HealthFacts totals={data.totals} previous={data.previous} />
              </>
            )}
            <div className="grid items-start gap-5 max-md:gap-3 lg:grid-cols-2">
              <ServicesCard services={data.services} />
              <GuardrailsCard guardrails={data.guardrails} id={GUARDRAILS_ID} />
              {data.totals.runs === 0 ? null : <><ReasonsCard reasons={data.reasons} /><ToolsCard tools={data.tools} /></>}
            </div>
            {data.totals.runs === 0 ? null : <><SpecialistsCard flows={data.flows} id={SPECIALISTS_ID} /><ModelsCard models={data.models} /></>}
            <RunsToCheck period={period} totals={data.totals} selection={selection} page={pageOf(params.get('page'))} onSelect={select} onPage={(page) => change({ page: String(page) })} sectionRef={runsSection} />
          </div>
        </>
      )}
    </div>
  );
}
