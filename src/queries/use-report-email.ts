import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { reportEmailApi } from '@/api/report-email.api';
import type { ReportEmailSettings } from '@/types/report-suite-money.types';

const REPORT_EMAIL_KEY = ['report-email'];

export function useReportEmail() {
  return useQuery({ queryKey: REPORT_EMAIL_KEY, queryFn: reportEmailApi.get });
}

function useKeepAnswer() {
  const client = useQueryClient();
  return (settings: ReportEmailSettings) => client.setQueryData(REPORT_EMAIL_KEY, settings);
}

export function useEnableReportEmail() {
  return useMutation({ mutationFn: reportEmailApi.enable, onSuccess: useKeepAnswer() });
}

export function useDisableReportEmail() {
  return useMutation({ mutationFn: reportEmailApi.disable, onSuccess: useKeepAnswer() });
}
