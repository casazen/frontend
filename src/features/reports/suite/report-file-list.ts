import { fiscalApi, type FiscalReportKind } from '@/api/fiscal.api';
import { channelCostsFileName, reportChannelCostsApi } from '@/api/report-channel-costs.api';
import { collectionsFileName, reportCollectionsApi } from '@/api/report-collections.api';
import { downloadReportFile, type ReportFileFormat } from '@/api/report-files';
import { reportSuiteParams, type ReportSuiteQuery } from '@/api/report-suite.api';
import { hostReportFileName, type HostReportKind, type ReportPeriod } from '@/api/reports.api';
import { touristTaxSummaryApi } from '@/api/tourist-tax-summary.api';
import { fiscalReportFileName } from '@/features/fiscal/fiscal-format';
import { reportsFor, type ReportId } from '@/features/reports/report-catalog';
import { periodProblem, type PeriodProblem } from '@/features/reports/report-period';
import type { FeatureFlags } from '@/config/feature-flags';
import { reportViewPath } from './report-suite-views';

export type SuiteFileFormat = 'pdf' | ReportFileFormat;
export type SuiteFileId = ReportId | 'margins';

interface FileContent {
  blob: Blob;
  name: string;
}

export interface SuiteFile {
  id: SuiteFileId;
  formats: readonly SuiteFileFormat[];
  /** The page whose module and permission the file needs. */
  needs: string;
  /** The page that has the content, for what is not a file of its own. */
  href?: string;
  problem?: PeriodProblem | 'wholeYear' | null;
  /** The file covers every property, whatever the filter says. */
  everyProperty?: boolean;
  fetch?: (format: SuiteFileFormat) => Promise<FileContent>;
}

const FISCAL_PAGE = '/app/short-rent/fiscal/reports';
const REVENUE_PAGE = '/app/short-rent/reports/downloads';
const TABLE_FORMATS: readonly SuiteFileFormat[] = ['csv', 'xlsx'];
const ORDER: readonly SuiteFileId[] = [
  'annual', 'withholding', 'touristTax', 'touristTaxYearEnd', 'touristTaxSummary', 'revenue', 'occupancy', 'channels', 'collections', 'payments', 'channelCosts', 'margins', 'alloggiati',
];

const asTable = (format: SuiteFileFormat): ReportFileFormat => (format === 'xlsx' ? 'xlsx' : 'csv');

function hostFile(kind: HostReportKind, days: ReportPeriod, params: Record<string, string>, everyProperty: boolean): Omit<SuiteFile, 'id'> {
  return {
    formats: TABLE_FORMATS,
    needs: REVENUE_PAGE,
    everyProperty,
    fetch: async (format) => ({
      blob: await downloadReportFile(`/reports/${kind}`, params, asTable(format)),
      name: hostReportFileName(kind, days).replace(/csv$/, asTable(format)),
    }),
  };
}

function fiscalFile(kind: FiscalReportKind, days: ReportPeriod, filtered: boolean): Omit<SuiteFile, 'id'> {
  return {
    formats: ['pdf', 'csv'],
    needs: FISCAL_PAGE,
    everyProperty: filtered,
    problem: periodProblem(days, { kind: 'fiscal', report: kind }),
    fetch: async (format) => {
      const fiscalFormat = format === 'pdf' ? 'pdf' : 'csv';
      return {
        blob: await fiscalApi.downloadReport(kind, Number(days.from.slice(0, 4)), days, fiscalFormat),
        name: fiscalReportFileName(kind, days, fiscalFormat),
      };
    },
  };
}

function wholeYear({ from, to }: ReportPeriod): number | null {
  const year = from.slice(0, 4);
  return from === `${year}-01-01` && to === `${year}-12-31` ? Number(year) : null;
}

/** The files of the view with the filters in them. The reports of before take one property at most: with more, they cover all of them and say so. */
export function suiteFiles(query: ReportSuiteQuery, today: string, flags: Partial<FeatureFlags>): SuiteFile[] {
  const days: ReportPeriod = { from: query.from, to: query.to };
  const filtered = query.propertyIds.length > 0;
  const several = query.propertyIds.length > 1;
  const property = query.propertyIds.length === 1 ? query.propertyIds[0] : '';
  const params: Record<string, string> = { ...days };
  if (property) params.propertyId = property;
  const moneyParams = query.currency ? { ...params, currency: query.currency } : params;
  const year = wholeYear(days);

  const known: Record<SuiteFileId, Omit<SuiteFile, 'id'>> = {
    annual: fiscalFile('annual', days, filtered),
    withholding: fiscalFile('withholding', days, filtered),
    touristTax: fiscalFile('touristTax', days, filtered),
    touristTaxYearEnd: {
      formats: TABLE_FORMATS,
      needs: '/app/short-rent/reports/tourist-tax/year-end',
      href: '/app/short-rent/reports/tourist-tax/year-end',
      everyProperty: filtered,
      problem: year === null ? 'wholeYear' : null,
      fetch: async (format) => ({
        blob: (await touristTaxSummaryApi.downloadYearEndDeclaration(year ?? 0, asTable(format))).blob,
        name: `casazen-imposta-di-soggiorno-dichiarazione-${year}.${asTable(format)}`,
      }),
    },
    touristTaxSummary: { formats: [], needs: '/app/short-rent/reports/tourist-tax', href: '/app/short-rent/reports/tourist-tax' },
    revenue: hostFile('revenue-by-property', days, moneyParams, several),
    occupancy: hostFile('occupancy-by-property', days, params, several),
    channels: hostFile('bookings-by-channel', days, moneyParams, several),
    collections: {
      formats: TABLE_FORMATS,
      needs: REVENUE_PAGE,
      everyProperty: several,
      fetch: async (format) => ({
        blob: await (format === 'xlsx' ? reportCollectionsApi.downloadXlsx : reportCollectionsApi.downloadCsv)(days, property, query.currency),
        name: collectionsFileName(days, asTable(format)),
      }),
    },
    payments: { formats: [], needs: '/app/short-rent/payments', href: pageOf('payments', today, flags) },
    channelCosts: {
      formats: TABLE_FORMATS,
      needs: REVENUE_PAGE,
      everyProperty: several,
      fetch: async (format) => ({
        blob: await (format === 'xlsx' ? reportChannelCostsApi.downloadXlsx : reportChannelCostsApi.downloadCsv)(days, property, query.currency),
        name: channelCostsFileName(days, asTable(format)),
      }),
    },
    margins: {
      formats: TABLE_FORMATS,
      needs: reportViewPath('margins'),
      fetch: async (format) => ({
        blob: await downloadReportFile('/reports/suite/files/margins', reportSuiteParams(query), asTable(format)),
        name: `casazen-margine-per-casa-${query.from}-${query.to}.${asTable(format)}`,
      }),
    },
    alloggiati: { formats: [], needs: '/app/short-rent/alloggiati', href: '/app/short-rent/alloggiati' },
  };

  const offered = new Set<SuiteFileId>([...reportsFor(flags).map((report) => report.id), 'margins']);
  return ORDER.filter((id) => offered.has(id)).map((id) => ({ id, ...known[id] }));
}

function pageOf(id: ReportId, today: string, flags: Partial<FeatureFlags>): string | undefined {
  const source = reportsFor(flags).find((report) => report.id === id)?.source;
  return source?.kind === 'page' ? source.href(today) : undefined;
}
