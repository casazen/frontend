import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { StatusPill } from '@/components/shared/status/status-pill';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useAgentFlowVersions } from '@/queries/use-agent-health';
import type { AgentFlowVersionHealth } from '@/types/agent-health.types';
import { percentOf } from './health-model';
import { CardFacts } from './health-parts';
import { useHealthWords } from './use-health-words';

interface FlowVersionsPanelProps {
  flowId: string;
  specialist: string | null;
  workspaceName: string;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}

export function FlowVersionsPanel({ flowId, specialist, workspaceName, onClose, onCloseAutoFocus }: FlowVersionsPanelProps) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const { data, isError, error, refetch } = useAgentFlowVersions(flowId);
  const share = (part: number, runs: number) => {
    const percent = percentOf(part, runs);
    return percent === null ? '—' : words.percent(percent);
  };
  const name = ({ number, active, since }: AgentFlowVersionHealth) => (
    <>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {t('agents.versions.number', { number })}
        {active ? <StatusPill tone="success" icon={Check}>{t('agents.health.versions.active')}</StatusPill> : null}
      </span>
      {since ? <span className="block whitespace-nowrap text-xs font-normal text-(--stone-700)">{t('agents.health.versions.since', { date: words.date(since) })}</span> : null}
    </>
  );
  const facts: { key: string; header: string; text: (version: AgentFlowVersionHealth) => string }[] = [
    { key: 'runs', header: t('agents.health.runsColumn'), text: ({ runs }) => words.number(runs) },
    { key: 'alone', header: t('agents.health.legend.alone'), text: ({ alone, runs }) => share(alone, runs) },
    { key: 'withPerson', header: t('agents.health.legend.withPerson'), text: ({ withPerson, runs }) => share(withPerson, runs) },
    { key: 'failed', header: t('agents.health.legend.failed'), text: ({ failed, runs }) => share(failed, runs) },
    { key: 'tokensPerRun', header: t('agents.health.tokensPerRun'), text: ({ tokensPerRun }) => words.number(tokensPerRun) },
    { key: 'medianMinutes', header: t('agents.health.usualTime'), text: ({ medianMinutes }) => words.minutes(medianMinutes) },
  ];
  const columns: DataColumn<AgentFlowVersionHealth>[] = [
    { key: 'number', header: t('agents.health.versions.version'), rowHeader: true, cell: name },
    ...facts.map(({ key, header, text }) => ({ key, header, align: 'end' as const, cell: text })),
  ];

  return (
    <ListPanel
      open
      onOpenChange={(open) => { if (!open) onClose(); }}
      eyebrow={t('agents.health.title')}
      title={t('agents.health.versions.title')}
      description={`${words.specialist(specialist)} · ${workspaceName}`}
      testId="agent-health-versions"
      onCloseAutoFocus={onCloseAutoFocus}
    >
      {isError && !data ? <ErrorState bare title={t('agents.health.versions.loadError')} error={error} onRetry={() => void refetch()} /> : !data ? <SkeletonLine lines={6} /> : (
        <DataView
          bare
          className="-mx-5.5 max-md:mx-0"
          label={t('agents.health.versions.title')}
          rows={data}
          rowKey={({ number }) => String(number)}
          columns={columns.map((column) => ({ ...column, className: 'px-2.5 first:ps-5.5 last:pe-5.5' }))}
          rowClassName={({ active }) => (active ? 'bg-(--ametista-50)' : undefined)}
          empty={{ title: t('agents.health.versions.none'), description: t('agents.health.versions.noneText'), icon: Check }}
          cardClassName="px-3.5 py-3"
          renderCard={(version) => <><div className="text-sm font-semibold">{name(version)}</div><CardFacts facts={facts.map(({ header, text }) => [header, text(version)] as const)} /></>}
        />
      )}
    </ListPanel>
  );
}
