import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useActivateAgentFlow, useUpdateAgentFlow } from '@/queries/agents.queries';
import type { AgentAutonomy, AgentFlowDetail } from '@/types/agents.types';
import { AUTONOMIES, euros } from '../agents-model';
import { AgentPanel } from './agent-panel';
import { RadioCards } from './radio-cards';

interface AutonomyPanelProps {
  flow: AgentFlowDetail;
  /** `activate`: the choice is the last step before the flow starts working. */
  activate?: boolean;
  onClose: () => void;
}

export function AutonomyPanel({ flow, activate = false, onClose }: AutonomyPanelProps) {
  const { t, i18n } = useTranslation();
  const update = useUpdateAgentFlow();
  const start = useActivateAgentFlow();
  const [chosen, setChosen] = useState<AgentAutonomy>(activate && flow.autonomy === 'testOnly' ? 'ask' : flow.autonomy);
  const busy = update.isPending || start.isPending;
  const amount = flow.limits.maxAmount === null ? null : euros(flow.limits.maxAmount, flow.limits.currency, i18n.language);

  async function save() {
    try {
      // First how much it can do, then the start: a flow never works for a moment with the freedom it had before.
      if (chosen !== flow.autonomy) await update.mutateAsync({ id: flow.id, changes: { autonomy: chosen } });
      if (activate) await start.mutateAsync(flow.id);
      onClose();
    } catch {
      // The write already said what went wrong: the panel stays open to try again.
    }
  }

  return (
    <AgentPanel
      title={t('agents.autonomy.question')}
      busy={busy}
      onClose={onClose}
      testId="agent-autonomy-panel"
      footer={(
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t('agents.cancel')}</Button>
          <Button type="button" loading={busy} onClick={() => void save()}>{t(activate ? 'agents.activate' : 'agents.save')}</Button>
        </>
      )}
    >
      <RadioCards
        legend={t('agents.autonomy.question')}
        value={chosen}
        onChange={setChosen}
        disabled={busy}
        options={AUTONOMIES.map((value) => ({
          value,
          title: t(`agents.autonomy.option.${value}`),
          detail: t(value === 'withinLimits' && amount ? 'agents.autonomy.optionHint.withinLimitsAmount' : `agents.autonomy.optionHint.${value}`, { amount }),
        }))}
      />
      <p className="text-sm text-(--stone-700)">{t('agents.autonomy.payments')}</p>
    </AgentPanel>
  );
}
