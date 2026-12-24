import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { AutopilotDialog } from '@/features/compliance/autopilot/autopilot-dialog';
import { autopilotRelevant } from '@/features/compliance/autopilot/autopilot-model';
import { StatStrip, StatTile } from '@/components/shared/calm';
import { ComplianceConfigureLink } from '@/features/compliance/components/compliance-configure-link';
import { CredentialsRefusedNotice, PropertyObligationsTable } from '@/features/compliance/obligations/property-obligations';
import { sectionCountsOf } from '@/features/compliance/lib/section-counts';
import { ComplianceSummaryWidget } from '@/features/compliance/compliance-summary-widget';
import { useComplianceSummary } from '@/features/compliance/use-compliance';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';

const countOf = (section: { count?: number } | null | undefined): number => (typeof section?.count === 'number' ? section.count : 0);

export function ComplianceSummaryPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const summary = useComplianceSummary();
  const workbench = useFeatureFlags().flags.complianceWorkbench;
  const [autopilotOpen, setAutopilotOpen] = useState(false);

  const canWrite = hasPermission('short-rent', 'booking.write');
  const showAutopilot = canWrite && autopilotRelevant(summary.data);

  return (
    <AppShell>
      <div className="space-y-4" data-testid="compliance-summary-page">
        <PageHeader
          title={t('nav.compliance')}
          description={t('complianceSection.description')}
          crumbs="auto"
          action={<ComplianceConfigureLink subject={t('nav.compliance')} />}
          primary={
            showAutopilot
              ? { label: t('compliance.autopilot.button'), icon: Sparkles, onClick: () => setAutopilotOpen(true), testId: 'compliance-autopilot-open' }
              : undefined
          }
        />
        <SectionTiles />
        {workbench ? <CredentialsRefusedNotice /> : null}
        <ComplianceSummaryWidget />
        {workbench ? <PropertyObligationsTable /> : null}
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

function SectionTiles() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const { data } = useComplianceSummary();
  if (!data) return null;
  const counts = sectionCountsOf(data);
  // The months come only with the traffic light: without it a zero would say «nothing to send» on no data.
  const knowsMonths = flags.complianceTrafficLight && data.periodItems !== undefined;
  const tone = (count: number, alert: 'warning' | 'danger') => (count > 0 ? alert : 'neutral');

  return (
    <StatStrip label={t('complianceSection.tiles.label')} pairsOnPhone data-testid="compliance-tiles">
      <StatTile label={t('complianceSection.tiles.toSend')} value={counts.alloggiatiToSend} tone={tone(counts.alloggiatiToSend, 'warning')} href="/app/short-rent/alloggiati?state=toSend" />
      <StatTile label={t('complianceSection.tiles.rejected')} value={counts.alloggiatiRejected} tone={tone(counts.alloggiatiRejected, 'danger')} href="/app/short-rent/alloggiati?state=rejected" />
      {knowsMonths ? <StatTile label={t('complianceSection.tiles.istat')} value={counts.istatToProve} tone={tone(counts.istatToProve, 'warning')} href="/app/short-rent/compliance/istat" /> : null}
      {knowsMonths && hasPermission('short-rent', 'payment.read') ? (
        <StatTile label={t('complianceSection.tiles.touristTax')} value={counts.touristTaxToDeclare} tone={tone(counts.touristTaxToDeclare, 'warning')} href="/app/short-rent/reports/tourist-tax" />
      ) : null}
    </StatStrip>
  );
}
