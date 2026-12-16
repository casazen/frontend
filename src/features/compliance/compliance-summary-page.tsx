import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { AutopilotDialog } from '@/features/compliance/autopilot/autopilot-dialog';
import { autopilotRelevant } from '@/features/compliance/autopilot/autopilot-model';
import { ComplianceSummaryWidget } from '@/features/compliance/compliance-summary-widget';
import { useComplianceSummary } from '@/features/compliance/use-compliance';
import { useWorkspace } from '@/hooks/use-workspace';

const countOf = (section: { count?: number } | null | undefined): number => (typeof section?.count === 'number' ? section.count : 0);

export function ComplianceSummaryPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const summary = useComplianceSummary();
  const [autopilotOpen, setAutopilotOpen] = useState(false);

  const canAccessProofs = hasPermission('short-rent', 'booking.read');
  const canReadTaxes = hasPermission('short-rent', 'payment.read');
  const canReadDocuments = hasPermission('short-rent', 'property.read');
  const canConfigure = hasPermission('short-rent', 'property.write') && hasPermission('short-rent', 'org.billing.admin');
  const canWrite = hasPermission('short-rent', 'booking.write');
  const showAutopilot = canWrite && autopilotRelevant(summary.data);

  return (
    <AppShell>
      <div className="space-y-4" data-testid="compliance-summary-page">
        <PageHeader
          title={t('compliance.page.title')}
          crumbs="auto"
          primary={
            showAutopilot
              ? { label: t('compliance.autopilot.button'), icon: Sparkles, onClick: () => setAutopilotOpen(true), testId: 'compliance-autopilot-open' }
              : undefined
          }
        />
        <ComplianceSummaryWidget />
        <nav className="flex flex-wrap items-center gap-x-5 text-sm font-medium text-primary-text" aria-label={t('workQueue.resources')}>
          {canAccessProofs && (
            <Link to="/app/short-rent/alloggiati/reports?tab=proofs" className="inline-flex min-h-11 items-center hover:underline">{t('complianceArchive.tabs.proofs')}</Link>
          )}
          {canReadTaxes && (
            <Link to="/app/short-rent/reports/tourist-tax" className="inline-flex min-h-11 items-center hover:underline">{t('workQueue.tax')}</Link>
          )}
          {canReadDocuments && (
            <Link to="/app/short-rent/documents" className="inline-flex min-h-11 items-center hover:underline">{t('nav.documents')}</Link>
          )}
          {canConfigure && (
            <>
              <Link to="/app/short-rent/compliance/sender" className="inline-flex min-h-11 items-center hover:underline">{t('nav.policeSender')}</Link>
              <Link to="/app/short-rent/compliance/identification" className="inline-flex min-h-11 items-center hover:underline">{t('nav.identification')}</Link>
            </>
          )}
        </nav>
        {canWrite ? (
          <AutopilotDialog
            open={autopilotOpen}
            onOpenChange={setAutopilotOpen}
            hostOnly={{ activation: countOf(summary.data?.propertiesPending), turnovers: countOf(summary.data?.turnoversPending) }}
          />
        ) : null}
      </div>
    </AppShell>
  );
}
