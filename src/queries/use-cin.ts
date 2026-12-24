import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CinApi } from '@/api/cin.api';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';

const CIN_KEY = 'cin';

export function useCinCompliance(params?: { cinStatus?: string }, enabled = true) {
  return useQuery({
    queryKey: [CIN_KEY, 'compliance', params],
    queryFn: () => CinApi.getCompliance(params),
    enabled,
  });
}

export function useUpdatePropertyCin({ quiet = false }: { quiet?: boolean } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ propertyId, cinCode }: { propertyId: string; cinCode: string | null }) =>
      CinApi.updatePropertyCin(propertyId, { cinCode }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CIN_KEY] });
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      if (!quiet) toast.success(i18n.t('toast.cinCodeUpdated'));
    },
    onError: (error) => {
      if (!quiet) toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('toast.cinCodeUpdateFailed'));
    },
  });
}
