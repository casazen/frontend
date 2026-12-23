import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AdminServicePaymentsApi,
  type AdminServicePaymentQuery,
  type AdminServicePaymentStatus,
  type RefundServicePayment,
} from '@/api/admin-service-payments.api';
import { saveBlobAs, withJsonErrorBody } from '@/lib/file-download';

const PAYMENTS_KEY = ['admin', 'service-payments'] as const;

/** `statuses` null is every payment. */
export function useAdminServicePayments(statuses: readonly AdminServicePaymentStatus[] | null, query: Omit<AdminServicePaymentQuery, 'status'>) {
  return useQuery({
    queryKey: [...PAYMENTS_KEY, 'list', statuses, query],
    queryFn: () => (statuses ? AdminServicePaymentsApi.listGroup(statuses, query) : AdminServicePaymentsApi.list(query)),
    placeholderData: keepPreviousData,
  });
}

/** How many payments are in each status, with one row asked for each: the server has no counts of its own. A group with a number missing has none. */
export function useAdminServicePaymentCounts<Group extends string>(groups: Readonly<Record<Group, readonly AdminServicePaymentStatus[] | null>>): Partial<Record<Group, number>> {
  const entries = Object.entries(groups) as [Group, readonly AdminServicePaymentStatus[] | null][];
  const wanted: (AdminServicePaymentStatus | undefined)[] = [...new Set(entries.flatMap(([, statuses]) => (statuses ? [...statuses] : [undefined])))];
  const totals = useQueries({
    queries: wanted.map((status) => ({
      queryKey: [...PAYMENTS_KEY, 'count', status ?? 'all'],
      queryFn: () => AdminServicePaymentsApi.list({ status, page: 1, pageSize: 1 }),
      staleTime: 60_000,
    })),
  });
  const of = (status: AdminServicePaymentStatus | undefined) => totals[wanted.indexOf(status)]?.data?.totalCount;
  return Object.fromEntries(entries.flatMap(([group, statuses]) => {
    const numbers = (statuses ?? [undefined]).map(of);
    return numbers.some((number) => number === undefined) ? [] : [[group, numbers.reduce<number>((sum, number) => sum + (number ?? 0), 0)]];
  })) as Partial<Record<Group, number>>;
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
    onSettled: () => queryClient.invalidateQueries({ queryKey: PAYMENTS_KEY }),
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
