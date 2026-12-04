import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  confirmHostServiceOk,
  fetchHostServicePayment,
  fetchHostServiceProblem,
  reportHostServiceProblem,
  withdrawHostServiceProblem,
  type ServiceRentalContext,
} from '@/api/service-guarantee.api';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';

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
  });
}

function useGuaranteeAction<Variables>(context: ServiceRentalContext, id: string, run: (variables: Variables) => Promise<unknown>, doneKey: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => toast.success(i18n.t(doneKey)),
    onError: (error) => toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('serviceGuarantee.error')),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [GUARANTEE_KEY, context, id] });
      void queryClient.invalidateQueries({ queryKey: ['service-requests'] });
    },
  });
}

export function useConfirmHostServiceOk(context: ServiceRentalContext, id: string) {
  return useGuaranteeAction(context, id, () => confirmHostServiceOk(context, id), 'serviceGuarantee.confirmOk.done');
}

export function useReportHostServiceProblem(context: ServiceRentalContext, id: string) {
  return useGuaranteeAction(
    context,
    id,
    ({ reason, text }: { reason: string; text: string }) => reportHostServiceProblem(context, id, reason, text),
    'serviceGuarantee.report.done',
  );
}

export function useWithdrawHostServiceProblem(context: ServiceRentalContext, id: string) {
  return useGuaranteeAction(context, id, () => withdrawHostServiceProblem(context, id), 'serviceGuarantee.problem.withdrawn');
}
