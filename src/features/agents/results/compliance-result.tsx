import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { ComplianceSummaryLine } from '@/features/compliance/components/compliance-summary-line';
import { useCockpit } from '@/features/compliance/use-cockpit';
import { Row, RowList } from '../components/agent-parts';
import { NothingHere, ResultCard, ResultLoading } from './result-parts';

const SHOWN = 4;

/** The evening look at what has to be sent: how it stands now, from the same place as the page of the duties. */
export function ComplianceResult({ url }: { url: string }) {
  const { t } = useTranslation();
  const { model, summary } = useCockpit();
  const rows = model ? [...model.fine.rows, ...model.start.rows, ...model.chore.rows] : [];
  return (
    <ResultCard title={t('agents.results.compliance.title')} testId="agent-result-compliance" open={{ to: url, label: t('agents.results.compliance.open') }}>
      {summary.isError ? <ErrorState title={t('compliance.summary.error')} error={summary.error} onRetry={() => void summary.refetch()} testId="agent-result-compliance-error" />
        : !model ? <ResultLoading /> : (
          <>
            <ComplianceSummaryLine lights={model.lights} variant="home" />
            {rows.length > 0 ? (
              <RowList className="mt-3">{rows.slice(0, SHOWN).map((row) => <Row key={row.id} title={row.title} detail={row.detail} />)}</RowList>
            ) : model.lights.lightsOn ? null : <NothingHere>{t('agents.results.compliance.none')}</NothingHere>}
          </>
        )}
    </ResultCard>
  );
}
