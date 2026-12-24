import { Link } from 'react-router-dom';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useState } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ReportPeriod } from '@/api/reports.api';
import { touristTaxSummaryCsvFileName } from '@/api/tourist-tax-summary.api';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { FilterRow, FilterSummary, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { SkeletonLine } from '@/components/ui/skeleton';
import { ComplianceConfigureLink } from '@/features/compliance/components/compliance-configure-link';
import { FIRST_FISCAL_YEAR } from '@/features/fiscal/fiscal-format';
import { PERIOD_PRESETS, periodProblem, presetPeriod, type PeriodPresetId } from '@/features/reports/report-period';
import { useWorkspace } from '@/hooks/use-workspace';
import { saveBlobAs } from '@/lib/file-download';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import {
  useDeleteTouristTaxRemittance,
  useDownloadTouristTaxReceipt,
  useDownloadTouristTaxSummaryCsv,
  useTouristTaxSummary,
} from '@/queries/use-tourist-tax-summary';
import type { TouristTaxComuneSummary, TouristTaxRemittance } from '@/types';
import { ComuneSummaryTable } from './comune-summary-table';
import { RecordPaymentDialog } from './record-payment-dialog';
import { TOURIST_TAX_PERIOD_SOURCE, formatCents, receiptFileName } from './tourist-tax-model';

const SHORT_DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

export function TouristTaxSummaryPage() {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const showYearEnd = flags.taxReportingExports && hasPermission('short-rent', 'payment.read');
  const canWrite = hasPermission('short-rent', 'payment.write');
  const today = todayInRome();

  const [preset, setPreset] = useState<PeriodPresetId>('thisYear');
  const [custom, setCustom] = useState<ReportPeriod>(() => presetPeriod('thisYear', today));
  const [recording, setRecording] = useState<{ row: TouristTaxComuneSummary; period: ReportPeriod } | null>(null);
  const [deleting, setDeleting] = useState<{ remittance: TouristTaxRemittance; open: boolean } | null>(null);

  const period = preset === 'custom' ? custom : presetPeriod(preset, today);
  const problem = periodProblem(period, TOURIST_TAX_PERIOD_SOURCE);
  const summary = useTouristTaxSummary(period, problem === null);
  const downloadCsv = useDownloadTouristTaxSummaryCsv();
  const downloadReceipt = useDownloadTouristTaxReceipt();
  const deleteRemittance = useDeleteTouristTaxRemittance();

  const choosePreset = (next: PeriodPresetId) => {
    if (next === 'custom') setCustom(period);
    setPreset(next);
  };

  const onDownloadCsv = () => {
    if (problem === null) {
      downloadCsv.mutate(period, { onSuccess: (blob) => saveBlobAs(blob, touristTaxSummaryCsvFileName(period)) });
    }
  };
  const onDownloadReceipt = (remittance: TouristTaxRemittance) =>
    downloadReceipt.mutate(remittance.id, { onSuccess: (blob) => saveBlobAs(blob, receiptFileName(remittance, blob)) });

  const toDelete = deleting?.remittance;
  const data = problem === null ? summary.data : undefined;

  return (
    <AppShell>
      <div className="space-y-4" data-testid="tourist-tax-summary-page">
        <PageHeader
          title={t('nav.touristTax')}
          description={t('reports.touristTax.description')}
          crumbs="auto"
          action={
            <div className="flex flex-wrap items-center gap-2">
            <ComplianceConfigureLink page="tourist-tax" subject={t('nav.touristTax')} testId="tourist-tax-configure" />
            <Button
              type="button"
              variant="outline"
              loading={downloadCsv.isPending}
              disabled={problem !== null}
              onClick={onDownloadCsv}
              data-testid="tourist-tax-csv"
            >
              <Download aria-hidden="true" className="size-4" />
              {t('reports.touristTax.csv.download')}
            </Button>
            </div>
          }
        />

        <FilterRow
          label={t('reports.dialog.period')}
          testId="tourist-tax-filters"
          start={
            <FilterSummary
              testId="tourist-tax-range"
              items={[
                t('reports.dialog.range', {
                  from: formatStayDate(period.from, i18n.language, SHORT_DATE),
                  to: formatStayDate(period.to, i18n.language, SHORT_DATE),
                }),
              ]}
            />
          }
          end={
            <>
              {showYearEnd && (
                <Link className="inline-flex min-h-11 items-center text-sm font-medium text-primary-text hover:underline" to="/app/short-rent/reports/tourist-tax/year-end">
                  {t('workQueue.yearEnd')}
                </Link>
              )}
              <FiltersMenu count={preset === 'thisYear' ? 0 : 1} onClear={preset === 'thisYear' ? undefined : () => setPreset('thisYear')} triggerTestId="tourist-tax-filters-button">
                <FiltersFields>
                  <Field label={t('reports.dialog.period')}>
                    <Select value={preset} onChange={(event) => choosePreset(event.target.value as PeriodPresetId)} data-testid="tourist-tax-period">
                      {PERIOD_PRESETS.map((id) => (
                        <option key={id} value={id}>
                          {t(`reports.preset.${id}`)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {preset === 'custom' ? (
                    <>
                      <Field label={t('reports.dialog.customFrom')}>
                        <Input
                          type="date"
                          value={custom.from}
                          min="2000-01-01"
                          max="2100-12-31"
                          onChange={(event) => setCustom((current) => ({ ...current, from: event.target.value }))}
                          data-testid="tourist-tax-from"
                        />
                      </Field>
                      <Field label={t('reports.dialog.customTo')}>
                        <Input
                          type="date"
                          value={custom.to}
                          min="2000-01-01"
                          max="2100-12-31"
                          onChange={(event) => setCustom((current) => ({ ...current, to: event.target.value }))}
                          data-testid="tourist-tax-to"
                        />
                      </Field>
                    </>
                  ) : null}
                </FiltersFields>
              </FiltersMenu>
            </>
          }
        />

        {problem ? (
          <p role="alert" className="text-sm text-destructive" data-testid="tourist-tax-problem">
            {t(`reports.error.${problem}`, { year: FIRST_FISCAL_YEAR })}
          </p>
        ) : data ? (
          <div
            className={cn('space-y-4', summary.isPlaceholderData && 'opacity-60')}
            aria-busy={summary.isPlaceholderData}
            data-testid="tourist-tax-results"
          >
            {data.paymentsHidden ? (
              <Alert variant="info" data-testid="tourist-tax-payments-hidden">
                {t('reports.touristTax.paymentsHidden')}
              </Alert>
            ) : null}

            {data.comuni.length === 0 ? (
              <p className="text-sm text-foreground/70" data-testid="tourist-tax-empty">
                {data.paymentsHidden ? t('reports.touristTax.emptyHidden') : t('reports.touristTax.empty')}
              </p>
            ) : (
              <ComuneSummaryTable
                summary={data}
                canWrite={canWrite}
                downloadingId={downloadReceipt.isPending ? (downloadReceipt.variables ?? null) : null}
                onRecord={(row) => setRecording({ row, period: data.period })}
                onDownloadReceipt={onDownloadReceipt}
                onDeleteRemittance={(remittance) => setDeleting({ remittance, open: true })}
              />
            )}

            {data.total.staysWithoutAmount > 0 ? (
              <Alert variant="warning" data-testid="tourist-tax-incomplete-note">
                {t('reports.touristTax.incompleteNote', { count: data.total.staysWithoutAmount })}
              </Alert>
            ) : null}

            <p className="text-sm text-foreground/70" data-testid="tourist-tax-basis">
              {data.paymentsHidden ? t('reports.touristTax.basisHidden') : t('reports.touristTax.basis')}
            </p>
          </div>
        ) : summary.isError ? (
          <ErrorState
            title={t('reports.touristTax.error')}
            error={summary.error}
            onRetry={() => void summary.refetch()}
            testId="tourist-tax-error"
          />
        ) : (
          <SkeletonLine lines={4} />
        )}

        <RecordPaymentDialog comune={recording?.row ?? null} period={recording?.period ?? period} onClose={() => setRecording(null)} />

        <ConfirmationDialog
          open={deleting?.open ?? false}
          onOpenChange={(open) => setDeleting((current) => (current ? { ...current, open } : current))}
          title={t('reports.touristTax.remittances.delete.title')}
          description={
            toDelete
              ? t('reports.touristTax.remittances.delete.confirm', {
                  amount: formatCents(toDelete.amountCents, i18n.language),
                  comune: toDelete.comune,
                  date: formatStayDate(toDelete.paidOn, i18n.language, SHORT_DATE),
                })
              : ''
          }
          confirmLabel={t('reports.touristTax.remittances.delete.button')}
          variant="destructive"
          isLoading={deleteRemittance.isPending}
          onConfirm={async () => {
            if (toDelete) await deleteRemittance.mutateAsync(toDelete.id).catch(() => undefined);
          }}
        />
      </div>
    </AppShell>
  );
}
