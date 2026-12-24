import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { reportSuiteApi, type ReportSuiteAnswer, type ReportSuiteQuery } from '@/api/report-suite.api';

export const REPORT_SUITE_KEY = 'report-suite';

/** `query` is null while the days chosen are not a period the server accepts: the server is not asked. */
export function useReportSuiteView<T extends ReportSuiteAnswer>(view: string, query: ReportSuiteQuery | null) {
  return useQuery({
    queryKey: [REPORT_SUITE_KEY, view, query],
    queryFn: () => reportSuiteApi.getView<T>(view, query as ReportSuiteQuery),
    enabled: query !== null,
    placeholderData: keepPreviousData,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });
}
