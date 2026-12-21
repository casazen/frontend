import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { InstitutionalSenderSettings } from '@/features/settings/organization/institutional-sender-settings';
import { useWorkspace } from '@/hooks/use-workspace';

export function DefaultSenderPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  return (
    <div className="space-y-6" data-testid="settings-default-sender">
      <PageHeader title={t('settingsCenter.pages.compliance_sender.title')} description={t('settingsCenter.pages.compliance_sender.description')} />
      <InstitutionalSenderSettings canWrite={hasPermission('short-rent', 'property.write')} />
    </div>
  );
}
