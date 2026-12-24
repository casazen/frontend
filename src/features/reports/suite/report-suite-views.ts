import { REPORTS_PATH } from '@/features/reports/reports-pills';

export const REPORT_VIEWS = [
  'overview', 'revenue', 'occupancy', 'channels', 'margins', 'collections', 'guests', 'operations', 'owners', 'files',
] as const;
export type ReportView = (typeof REPORT_VIEWS)[number];

export function reportViewPath(view: ReportView): string {
  return view === 'overview' ? REPORTS_PATH : `${REPORTS_PATH}/${view}`;
}
