import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { useTranslation } from 'react-i18next';
import { ReportViewTabs } from './report-view-tabs';

export function OwnersView() {
  const { t } = useTranslation();
  return (
    <AppShell>
      <div className="space-y-5" data-testid="report-suite-owners">
        <PageHeader title={t('reports.title')} sectionTabs={false} />
        <ReportViewTabs view="owners" />
      </div>
    </AppShell>
  );
}
