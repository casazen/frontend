import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { reportsApi, type HostReportKind, type PerformanceQuery, type ReportMoneyScope, type ReportPeriod } from '@/api/reports.api';

const HOST_REPORTS_KEY = 'host-reports';

export function useDownloadHostReport() {
  return useMutation({
    mutationFn: (args: { kind: HostReportKind; period: ReportPeriod; currency?: string }) =>
      reportsApi.downloadCsv(args.kind, args.period, { currency: args.currency }),
  });
}

/**
 * Occupancy, revenue, ADR and RevPAR of the Home for the days of `query`, next to the same days one year earlier when it asks (NF-96).
 * `enabled` is false while the days are not a period the server accepts (the page says why, the server is not asked). The numbers are
 * read again at every visit, since the bookings change them from other screens, and the previous ones stay on screen while the next
 * load.
 */
export function usePerformanceReport(query: PerformanceQuery, enabled = true) {
  return useQuery({
    queryKey: [HOST_REPORTS_KEY, 'performance', query],
    queryFn: () => reportsApi.getPerformance(query),
    enabled,
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  });
}

export function useTrendReport(query: PerformanceQuery, enabled = true) {
  return useQuery({
    queryKey: [HOST_REPORTS_KEY, 'trend', query],
    queryFn: () => reportsApi.getTrend(query),
    enabled,
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  });
}

/**
 * The agency's figures cut by property owner for the days of `period` (NF-96). The data is `null` when the server answers 403: the
 * view is not for this caller (a property manager, an org that is not on the agency plan), and the page leaves the grouping out
 * instead of showing an error. `keepPreviousData` keeps that answer while the days change, so the refusal is not asked again for them.
 */
export function useOwnerReport(period: ReportPeriod, enabled: boolean, money: ReportMoneyScope = {}) {
  return useQuery({
    queryKey: [HOST_REPORTS_KEY, 'by-owner', period, money.currency ?? null],
    queryFn: () => reportsApi.getByOwner(period, money),
    enabled,
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  });
}
