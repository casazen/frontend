import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { SettingsCard } from '@/components/shared/settings-card';
import { Button } from '@/components/ui/button';
import { AGENTS_PATH } from '@/features/agents/agents-paths';
import { useAgentsOn } from '@/features/agents/use-agents-on';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { commercialRouteAllowed } from '@/features/onboarding/commercial-access';
import { BiometricSettingsCard } from './components/biometric-settings-card';

const ROUTINES_PATH = '/app/short-rent/automations';

export function AiSettingsPage() {
  const { t } = useTranslation();
  const profile = useCommercialProfile();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const canConfigure = hasPermission('short-rent', 'property.write');
  const agents = useAgentsOn().on;
  if (!commercialRouteAllowed(profile, ROUTINES_PATH)) return null;
  const showIdentity = commercialRouteAllowed(profile, '/app/short-rent/compliance/identification');
  const otherSettings = [
    { path: '/app/short-rent/settings/assistant', title: 'nav.assistant', description: 'aiSettings.assistantDescription', visible: flags.messageAssistant && canConfigure },
    { path: '/app/admin/ai', title: 'nav.ai', description: 'aiSettings.provider', visible: hasPermission('admin', 'admin.seo.read') },
  ];
  return (
    <div className="workspace-page space-y-4">
      <PageHeader title={t('aiSettings.pageTitle')} crumbs="auto" />
      {agents ? (
        <SettingsCard title={t('nav.agents')} testId="ai-agents-entry">
          <p className="text-sm">{t('settingsCenter.pages.operations_agents.intro')}</p>
          <Button asChild variant="outline"><Link to={AGENTS_PATH}>{t('agents.places.openAgents')}</Link></Button>
        </SettingsCard>
      ) : flags.routines && canConfigure && (
        <SettingsCard title={t('nav.routines')} testId="ai-routines-entry">
          <p className="text-sm">{t('aiSettings.routineDescription')}</p>
          <div className="space-y-1 rounded-lg border bg-muted/60 px-4 py-3 text-sm">
            <p>{t('aiSettings.example')}</p>
            <p><strong>{t('aiSettings.exampleTrigger')}</strong> → {t('aiSettings.exampleAction')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link to={ROUTINES_PATH}>{t('aiSettings.openRoutines')}</Link></Button>
            <Button asChild variant="ghost"><Link to={ROUTINES_PATH + '?view=library'}>{t('aiSettings.browseTemplates')}</Link></Button>
          </div>
        </SettingsCard>
      )}
      {otherSettings.filter(link => link.visible && commercialRouteAllowed(profile, link.path)).map(({ path, title, description }) => (
        <SettingsCard key={path} title={t(title)}>
          <p className="text-sm">{t(description)}</p>
          <Button asChild variant="outline">
            <Link to={path}>{t('aiSettings.openSettings')}<span className="sr-only"> · {t(title)}</span></Link>
          </Button>
        </SettingsCard>
      ))}
      {showIdentity && <BiometricSettingsCard compact />}
      <p className="flex items-center gap-2 rounded-lg border bg-muted/60 px-4 py-3 text-sm">
        <Lock aria-hidden="true" className="size-4 shrink-0" />
        {t('aiSettings.platformNote')}
      </p>
    </div>
  );
}
