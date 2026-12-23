import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { useQueryClient } from '@tanstack/react-query';
import { HOST_SUPPLIER_SLOTS_KEY } from '@/queries/use-host-supplier-catalog';
import { toast } from 'sonner';
import { interventionDetailKey, useCreateIntervention } from '@/queries/use-service-requests';
import type { ServiceRequest } from '@/types/service-request';
import { sendRequestPhotos } from '../../lib/pending-photos';
import { INTERVENTIONS_PATH } from '../paths';
import { requestProblemOf, toCreateRequest, type RequestProblem, type RequestValues } from './request-model';

interface SendOptions {
  onProblem?: (problem: RequestProblem) => void;
  // An answer that never came may still have recorded the request: the host checks the list before sending again.
  unknownKey?: string;
}

export function useSendRequest({ onProblem, unknownKey = 'requestWizard.housekeeping.unknown' }: SendOptions = {}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const create = useCreateIntervention();
  const [refusal, setRefusal] = useState<string | null>(null);
  const [checkAfterFailure, setCheckAfterFailure] = useState<string | null>(null);

  const send = async (values: RequestValues): Promise<ServiceRequest> => {
    setRefusal(null);
    setCheckAfterFailure(null);
    try {
      const request = await create.mutateAsync(toCreateRequest(values));
      if (values.photos?.length) {
        const left = await sendRequestPhotos(request.id, 'host', values.photos);
        if (left.length > 0) toast.error(t('requestPhotos.notSent', { count: left.length }));
        void queryClient.invalidateQueries({ queryKey: interventionDetailKey(request.id) });
      }
      return request;
    } catch (error) {
      const problem = requestProblemOf(error);
      if (!problem) {
        if (isAxiosError(error) && (!error.response || error.response.status >= 500)) {
          const message = t(unknownKey);
          setRefusal(message);
          setCheckAfterFailure(values.bookingId ? `${INTERVENTIONS_PATH}?bookingId=${encodeURIComponent(values.bookingId)}` : INTERVENTIONS_PATH);
          throw new Error(message, { cause: error });
        }
        throw error;
      }
      if (problem.kind === 'slotTaken' || problem.kind === 'commitmentConflict') {
        void queryClient.invalidateQueries({ queryKey: HOST_SUPPLIER_SLOTS_KEY });
      }
      const message = t(`requestWizard.errors.${problem.kind}`);
      setRefusal(message);
      onProblem?.(problem);
      throw new Error(message, { cause: error });
    }
  };

  return { send, refusal, checkAfterFailure, sending: create.isPending };
}
