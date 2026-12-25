import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useAgentImprovements } from '@/queries/agents.queries';
import type { AgentFlowDetail, AgentFlowWebhook } from '@/types/agents.types';
import { useAgentsStore } from '../agents-store';
import { noticeKind, noticeText } from '../nudges/nudge-model';
import { useAgentText } from '../use-agent-text';
import { useAgentsOn } from '../use-agents-on';

/** «Il flusso è stato aggiornato»: what changed is one press away until the person has read it. */
export function FlowNoticeBar({ flow }: { flow: AgentFlowDetail }) {
  const { t } = useTranslation();
  const say = useAgentText();
  const open = useAgentsStore((store) => store.open);
  const { notice } = flow;
  if (!notice) return null;
  const kind = noticeKind(notice);
  const { title, detail } = noticeText([notice]);
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-[#c9b9ec] bg-(--ametista-50) px-4 py-3" data-testid="agent-flow-notice">
      <p className="min-w-0 flex-[1_1_14rem] text-sm"><strong className="font-semibold">{say(title)}</strong> {say(detail)}</p>
      <Button type="button" variant="outline" className="min-h-11" onClick={() => open(kind === 'handedOver' ? { kind: 'handedOver', notices: [notice] } : { kind: 'notice', notice })}>
        {t(kind === 'updated' || kind === 'available' ? 'agents.notice.whatChanges' : 'agents.question.see')}
      </Button>
    </div>
  );
}

/** CasaZen tried a better version of this flow: the same bar, until somebody answers. */
export function FlowImprovementBar({ flowId }: { flowId: string }) {
  const { t } = useTranslation();
  const open = useAgentsStore((store) => store.open);
  const { improvements } = useAgentsOn();
  const improvement = useAgentImprovements(improvements).data?.find((one) => one.flowId === flowId);
  if (!improvements || !improvement) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-[#c9b9ec] bg-(--ametista-50) px-4 py-3" data-testid="agent-flow-improvement">
      <p className="min-w-0 flex-[1_1_14rem] text-sm"><strong className="font-semibold">{improvement.title}</strong> {improvement.text}</p>
      <Button type="button" variant="outline" className="min-h-11" aria-haspopup="dialog" onClick={() => open({ kind: 'improvement', improvement })}>{t('agents.question.see')}</Button>
    </div>
  );
}

export function AddressBar({ webhook, onOpen }: { webhook: AgentFlowWebhook; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-warning-soft px-4 py-3 text-warning-foreground" data-testid="agent-address-bar">
      <p className="min-w-0 flex-[1_1_14rem] text-sm"><strong className="font-semibold">{t('agents.webhookOut.title', { host: webhook.host })}</strong> {t('agents.webhookOut.waiting')}</p>
      <Button type="button" variant="outline" className="min-h-11 text-foreground" aria-haspopup="dialog" onClick={onOpen}>{t('agents.question.see')}</Button>
    </div>
  );
}
