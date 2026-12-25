import { Link, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/hooks/use-workspace';
import { ACCOUNT_BILLING_PATH } from '@/lib/billing-routes';
import { hasAccountBillingPage } from '@/lib/org-billing-admin';
import { useAgentFlows, useRestoreAgentFlow, useSeeAgentNotice } from '@/queries/agents.queries';
import type { AgentNotice } from '@/types/agents.types';
import { agentFlowPath } from '../agents-paths';
import { OutcomeRow } from '../builder/builder-parts';
import { AgentPanel, CasaZenSays, PanelAlert } from '../components/agent-panel';
import { KindChips, Row, RowList } from '../components/agent-parts';
import { BackToVersion } from '../components/back-to-version';
import { useAgentsBase } from '../use-agents-base';
import { useAgentText } from '../use-agent-text';
import { useAgentsOn } from '../use-agents-on';
import { noticeKind, noticeText, type NoticeKind } from './nudge-model';

export function NoticePanel({ notice, onClose }: { notice: AgentNotice; onClose: () => void }) {
  const kind = noticeKind(notice);
  if (kind === 'waitingCredit') return <WaitingPanel notice={notice} onClose={onClose} />;
  if (kind === 'available') return <AvailablePanel notice={notice} onClose={onClose} />;
  return <ToldPanel notice={notice} kind={kind} onClose={onClose} />;
}

function NewThings({ items }: { items: AgentNotice['items'] }) {
  const { t } = useTranslation();
  return (
    <ul role="list">
      {items.map((item, index) => (
        <OutcomeRow key={index} icon={<Check aria-hidden="true" className="size-3.5" strokeWidth={3} />} tone="bg-success-soft text-success-foreground" state={t('agents.check.yes')} title={item.title} detail={item.detail} />
      ))}
    </ul>
  );
}

/** What already happened: an update, a version put back, a flow left as it was or stopped. */
function ToldPanel({ notice, kind, onClose }: { notice: AgentNotice; kind: NoticeKind; onClose: () => void }) {
  const { t } = useTranslation();
  const say = useAgentText();
  const navigate = useNavigate();
  const base = useAgentsBase();
  const { canWrite } = useAgentsOn();
  const seen = useSeeAgentNotice();
  const read = () => {
    seen.mutate(notice.id);
    onClose();
  };
  return (
    <AgentPanel
      title={say(noticeText([notice]).title)}
      onClose={onClose}
      testId="agent-notice-panel"
      footer={(
        <>
          <Button type="button" variant="outline" onClick={() => { read(); void navigate(agentFlowPath(base, notice.flowId)); }}>{t('agents.builder.seeFlow')}</Button>
          <Button type="button" onClick={read}>{t('agents.understood')}</Button>
        </>
      )}
    >
      {kind === 'stopped' ? <PanelAlert tone="danger" title={t('agents.notice.isStopped')}>{notice.text}</PanelAlert> : <CasaZenSays>{notice.text}</CasaZenSays>}
      {kind === 'handedOver' ? null : <NewThings items={notice.items} />}
      {canWrite && kind === 'updated' ? <BackToVersion flowId={notice.flowId} version={notice.fromVersion} onDone={read} /> : null}
    </AgentPanel>
  );
}

/** The new version is ready but may do more, or ask less: it starts only with a yes. */
function AvailablePanel({ notice, onClose }: { notice: AgentNotice; onClose: () => void }) {
  const { t } = useTranslation();
  const say = useAgentText();
  const { canWrite } = useAgentsOn();
  const seen = useSeeAgentNotice();
  const restore = useRestoreAgentFlow();
  const read = () => {
    seen.mutate(notice.id);
    onClose();
  };
  return (
    <AgentPanel
      title={say(noticeText([notice]).title)}
      busy={restore.isPending}
      onClose={onClose}
      testId="agent-notice-panel"
      footer={canWrite ? (
        <>
          <Button type="button" variant="outline" disabled={restore.isPending} onClick={read}>{t('agents.improvement.notNow')}</Button>
          <Button type="button" loading={restore.isPending} onClick={() => { restore.mutateAsync({ id: notice.flowId, version: notice.toVersion }).then(read, () => undefined); }} data-testid="agent-notice-use">{t('agents.improvement.use', { number: notice.toVersion })}</Button>
        </>
      ) : <Button type="button" onClick={read}>{t('agents.understood')}</Button>}
    >
      <CasaZenSays>{notice.text}</CasaZenSays>
      <NewThings items={notice.items} />
    </AgentPanel>
  );
}

function WaitingPanel({ notice, onClose }: { notice: AgentNotice; onClose: () => void }) {
  const { t } = useTranslation();
  const say = useAgentText();
  const base = useAgentsBase();
  const { contexts } = useWorkspace();
  const canBuy = hasAccountBillingPage(contexts);
  return (
    <AgentPanel
      title={say(noticeText([notice]).title)}
      onClose={onClose}
      testId="agent-notice-panel"
      footer={(
        <>
          <Button asChild variant={canBuy ? 'outline' : 'default'}><Link to={agentFlowPath(base, notice.flowId)} onClick={onClose}>{t('agents.notice.byHand')}</Link></Button>
          {canBuy ? <Button asChild><Link to={ACCOUNT_BILLING_PATH} onClick={onClose}>{t('agents.credit.add')}</Link></Button> : null}
        </>
      )}
    >
      <PanelAlert tone="danger" title={t('agents.notice.noCredit')}>{notice.text}</PanelAlert>
      <p className="text-[15px]">{t('agents.notice.withCredit')}</p>
      {canBuy ? null : <p className="text-sm">{t('agents.credit.askAdministrator')}</p>}
    </AgentPanel>
  );
}

/** The flows of a person who left the workspace, now of who is reading. */
export function HandedOverPanel({ notices, onClose }: { notices: readonly AgentNotice[]; onClose: () => void }) {
  const { t } = useTranslation();
  const say = useAgentText();
  const base = useAgentsBase();
  const flows = useAgentFlows().data ?? [];
  const seen = useSeeAgentNotice();
  const { title, detail } = noticeText(notices);
  const read = () => {
    notices.forEach(({ id }) => seen.mutate(id));
    onClose();
  };
  return (
    <AgentPanel
      title={say(title)}
      onClose={onClose}
      testId="agent-handed-over-panel"
      footer={(
        <>
          <Button asChild variant="outline"><Link to={base} onClick={read}>{t('agents.notice.seeFlows')}</Link></Button>
          <Button type="button" onClick={read}>{t('agents.understood')}</Button>
        </>
      )}
    >
      <CasaZenSays>{say(detail)}</CasaZenSays>
      <RowList>
        {notices.map((notice) => {
          const flow = flows.find((candidate) => candidate.id === notice.flowId);
          return <Row key={notice.id} title={notice.flowName} detail={flow ? t(`agents.flowStatus.${flow.status}`) : undefined} end={flow ? <KindChips stepKinds={flow.stepKinds} /> : undefined} />;
        })}
      </RowList>
    </AgentPanel>
  );
}
