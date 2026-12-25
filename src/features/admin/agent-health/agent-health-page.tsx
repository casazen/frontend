import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { refreshAgentHealth } from '@/queries/use-agent-health';
import { HEALTH_TABS, oneOf } from './health-model';
import { RoundPage } from './round-page';
import { TestsTab } from './tests-tab';
import { TrendTab } from './trend-tab';

export function AgentHealthPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [refreshing, setRefreshing] = useState(false);
  const round = params.get('round');
  if (round) return <RoundPage key={round} id={round} />;

  const tab = oneOf(params.get('tab'), HEALTH_TABS, 'trend');
  const refresh = () => {
    setRefreshing(true);
    void refreshAgentHealth(queryClient).finally(() => setRefreshing(false));
  };

  return (
    <div className="space-y-5 max-md:space-y-3">
      <PageHeader
        title={t('agents.health.title')}
        description={t('agents.health.description')}
        sectionTabs={false}
        action={tab === 'trend' ? <Button variant="outline" loading={refreshing} onClick={refresh}>{refreshing ? null : <RefreshCw className="size-4" aria-hidden="true" />}{t('admin.dashboard.refresh')}</Button> : undefined}
        phoneActions={<Button variant="ghost" size="icon" className="size-11" aria-label={t('admin.dashboard.refresh')} disabled={refreshing} onClick={refresh}><RefreshCw className="size-5" aria-hidden="true" /></Button>}
      />
      <Tabs
        label={t('agents.health.tabs.label')}
        selectLabel={t('agents.health.tabs.section')}
        items={HEALTH_TABS.map((value) => ({ value, label: t(`agents.health.tabs.${value}`) }))}
        value={tab}
        defaultValue="trend"
      >
        {tab === 'trend' ? <TrendTab /> : <TestsTab />}
      </Tabs>
    </div>
  );
}
