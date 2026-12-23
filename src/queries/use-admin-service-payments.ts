import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AdminServicePaymentsApi, type AdminServicePaymentQuery, type RefundAdminServicePayment } from '@/api/admin-service-payments.api';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';

const KEY = ['admin', 'service-payments'] as const;

export function useAdminServicePayments(query: AdminServicePaymentQuery) {
  return useQuery({
    queryKey: [...KEY, 'list', query],
    queryFn: () => AdminServicePaymentsApi.list(query),
    placeholderData: keepPreviousData,
  });
}

export function useAdminServicePaymentCounts(enabled = true) {
  return useQuery({ queryKey: [...KEY, 'counts'], queryFn: () => AdminServicePaymentsApi.counts(), enabled });
}

export function useAdminServicePayment(id: string | null) {
  return useQuery({
    queryKey: [...KEY, 'detail', id],
    queryFn: () => AdminServicePaymentsApi.get(id ?? ''),
    enabled: !!id,
    refetchOnMount: 'always',
  });
}

/** `quiet` where the window that sends the refund says itself how it went. */
export function useRefundAdminServicePayment(id: string, quiet = false) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: RefundAdminServicePayment) => AdminServicePaymentsApi.refund(id, body),
    onSuccess: (refund) => {
      if (quiet) return;
      if (refund.status === 'Failed') toast.error(i18n.t('admin.servicePayments.retry.failed'));
      else toast.success(i18n.t('admin.servicePayments.retry.done'));
    },
    onError: (error) => {
      if (!quiet) toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('admin.servicePayments.retry.error'));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: KEY });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'service-disputes'] });
    },
  });
}
