import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useActivateAgentFlow, usePauseAgentFlow } from '@/queries/agents.queries';
import type { AgentFlowSummary } from '@/types/agents.types';
import { AgentPanel, CasaZenSays } from './agent-panel';
import { FactList, KindChip } from './agent-parts';

/** What CasaZen does by itself with fixed rules: what it is, whether it is on, and the way to change it. */
export function BuiltinFacts({ flow }: { flow: AgentFlowSummary }) {
  const { t } = useTranslation();
  return (
    <>
      <KindChip kind="builtin" />
      <CasaZenSays>{flow.goal}</CasaZenSays>
      <FactList facts={[
        ...(flow.trigger ? [{ term: t('agents.list.columns.starts'), value: flow.trigger.label }] : []),
        { term: t('agents.list.columns.status'), value: t(`agents.flowStatus.${flow.status}`) },
        { term: t('agents.script.credit'), value: t(flow.usesAi ? 'agents.script.creditUsed' : 'agents.script.creditNotUsed') },
      ]} />
    </>
  );
}

export function BuiltinActions({ flow, onEdit, onDone }: { flow: AgentFlowSummary; onEdit?: () => void; onDone?: () => void }) {
  const { t } = useTranslation();
  const activate = useActivateAgentFlow();
  const pause = usePauseAgentFlow();
  const busy = activate.isPending || pause.isPending;
  const on = flow.status === 'active' || flow.status === 'testing';
  return (
    <>
      {flow.canEdit ? (
        <Button type="button" variant={on || onEdit ? 'outline' : 'default'} className="min-h-11" disabled={busy} data-testid="agent-builtin-toggle"
          onClick={() => (on ? pause : activate).mutate(flow.id, { onSuccess: onDone })}>
          {t(on ? 'agents.builtin.turnOff' : 'agents.builtin.turnOn')}
        </Button>
      ) : null}
      {onEdit ? <Button type="button" className="min-h-11" disabled={busy} onClick={onEdit} data-testid="agent-builtin-edit">{t('agents.edit')}</Button> : null}
    </>
  );
}

export function BuiltinPanel({ flow, onEdit, onClose }: { flow: AgentFlowSummary; onEdit?: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <AgentPanel
      title={flow.name}
      withAi={flow.usesAi}
      onClose={onClose}
      testId="agent-builtin-panel"
      footer={flow.canEdit || onEdit
        ? <BuiltinActions flow={flow} onEdit={onEdit} onDone={onClose} />
        : <Button type="button" variant="outline" onClick={onClose}>{t('agents.close')}</Button>}
    >
      <BuiltinFacts flow={flow} />
    </AgentPanel>
  );
}
