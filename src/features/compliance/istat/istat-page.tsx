import { useState } from 'react';
import { ChartColumn, CheckCircle2, Download, Upload } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { InfoCard } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { FilterPill, FilterRow, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { ComplianceConfigureLink } from '@/features/compliance/components/compliance-configure-link';
import { IstatCoverageNotice } from '@/features/compliance/components/istat-coverage-notice';
import { ProofUploadDialog, type ProofUploadPrefill } from '@/features/compliance/components/proof-upload-dialog';
import { Ross1000Panel } from '@/features/compliance/components/ross1000-panel';
import { Ross1000MonthSection } from '@/features/compliance/ross1000/ross1000-month';
import { formatPeriod, listedMonths } from '@/features/compliance/lib/archive-model';
import { useComplianceSummary } from '@/features/compliance/use-compliance';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { endOfMonth, formatRomeDateTime, todayInRome } from '@/lib/stay-dates';
import { useComplianceEvidence, useCoverageReport, useDownloadProof } from '@/queries/compliance-archive';
import { useDirectRoutes } from '@/queries/use-direct-routes';
import { useProperties } from '@/queries/use-properties';
import type { ComplianceProofKind, Property } from '@/types';
import { hasDailySend, monthRowsOf, owesIstat, pendingMonthsOf, readMonth, STATE_TONES, type IstatMonthRow } from './istat-month-model';

const MAX_PROOFS = 100;
const NO_PROPERTIES: Property[] = [];
const UPLOAD_KINDS: ComplianceProofKind[] = ['IstatProof'];
const ARCHIVE_PATH = '/app/short-rent/alloggiati/reports';

export function IstatPage() {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const [params, setParams] = useSearchParams();
  const { hasPermission } = useWorkspace();
  const features = useFeatureFlags();
  const canUpload = hasPermission('short-rent', 'alloggiati.submit');
  const canWriteProperty = hasPermission('short-rent', 'property.write');
  const today = todayInRome();
  const month = readMonth(params.get('period')) ?? today.slice(0, 7);
  const range = { from: `${month}-01`, to: endOfMonth(`${month}-01`) };

  const propertiesQuery = useProperties({ mode: 'short' }, { fresh: true });
  const allProperties = Array.isArray(propertiesQuery.data) ? propertiesQuery.data : NO_PROPERTIES;
  const properties = allProperties.filter(owesIstat);
  const chosen = properties.find((property) => property.id === params.get('property'));
  const withReport = features.flags.complianceTrafficLight;
  const ready = !features.isLoading;
  const report = useCoverageReport({ ...range, propertyId: chosen?.id }, ready && withReport);
  const proofs = useComplianceEvidence({ ...range, propertyId: chosen?.id, kind: 'IstatProof', page: 1, pageSize: MAX_PROOFS }, ready);
  const pendingMonths = pendingMonthsOf(useComplianceSummary().data?.periodItems?.items);
  const download = useDownloadProof();
  const [uploading, setUploading] = useState<ProofUploadPrefill | null>(null);

  const change = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next, { replace: true, preventScrollReset: true });
  };

  const rows = monthRowsOf(chosen ? [chosen] : properties, withReport ? (report.data?.rows ?? null) : null, proofs.data?.items ?? [], month);
  const months = [...new Set([...listedMonths(today), ...pendingMonths.map((pending) => pending.month), month])].sort().reverse();
  const allDone = rows.some((row) => row.state === 'proven') && rows.every((row) => row.state === 'proven' || row.state === 'notApplicable');
  const failed = [propertiesQuery, proofs, ...(withReport ? [report] : [])].find((query) => query.isError);
  const stale = proofs.isPlaceholderData || (withReport && report.isPlaceholderData);
  const loading = !ready || propertiesQuery.isLoading || proofs.isLoading || (withReport && report.isLoading) || stale;

  const askedUpload = canUpload && !propertiesQuery.isLoading && params.get('upload') === '1';
  const prefill = uploading ?? (askedUpload ? { propertyId: chosen?.id, kind: 'IstatProof' as const, period: month } : null);
  const closeUpload = () => {
    setUploading(null);
    if (params.has('upload')) change({ upload: null });
  };

  return (
    <AppShell>
      <div className="space-y-6" data-testid="istat-page">
        <PageHeader
          title={t('nav.istat')}
          description={t('istatPage.description')}
          crumbs="auto"
          action={<ComplianceConfigureLink page="portals" subject={t('nav.istat')} testId="istat-configure" />}
          primary={
            canUpload && properties.length > 0
              ? { label: t('complianceArchive.coverage.upload'), icon: Upload, onClick: () => setUploading({ propertyId: chosen?.id, kind: 'IstatProof', period: month }), testId: 'istat-upload-open' }
              : undefined
          }
          mobilePrimary="none"
        />

        <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-4">
            <FilterRow
              label={t('listView.filters.title')}
              testId="istat-filters"
              start={
                <Select aria-label={t('istatPage.month')} value={month} onChange={(event) => change({ period: event.target.value })} data-testid="istat-month">
                  {months.map((value) => <option key={value} value={value}>{formatPeriod(value, language)}</option>)}
                </Select>
              }
              pillsLabel={t('istatPage.pendingMonths')}
              pills={
                pendingMonths.length > 0
                  ? pendingMonths.map((pending) => (
                      <FilterPill key={pending.month} aria-pressed={pending.month === month} count={pending.count} onClick={() => change({ period: pending.month })} data-testid={`istat-pending-${pending.month}`}>
                        {t('istatPage.toProve', { month: formatPeriod(pending.month, language) })}
                      </FilterPill>
                    ))
                  : undefined
              }
              end={
                properties.length > 1 ? (
                  <FiltersMenu count={chosen ? 1 : 0} onClear={chosen ? () => change({ property: null }) : undefined} triggerTestId="istat-filters-button">
                    <FiltersFields>
                      <Field label={t('complianceArchive.filters.property')}>
                        <Select value={chosen?.id ?? ''} onChange={(event) => change({ property: event.target.value || null })} data-testid="istat-filter-property">
                          <option value="">{t('complianceArchive.filters.allProperties')}</option>
                          {properties.map((property) => <option key={property.id} value={property.id}>{property.name}</option>)}
                        </Select>
                      </Field>
                    </FiltersFields>
                  </FiltersMenu>
                ) : undefined
              }
            />

            {allDone && !loading && !failed ? (
              <p role="status" className="flex items-start gap-3 rounded-xl bg-success-soft p-4 text-sm text-success-foreground" data-testid="istat-all-done">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span><strong className="block">{t('istatPage.done.title')}</strong>{t('istatPage.done.description')}</span>
              </p>
            ) : null}

            {failed ? (
              <ErrorState title={t('istatPage.loadError')} error={failed.error} onRetry={() => void failed.refetch()} testId="istat-error" />
            ) : (
              <div data-guide="istat-month">
                <MonthTable
                  rows={rows}
                  label={t('istatPage.tableLabel', { month: formatPeriod(month, language) })}
                  loading={loading}
                  canUpload={canUpload}
                  downloading={download.isPending}
                  onDownload={(row) => row.proof && download.mutate(row.proof)}
                  onUpload={(row) => setUploading({ propertyId: row.propertyId, kind: 'IstatProof', period: month })}
                />
              </div>
            )}

            <DailySend properties={(chosen ? [chosen] : properties).filter(hasDailySend)} canWrite={canWriteProperty} month={features.flags.complianceWorkbench ? month : null} />
          </div>

          <aside className="grid min-w-0 gap-4" aria-label={t('istatPage.sender.title')}>
            <InfoCard title={t('istatPage.sender.title')} data-testid="istat-sender">
              <p className="text-sm text-foreground/80">{t('istatPage.sender.description')}</p>
              {chosen ?? (properties.length === 1 ? properties[0] : null) ? (
                <IstatCoverageNotice propertyId={(chosen ?? properties[0]).id} compact />
              ) : null}
              <Link to={`${ARCHIVE_PATH}?kind=IstatProof&tab=proofs`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-text underline" data-testid="istat-archive-link">
                {t('nav.complianceProofs')}
              </Link>
            </InfoCard>
          </aside>
        </div>
      </div>

      <ProofUploadDialog
        open={prefill !== null}
        onClose={closeUpload}
        properties={properties}
        kinds={UPLOAD_KINDS}
        prefill={prefill ?? undefined}
        alloggiatiPortalUrl={proofs.data?.alloggiatiPortalUrl}
      />
    </AppShell>
  );
}

interface MonthTableProps {
  rows: IstatMonthRow[];
  label: string;
  loading: boolean;
  canUpload: boolean;
  downloading: boolean;
  onDownload: (row: IstatMonthRow) => void;
  onUpload: (row: IstatMonthRow) => void;
}

function MonthTable({ rows, label, loading, canUpload, downloading, onDownload, onUpload }: MonthTableProps) {
  const { t, i18n } = useTranslation();
  const status = (row: IstatMonthRow) => <StatusPill tone={STATE_TONES[row.state]} data-testid="istat-state" data-state={row.state}>{t(`istatPage.state.${row.state}`)}</StatusPill>;
  const deadline = (row: IstatMonthRow) =>
    row.coverage?.deadlineAt && (row.state === 'missing' || row.state === 'open' || row.state === 'toVerify')
      ? formatRomeDateTime(row.coverage.deadlineAt, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' })
      : null;
  const actions = (row: IstatMonthRow) =>
    row.proof ? (
      <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" disabled={downloading} onClick={() => onDownload(row)} aria-label={t('istatPage.downloadOf', { property: row.propertyName })}>
        <Download aria-hidden="true" className="size-4" />
        {t('istatPage.download')}
      </Button>
    ) : canUpload && row.state !== 'notApplicable' && row.state !== 'open' && row.state !== 'proven' ? (
      <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" onClick={() => onUpload(row)} aria-label={t('istatPage.uploadOf', { property: row.propertyName })}>
        <Upload aria-hidden="true" className="size-4" />
        {t('complianceArchive.coverage.upload')}
      </Button>
    ) : null;
  const columns: DataColumn<IstatMonthRow>[] = [
    { key: 'propertyName', header: t('complianceArchive.filters.property'), rowHeader: true },
    { key: 'state', header: t('alloggiatiPage.columns.status'), cell: status },
    { key: 'deadline', header: t('alloggiati.deadline'), cell: (row) => deadline(row) ?? '—' },
  ];

  return (
    <DataView
      label={label}
      rows={rows}
      columns={columns}
      isLoading={loading}
      rowKey={(row) => row.propertyId}
      rowTestId={(row) => `istat-row-${row.propertyId}`}
      rowActions={actions}
      empty={{ icon: ChartColumn, title: t('istatPage.empty.title'), description: t('istatPage.empty.description') }}
      renderCard={(row) => (
        <div className="grid gap-2">
          <p className="font-semibold">{row.propertyName}</p>
          <span className="flex flex-wrap items-center gap-2 text-sm">{status(row)}{deadline(row) ? t('complianceArchive.coverage.deadline', { when: deadline(row) }) : null}</span>
          <div>{actions(row)}</div>
        </div>
      )}
    />
  );
}

function DailySend({ properties, canWrite, month }: { properties: Property[]; canWrite: boolean; month: string | null }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const [picked, setPicked] = useState('');
  const property = properties.find((candidate) => candidate.id === picked) ?? properties[0];
  if (!property || !canWrite || !hasPermission('short-rent', 'guest.read')) return null;
  return (
    <section className="space-y-3" aria-label={t('istatPage.daily')} data-testid="istat-daily" data-guide="istat-days">
      {properties.length > 1 ? (
        <Field label={t('istatPage.dailyProperty')} className="max-w-sm">
          <Select value={property.id} onChange={(event) => setPicked(event.target.value)} data-testid="istat-daily-property">
            {properties.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
          </Select>
        </Field>
      ) : null}
      {month ? <Ross1000MonthSection key={`${property.id}-${month}`} property={property} month={month} /> : <DailyPanel propertyId={property.id} />}
    </section>
  );
}

function DailyPanel({ propertyId }: { propertyId: string }) {
  const routes = useDirectRoutes(propertyId);
  return <Ross1000Panel propertyId={propertyId} canWrite canSend={Boolean(routes.data?.istatAvailable && routes.data.effectiveFrom.istat)} />;
}
