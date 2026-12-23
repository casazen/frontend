import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminServicePaymentsApi, type AdminServicePaymentQuery, type RefundServicePayment } from '@/api/admin-service-payments.api';
import { saveBlobAs, withJsonErrorBody } from '@/lib/file-download';

const PAYMENTS_KEY = ['admin', 'service-payments'] as const;

export function useAdminServicePayments(query: AdminServicePaymentQuery) {
  return useQuery({
    queryKey: [...PAYMENTS_KEY, 'list', query],
    queryFn: () => AdminServicePaymentsApi.list(query),
    placeholderData: keepPreviousData,
  });
}

export function useAdminServicePaymentCounts(enabled = true) {
  return useQuery({ queryKey: [...PAYMENTS_KEY, 'counts'], queryFn: () => AdminServicePaymentsApi.counts(), enabled, staleTime: 60_000 });
}

export function useAdminServicePayment(id: string | null) {
  return useQuery({
    queryKey: [...PAYMENTS_KEY, 'detail', id],
    queryFn: () => AdminServicePaymentsApi.get(id ?? ''),
    enabled: id !== null,
    refetchOnMount: 'always',
  });
}

/** Whatever the answer, the payment is read again: after a lost answer only the server knows whether the refund went out. */
export function useRefundServicePayment(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: RefundServicePayment) => AdminServicePaymentsApi.refund(id, body),
    retry: false,
    onSettled: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: PAYMENTS_KEY }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'service-disputes'] }),
    ]),
  });
}

export function useExportServicePayments() {
  return useMutation({
    mutationFn: async (month: string) => {
      try {
        saveBlobAs(await AdminServicePaymentsApi.exportMonth(month), `casazen-pagamenti-fornitori-${month}.csv`);
      } catch (error) {
        throw await withJsonErrorBody(error);
      }
    },
  });
}
