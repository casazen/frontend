import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/hooks/use-workspace';
import { ACCOUNT_BILLING_PATH } from '@/lib/billing-routes';
import { hasAccountBillingPage } from '@/lib/org-billing-admin';
import type { AgentFlowSummary } from '@/types/agents.types';
import { monthName } from '../agents-model';
import { AgentPanel, CasaZenSays, PanelAlert } from './agent-panel';
import { KindChips, Row, RowList } from './agent-parts';

export function WelcomePanel({ flows, onClose }: { flows: readonly AgentFlowSummary[]; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <AgentPanel title={t('agents.welcome.title', { count: flows.length })} onClose={onClose} testId="agent-welcome" footer={<Button type="button" onClick={onClose}>{t('agents.understood')}</Button>}>
      <CasaZenSays>{t('agents.welcome.text')}</CasaZenSays>
      <RowList>
        {flows.map((flow) => <Row key={flow.id} title={flow.name} detail={t(`agents.welcome.status.${flow.status}`)} end={<KindChips stepKinds={flow.stepKinds} />} />)}
      </RowList>
    </AgentPanel>
  );
}

interface CreditPanelProps {
  waiting: number;
  onSeeUsage: () => void;
  onClose: () => void;
}

export function CreditPanel({ waiting, onSeeUsage, onClose }: CreditPanelProps) {
  const { t, i18n } = useTranslation();
  const { contexts } = useWorkspace();
  const canBuy = hasAccountBillingPage(contexts);
  return (
    <AgentPanel
      title={t('agents.credit.pausedTitle')}
      onClose={onClose}
      testId="agent-credit-panel"
      footer={(
        <>
          <Button type="button" variant={canBuy ? 'outline' : 'default'} onClick={onSeeUsage}>{t('agents.credit.seeUsage')}</Button>
          {canBuy ? <Button asChild><Link to={ACCOUNT_BILLING_PATH}>{t('agents.credit.add')}</Link></Button> : null}
        </>
      )}
    >
      <PanelAlert tone="warning" title={t('agents.credit.finished', { month: monthName(i18n.language) })}>
        {waiting > 0 ? t('agents.credit.waiting', { count: waiting }) : t('agents.credit.noneWaiting')}
      </PanelAlert>
      {canBuy ? null : <p className="text-sm">{t('agents.credit.askAdministrator')}</p>}
    </AgentPanel>
  );
}
