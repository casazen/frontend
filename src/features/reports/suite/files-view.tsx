import { useContext, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ReportAccessDeniedError } from '@/api/report-files';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { getManifestEntry, isEntryAvailable } from '@/config/route-manifest';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { FIRST_FISCAL_YEAR } from '@/features/fiscal/fiscal-format';
import { FiscalReportTables } from '@/features/fiscal/fiscal-reports-page';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getProblemMessage } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import type { FilesAnswer } from '@/types/report-suite-money.types';
import { ReportDisclosure } from './report-disclosure';
import { ReportEmailCard } from './report-email-card';
import { suiteFiles, type SuiteFile, type SuiteFileFormat } from './report-file-list';
import { useReportFilters } from './report-filters';
import { Kpi, KpiGrid, ReportCard } from './report-parts';
import { suiteFormat } from './report-suite-format';
import { ReportSuiteLayout, type ReportViewContent } from './report-suite-layout';

const FISCAL_PAGE = '/app/short-rent/fiscal/reports';

export function FilesView() {
  return <ReportSuiteLayout<FilesAnswer> view="files">{(content) => <FilesContent {...content} />}</ReportSuiteLayout>;
}

function FilesContent({ data: { view }, frame, format }: ReportViewContent<FilesAnswer>) {
  const { t, i18n } = useTranslation();
  const { query } = useReportFilters();
  const { flags } = useFeatureFlags();
  const hasPermission = useContext(WorkspaceContext)?.hasPermission;
  const canOpenPath = useCommercialRouteAccess();
  const available = (path: string) => {
    const entry = getManifestEntry(path);
    return entry ? isEntryAvailable(entry, hasPermission, flags, canOpenPath) : canOpenPath(path);
  };
  const euro = suiteFormat(i18n.language, { ...frame, currency: 'EUR' }, t);
  const euroOrNull = (value: number | null) => (value === null ? null : euro.money(value));
  const filtered = (query?.propertyIds.length ?? 0) > 0;
  const files = query ? suiteFiles(query, frame.today, flags).filter((file) => available(file.needs)) : [];

  return (
    <>
      <KpiGrid label={t('reportsSuite.views.files')}>
        {view.touristTaxHidden ? null : (
          <>
            <Kpi
              label={t('reportsSuiteMoney.files.kpi.owed')}
              value={euroOrNull(view.touristTaxOwed)}
              note={t('reportsSuiteMoney.files.kpi.nights', { count: view.taxableNights, nights: format.number(view.taxableNights) })}
              testId="files-tourist-tax"
            />
            <Kpi label={t('reportsSuiteMoney.files.kpi.paid')} value={euroOrNull(view.touristTaxPaid)} />
            <Kpi label={t('reportsSuiteMoney.files.kpi.toPay')} value={euroOrNull(view.touristTaxToPay)} />
          </>
        )}
        <Kpi
          label={t('reportsSuiteMoney.files.kpi.withheld')}
          value={euro.money(view.withheld)}
          note={t('reportsSuiteMoney.files.kpi.withheldNote')}
        />
      </KpiGrid>
      {filtered && !view.touristTaxHidden ? <p className="text-[13px] text-(--stone-700)">{t('reportsSuiteMoney.files.taxOfAll')}</p> : null}

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <ReportCard title={t('reportsSuiteMoney.files.title')} description={t('reportsSuiteMoney.files.description')} testId="files-list">
          <ul className="divide-y divide-(--stone-200)">
            {files.map((file) => <FileRow key={file.id} file={file} />)}
          </ul>
        </ReportCard>
        <ReportEmailCard />
      </div>

      {available(FISCAL_PAGE) ? (
        <ReportDisclosure title={t('reportsSuiteMoney.files.tables')} testId="files-fiscal-tables">
          <div className="space-y-6"><FiscalReportTables /></div>
        </ReportDisclosure>
      ) : null}
    </>
  );
}

function FileRow({ file }: { file: SuiteFile }) {
  const { t } = useTranslation();
  const [pending, setPending] = useState(false);
  const name = t(`reportsSuiteMoney.files.names.${file.id}`);

  const download = async (format: SuiteFileFormat) => {
    if (!file.fetch || pending) return;
    setPending(true);
    try {
      const content = await file.fetch(format);
      saveBlobAs(content.blob, content.name);
      toast.success(t('reports.downloaded', { name }));
    } catch (error) {
      toast.error(error instanceof ReportAccessDeniedError ? t('reports.money.noAccess') : getProblemMessage(error, t) ?? t('reports.downloadFailed'));
    } finally {
      setPending(false);
    }
  };

  const notes = [
    file.formats.map((format) => t(`reportsSuiteMoney.files.format.${format}`)).join(', '),
    file.everyProperty ? t('reportsSuiteMoney.files.everyProperty') : '',
  ].filter(Boolean).join(' · ');
  const problem = file.problem === 'wholeYear' ? t('reportsSuiteMoney.files.wholeYear') : file.problem ? t(`reports.error.${file.problem}`, { year: FIRST_FISCAL_YEAR }) : null;

  return (
    <li className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0" data-testid={`file-${file.id}`}>
      <span className="min-w-0 break-words text-sm">
        {name}
        {notes ? <small className="block text-[12.5px] text-(--stone-700)">{notes}</small> : null}
        {problem ? <small className="block text-[12.5px] text-(--stone-700)">{problem}</small> : null}
      </span>
      <span className="flex shrink-0 flex-wrap justify-end gap-2">
        {file.href ? (
          <Button asChild variant="outline" size="sm" className="pointer-coarse:min-h-11">
            <Link to={file.href} aria-label={t('reportsSuiteMoney.files.openNamed', { name })}>{t('reportsSuiteMoney.files.open')}</Link>
          </Button>
        ) : null}
        {file.fetch ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" loading={pending} disabled={pending || Boolean(file.problem)} aria-label={t('reportsSuiteMoney.files.downloadNamed', { name })}>
                {t('reports.download')}
                <ChevronDown aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {file.formats.map((format) => (
                <DropdownMenuItem key={format} onSelect={() => void download(format)}>{t(`reportsSuiteMoney.files.format.${format}`)}</DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </span>
    </li>
  );
}
