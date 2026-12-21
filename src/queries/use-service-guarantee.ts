import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  addHostServiceProblemPhoto,
  answerHostServiceRedo,
  confirmHostServiceOk,
  fetchHostServicePayment,
  fetchHostServiceProblem,
  reportHostServiceProblem,
  requestHostServiceProblemReview,
  withdrawHostServiceProblem,
  type HostServiceProblem,
  type ReportHostServiceProblem,
  type ServiceRentalContext,
} from '@/api/service-guarantee.api';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';
import { isOpenServiceDispute, OPEN_DISPUTE_REFRESH_MS } from '@/types/service-dispute';

const GUARANTEE_KEY = 'service-guarantee';

const paymentKey = (context: ServiceRentalContext, id: string) => [GUARANTEE_KEY, context, id, 'payment'];
const problemKey = (context: ServiceRentalContext, id: string) => [GUARANTEE_KEY, context, id, 'problem'];

export function useHostServicePayment(context: ServiceRentalContext, id: string, enabled: boolean) {
  return useQuery({
    queryKey: paymentKey(context, id),
    queryFn: () => fetchHostServicePayment(context, id),
    enabled: enabled && id !== '',
    refetchOnMount: 'always',
  });
}

export function useHostServiceProblem(context: ServiceRentalContext, id: string, enabled: boolean) {
  return useQuery({
    queryKey: problemKey(context, id),
    queryFn: () => fetchHostServiceProblem(context, id),
    enabled: enabled && id !== '',
    refetchInterval: (query) => (isOpenServiceDispute(query.state.data?.status) ? OPEN_DISPUTE_REFRESH_MS : false),
  });
}

function refreshGuarantee(queryClient: QueryClient, context: ServiceRentalContext, id: string) {
  void queryClient.invalidateQueries({ queryKey: [GUARANTEE_KEY, context, id] });
  void queryClient.invalidateQueries({ queryKey: ['service-requests'] });
}

function useGuaranteeAction<Variables, Result>(context: ServiceRentalContext, id: string, run: (variables: Variables) => Promise<Result>, doneKey: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => toast.success(i18n.t(doneKey)),
    onError: (error) => toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('serviceGuarantee.error')),
    onSettled: () => refreshGuarantee(queryClient, context, id),
  });
}

export function useConfirmHostServiceOk(context: ServiceRentalContext, id: string) {
  return useGuaranteeAction(context, id, () => confirmHostServiceOk(context, id), 'serviceGuarantee.confirmOk.done');
}

export function useReportHostServiceProblem(context: ServiceRentalContext, id: string) {
  return useGuaranteeAction(
    context,
    id,
    (report: ReportHostServiceProblem) => reportHostServiceProblem(context, id, report),
    'serviceGuarantee.report.done',
  );
}

// No toast: the report dialog and the problem card show the error of each photo next to its name.
export function useAddHostServiceProblemPhoto(context: ServiceRentalContext, id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => addHostServiceProblemPhoto(context, id, file),
    onSuccess: (problem) => queryClient.setQueryData<HostServiceProblem | null>(problemKey(context, id), problem),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: problemKey(context, id) }),
  });
}

export function useRequestHostServiceProblemReview(context: ServiceRentalContext, id: string) {
  return useGuaranteeAction(context, id, () => requestHostServiceProblemReview(context, id), 'serviceGuarantee.ai.reviewRequestedToast');
}

export function useAnswerHostServiceRedo(context: ServiceRentalContext, id: string) {
  return useGuaranteeAction(context, id, (accept: boolean) => answerHostServiceRedo(context, id, accept), 'serviceDispute.redo.answered');
}

export function useWithdrawHostServiceProblem(context: ServiceRentalContext, id: string) {
  return useGuaranteeAction(context, id, () => withdrawHostServiceProblem(context, id), 'serviceGuarantee.problem.withdrawn');
}
