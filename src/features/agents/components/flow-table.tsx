import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { AgentFlowSummary } from '@/types/agents.types';
import { flowProgress } from '../agents-model';
import { agentFlowPath } from '../agents-paths';
import { useAgentsBase } from '../use-agents-base';
import { FlowStatusPill, KindChips } from './agent-parts';
import { useAgentText, useAuthorText } from '../use-agent-text';

const NAME = 'rounded-sm text-start text-[15px] font-semibold wrap-anywhere focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface FlowTableProps {
  flows: readonly AgentFlowSummary[];
  phone: boolean;
  userId: string | null | undefined;
  /** The work CasaZen does without the AI has no page of its own: its few facts open in a panel. */
  onOpenBuiltin: (flow: AgentFlowSummary) => void;
}

export function FlowTable({ flows, phone, userId, onOpenBuiltin }: FlowTableProps) {
  const { t, i18n } = useTranslation();
  const base = useAgentsBase();
  const say = useAgentText();
  const authorText = useAuthorText();

  const name = (flow: AgentFlowSummary, className: string): ReactNode => (flow.builtin !== null
    ? <button type="button" aria-haspopup="dialog" className={cn(NAME, className)} onClick={() => onOpenBuiltin(flow)} data-testid={`agent-flow-${flow.id}`}>{flow.name}</button>
    : <Link to={agentFlowPath(base, flow.id)} className={cn(NAME, className)} data-testid={`agent-flow-${flow.id}`}>{flow.name}</Link>);

  if (phone) {
    return (
      <ul role="list" className="space-y-3.5" data-testid="agent-flows">
        {flows.map((flow) => (
          <li key={flow.id} className="relative rounded-lg border bg-card p-3.5 has-focus-visible:ring-2 has-focus-visible:ring-ring">
            <div className="flex items-start gap-3">
              <h2 className="min-w-0 flex-1 font-sans text-[15px] font-semibold leading-6 tracking-normal">{name(flow, 'after:absolute after:inset-0 after:content-[""] focus-visible:ring-0')}</h2>
              <FlowStatusPill status={flow.status} />
            </div>
            <KindChips stepKinds={flow.stepKinds} className="mt-2" />
            <p className="mt-2 text-sm text-(--stone-700) wrap-anywhere">{flow.trigger?.label ?? t('agents.flow.whenYouAsk')}</p>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full border-collapse text-sm" data-testid="agent-flows">
        <caption className="sr-only">{t('agents.tabs.flows')}</caption>
        <thead>
          <tr className="border-b text-left text-[13px] text-(--stone-600)">
            {(['flow', 'contains', 'starts', 'status'] as const).map((column) => <th key={column} scope="col" className="px-4 py-3 font-semibold">{t(`agents.list.columns.${column}`)}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-(--stone-100)">
          {flows.map((flow) => {
            const progress = say(flowProgress(flow, i18n.language));
            return (
              <tr key={flow.id}>
                <th scope="row" className="min-w-44 px-4 py-4 text-left font-normal">
                  {name(flow, 'text-primary-text underline underline-offset-2 hover:no-underline')}
                  <span className="mt-0.5 block text-[13px] text-(--stone-700)">{authorText(flow, userId)}</span>
                </th>
                <td className="px-4 py-4"><KindChips stepKinds={flow.stepKinds} /></td>
                <td className="min-w-40 px-4 py-4 wrap-anywhere">
                  {flow.trigger?.label ?? t('agents.flow.whenYouAsk')}
                  {progress ? <span className="mt-0.5 block text-[13px] text-(--stone-700)">{progress}</span> : null}
                </td>
                <td className="px-4 py-4"><FlowStatusPill status={flow.status} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
