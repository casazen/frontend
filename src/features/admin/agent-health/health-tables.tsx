import { useTranslation } from 'react-i18next';
import { PanelSection } from '@/components/shared/panel-section';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { cn } from '@/lib/utils';
import type { AgentHealth, AgentHealthFlow, AgentHealthModel, AgentHealthTool } from '@/types/agent-health.types';
import { HEALTH_COLORS } from './health-model';
import { CardFacts, Code, FLUSH } from './health-parts';
import { useHealthWords } from './use-health-words';
import { useShortList } from './use-short-list';

const nothing = 'px-5 py-4 text-[13px] text-(--stone-700) max-md:px-3.5';

export function ReasonsCard({ reasons }: { reasons: AgentHealth['reasons'] }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const { shown, more } = useShortList(reasons, 5, t('agents.health.showAllReasons', { number: words.number(reasons.length) }));
  const most = Math.max(1, ...reasons.map(({ count }) => count));
  return (
    <PanelSection level={2} title={t('agents.health.reasonsTitle')} className={FLUSH} testId="agent-health-reasons">
      {reasons.length === 0 ? <p className={nothing}>{t('agents.health.noReasons')}</p> : (
        <ol className="space-y-2.5 px-5 py-4 max-md:px-3.5">
          {shown.map(({ code, count }) => (
            <li key={code} className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm max-md:grid-cols-[minmax(0,1fr)_4.5rem_2rem]">
              <span className="min-w-0 wrap-anywhere">{words.reason(code)}<Code>{code}</Code></span>
              <span aria-hidden="true"><span className="block h-3 rounded-e" style={{ width: `${(count / most) * 100}%`, backgroundColor: HEALTH_COLORS.bar }} /></span>
              <span className="text-end font-semibold tabular-nums">{words.number(count)}</span>
            </li>
          ))}
        </ol>
      )}
      {more}
    </PanelSection>
  );
}

export function ToolsCard({ tools }: { tools: readonly AgentHealthTool[] }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const { shown, more } = useShortList(tools, 3, t('agents.health.showAllTools', { number: words.number(tools.length) }));
  const most = Math.max(1, ...tools.map(({ failures }) => failures));
  const columns: DataColumn<AgentHealthTool>[] = [
    { key: 'tool', header: t('agents.health.tool.name'), rowHeader: true, className: 'min-w-41', cell: ({ tool }) => <>{words.tool(tool)}<Code>{tool}</Code></> },
    {
      key: 'failures', header: t('agents.health.tool.failures'), align: 'end',
      cell: ({ failures }) => (
        <span className="grid grid-cols-[2rem_4.5rem] items-center justify-end gap-2.5">
          <span className="font-semibold text-foreground">{words.number(failures)}</span>
          <span aria-hidden="true"><span className="block h-3 rounded-e" style={{ width: `${(failures / most) * 100}%`, backgroundColor: HEALTH_COLORS.bar }} /></span>
        </span>
      ),
    },
    { key: 'calls', header: t('agents.health.calls'), align: 'end', cell: ({ calls }) => words.number(calls) },
    { key: 'medianMs', header: t('agents.health.usualTime'), align: 'end', cell: ({ medianMs }) => words.duration(medianMs) },
    { key: 'p95Ms', header: t('agents.health.slowest'), align: 'end', cell: ({ p95Ms }) => words.duration(p95Ms) },
  ];
  return (
    <PanelSection level={2} title={t('agents.health.toolsTitle')} className={FLUSH} testId="agent-health-tools">
      {tools.length === 0 ? <p className={nothing}>{t('agents.health.noTools')}</p> : (
        <DataView
          bare
          label={t('agents.health.toolsTitle')}
          rows={shown}
          rowKey={({ tool }) => tool}
          columns={columns.map((column) => ({ ...column, className: cn('px-3', column.className) }))}
          cardClassName="px-3.5 py-3"
          renderCard={({ tool, failures, calls, medianMs, p95Ms }) => (
            <>
              <p className="flex justify-between gap-3 text-sm font-semibold"><span className="min-w-0">{words.tool(tool)}</span><span className="tabular-nums"><span className="sr-only">{t('agents.health.tool.failures')} </span>{words.number(failures)}</span></p>
              <Code>{tool}</Code>
              <CardFacts facts={[[t('agents.health.calls'), words.number(calls)], [t('agents.health.usualTime'), words.duration(medianMs)], [t('agents.health.slowest'), words.duration(p95Ms)]]} />
            </>
          )}
        />
      )}
      {more}
    </PanelSection>
  );
}

const ENDINGS = ['alone', 'withPerson', 'failed'] as const;

function Endings({ flow }: { flow: AgentHealthFlow }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const total = Math.max(1, flow.alone + flow.withPerson + flow.failed);
  return (
    <>
      <span aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {ENDINGS.filter((key) => flow[key] > 0).map((key) => <span key={key} style={{ width: `${(flow[key] / total) * 100}%`, backgroundColor: HEALTH_COLORS[key] }} />)}
      </span>
      <span className="mt-1.5 flex flex-wrap gap-x-3 text-[13px] text-foreground/85 tabular-nums">
        {ENDINGS.map((key) => <span key={key}>{t(`agents.health.ending.${key}`, { count: flow[key], number: words.number(flow[key]) })}</span>)}
      </span>
    </>
  );
}

export function SpecialistsCard({ flows, id }: { flows: readonly AgentHealthFlow[]; id: string }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const { shown, more } = useShortList(flows, 3, t('agents.health.showAllSpecialists', { number: words.number(flows.length) }));
  const legend = (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] max-md:w-full">
      {ENDINGS.map((key) => <li key={key} className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ backgroundColor: HEALTH_COLORS[key] }} />{t(`agents.health.legend.${key}`)}</li>)}
    </ul>
  );
  const columns: DataColumn<AgentHealthFlow>[] = [
    { key: 'specialist', header: t('agents.health.specialist'), rowHeader: true, cell: ({ specialist }) => words.specialist(specialist) },
    { key: 'runs', header: t('agents.health.runsColumn'), align: 'end', cell: ({ runs }) => words.number(runs) },
    { key: 'endings', header: t('agents.health.endings'), className: 'w-2/5', cell: (flow) => <Endings flow={flow} /> },
    { key: 'tokensPerRun', header: t('agents.health.tokensPerRun'), align: 'end', cell: ({ tokensPerRun }) => words.number(tokensPerRun) },
    { key: 'medianMinutes', header: t('agents.health.usualTime'), align: 'end', cell: ({ medianMinutes }) => words.minutes(medianMinutes) },
  ];
  return (
    <PanelSection level={2} id={id} title={t('agents.health.specialistsTitle')} action={flows.length > 0 ? legend : undefined} className={FLUSH} testId="agent-health-specialists">
      {flows.length === 0 ? <p className={nothing}>{t('agents.health.noRuns')}</p> : (
        <DataView
          bare
          label={t('agents.health.specialistsTitle')}
          rows={shown}
          rowKey={({ specialist }) => specialist}
          columns={columns}
          cardClassName="px-3.5 py-3"
          renderCard={(flow) => (
            <>
              <p className="mb-2 flex justify-between gap-3 text-sm font-semibold"><span className="min-w-0">{words.specialist(flow.specialist)}</span><span className="tabular-nums"><span className="sr-only">{t('agents.health.runsColumn')} </span>{words.number(flow.runs)}</span></p>
              <Endings flow={flow} />
              <CardFacts facts={[[t('agents.health.tokensPerRun'), words.number(flow.tokensPerRun)], [t('agents.health.usualTime'), words.minutes(flow.medianMinutes)]]} />
            </>
          )}
        />
      )}
      {more}
    </PanelSection>
  );
}

export function ModelsCard({ models }: { models: readonly AgentHealthModel[] }) {
  const { t } = useTranslation();
  const words = useHealthWords();
  const facts: { key: keyof AgentHealthModel; header: string; text: (model: AgentHealthModel) => string }[] = [
    { key: 'calls', header: t('agents.health.calls'), text: ({ calls }) => words.number(calls) },
    { key: 'tokens', header: t('agents.health.tokens'), text: ({ tokens }) => words.number(tokens) },
    { key: 'errors', header: t('agents.health.model.errors'), text: ({ errors }) => words.number(errors) },
    { key: 'medianMs', header: t('agents.health.model.usualAnswer'), text: ({ medianMs }) => words.duration(medianMs) },
    { key: 'p95Ms', header: t('agents.health.slowest'), text: ({ p95Ms }) => words.duration(p95Ms) },
  ];
  const name = ({ model, provider }: AgentHealthModel) => <><span className="wrap-anywhere">{model}</span><span className="block text-xs font-normal text-(--stone-700)">{provider}</span></>;
  return (
    <PanelSection level={2} title={t('agents.health.modelsTitle')} className={FLUSH} testId="agent-health-models">
      {models.length === 0 ? <p className={nothing}>{t('agents.health.noModels')}</p> : (
        <DataView
          bare
          label={t('agents.health.modelsTitle')}
          rows={models}
          rowKey={({ provider, model }) => `${provider}/${model}`}
          columns={[
            { key: 'model', header: t('agents.health.model.name'), rowHeader: true, cell: name },
            ...facts.map(({ key, header, text }) => ({ key, header, align: 'end' as const, cell: text })),
          ]}
          cardClassName="px-3.5 py-3"
          renderCard={(model) => <><p className="text-sm font-semibold">{name(model)}</p><CardFacts facts={facts.map(({ header, text }) => [header, text(model)] as const)} /></>}
        />
      )}
    </PanelSection>
  );
}
