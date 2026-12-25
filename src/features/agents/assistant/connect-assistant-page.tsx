import { useState, type ReactNode } from 'react';
import { Check, Clock, Eye, Info, Plug, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { StatusPill } from '@/components/shared/status/status-pill';
import { SettingSwitch } from '@/features/settings-center/components/setting-switch';
import { useWorkspace } from '@/hooks/use-workspace';
import { useAgentAssistant, useAllowAgentAssistant } from '@/queries/agents.queries';
import type { AgentAssistantLink } from '@/types/agents.types';
import { AGENT_PILL_CLASS } from '../components/agent-looks';
import { AgentCard } from '../components/agent-parts';
import { ListLoading } from '../components/list-states';
import { ASSISTANT_NAMES, ASSISTANTS } from './assistant-guides';
import { ConnectSteps } from './connect-steps';

const APPROVALS_PATH = '/app/short-rent/approval-queue';
const APPROVAL_PERMISSION = 'approval.decide';

export function ConnectAssistantPage() {
  const { t } = useTranslation();
  const link = useAgentAssistant();
  return (
    <div className="space-y-5 max-md:space-y-3.5" data-testid="connect-assistant-page">
      <PageHeader title={t('nav.connectedAssistant')} description={t('settingsCenter.pages.integrations_assistant.intro')} crumbs="auto" sectionTabs={false} />
      {link.data ? <Connection link={link.data} onRetry={() => void link.refetch()} />
        : link.isError ? <ErrorState title={t('agents.assistant.loadError')} error={link.error} onRetry={() => void link.refetch()} testId="assistant-error" />
          : <ListLoading testId="assistant-loading" />}
    </div>
  );
}

function Connection({ link, onRetry }: { link: AgentAssistantLink; onRetry: () => void }) {
  const { t } = useTranslation();
  if (link.reasonCode === 'not_configured') {
    return (
      <Notice testId="assistant-not-configured">
        <EmptyState icon={Clock} titleAs="h2" title={t('agents.assistant.notConfigured.title')} description={t('agents.assistant.notConfigured.text')} secondaryAction={{ label: t('shared.errorState.retry'), onClick: onRetry }} />
      </Notice>
    );
  }
  if (link.reasonCode === 'org_off') {
    if (!link.canManage) {
      return (
        <Notice testId="assistant-org-off">
          <EmptyState icon={UserRound} titleAs="h2" title={t('agents.assistant.orgOff.title')} description={t('agents.assistant.orgOff.text')} />
        </Notice>
      );
    }
    return (
      <>
        <Permission allowed={false} />
        <WhatItWillDo />
      </>
    );
  }
  if (!link.available || !link.url) {
    return <Notice testId="assistant-off"><EmptyState icon={Plug} titleAs="h2" title={t('agents.assistant.off.title')} description={t('agents.assistant.off.text')} /></Notice>;
  }
  return (
    <>
      {link.canManage ? <Permission allowed /> : null}
      <ConnectSteps url={link.url} />
      <WhatItCanDo canAct={link.canAct} />
      <HowToDisconnect />
    </>
  );
}

function Notice({ children, testId }: { children: ReactNode; testId: string }) {
  return <AgentCard testId={testId}>{children}</AgentCard>;
}

/** The names of the guests leave CasaZen: the administrator says yes for the whole workspace, and can take it back at once. */
function Permission({ allowed }: { allowed: boolean }) {
  const { t } = useTranslation();
  const allow = useAllowAgentAssistant();
  const [asking, setAsking] = useState(false);
  return (
    <AgentCard testId="assistant-permission">
      <SettingSwitch
        title={t('agents.assistant.permission.title')}
        hint={`${t('agents.assistant.permission.leaves')} ${t(allowed ? 'agents.assistant.permission.on' : 'agents.assistant.permission.off')}`}
        checked={allowed}
        disabled={allow.isPending}
        onChange={(wanted) => (wanted ? setAsking(true) : allow.mutate(false))}
        testId="assistant-allow"
      />
      <ConfirmationDialog
        open={asking}
        onOpenChange={setAsking}
        title={t('agents.assistant.permission.askTitle')}
        description={t('agents.assistant.permission.askText')}
        confirmLabel={t('agents.assistant.permission.confirm')}
        isLoading={allow.isPending}
        onConfirm={async () => { await allow.mutateAsync(true); }}
      />
    </AgentCard>
  );
}

function Point({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-[15px]">
      <Icon aria-hidden="true" className="mt-0.5 size-[18px] shrink-0 text-(--ink-700)" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/** «Da approvare» as a link for who can open it, and as its name for everybody else. */
function useApprovals() {
  const { hasPermission } = useWorkspace();
  const approves = hasPermission('short-rent', APPROVAL_PERMISSION);
  const page = approves
    ? <Link to={APPROVALS_PATH} className="rounded-sm text-primary-text underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
    : <span />;
  return { approves, page };
}

/** Whether an assistant may ask for actions is known only once it is allowed: before that nothing is promised. */
function WhatItWillDo() {
  const { t } = useTranslation();
  const { page } = useApprovals();
  return (
    <AgentCard title={t('agents.assistant.before.title')} testId="assistant-before">
      <ul role="list" className="space-y-3">
        <Point icon={Eye}>{t('agents.assistant.before.sees')}</Point>
        <Point icon={Check}><Trans i18nKey="agents.assistant.before.acts" components={{ page }} /></Point>
        <Point icon={ShieldCheck}>{t('agents.assistant.can.neverGets')}</Point>
      </ul>
    </AgentCard>
  );
}

function WhatItCanDo({ canAct }: { canAct: boolean }) {
  const { t } = useTranslation();
  const { approves, page } = useApprovals();
  return (
    <AgentCard
      title={t('agents.assistant.can.title')}
      testId="assistant-can"
      action={<StatusPill tone={canAct ? 'info' : 'neutral'} className={AGENT_PILL_CLASS}>{t(canAct ? 'agents.assistant.can.acts' : 'agents.assistant.can.reads')}</StatusPill>}
    >
      <ul role="list" className="space-y-3">
        <Point icon={Eye}>{t('agents.assistant.can.sees')}</Point>
        <Point icon={Check}>
          {canAct ? <Trans i18nKey={approves ? 'agents.assistant.can.actsText' : 'agents.assistant.can.actsForOthers'} components={{ page }} /> : t('agents.assistant.can.readsText')}
        </Point>
        <Point icon={ShieldCheck}>{t('agents.assistant.can.neverGets')}</Point>
        <Point icon={Info}>{t('agents.assistant.can.leaves')}</Point>
      </ul>
    </AgentCard>
  );
}

function HowToDisconnect() {
  const { t } = useTranslation();
  return (
    <AgentCard title={t('agents.assistant.disconnect.title')} testId="assistant-disconnect">
      <dl className="divide-y">
        {ASSISTANTS.map((assistant) => (
          <div key={assistant} className="py-3.5 first:pt-0 last:pb-0">
            <dt className="text-[15px] font-semibold">{ASSISTANT_NAMES[assistant]}</dt>
            <dd className="text-sm text-(--stone-700)">{t(`agents.assistant.disconnect.${assistant}`)}</dd>
          </div>
        ))}
      </dl>
    </AgentCard>
  );
}
