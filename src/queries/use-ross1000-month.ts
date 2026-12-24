import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ross1000Api } from '@/api/ross1000.api';
import { Ross1000NotAccepted } from '@/features/compliance/ross1000/ross1000-month-model';
import { saveBlobAs } from '@/lib/file-download';
import { COMPLIANCE_ARCHIVE_KEY } from '@/queries/compliance-archive';
import type { Ross1000Capacity } from '@/types/ross1000.types';

const ROSS1000_KEY = 'ross1000-month';

export function useRoss1000Month(propertyId: string, month: string) {
  return useQuery({
    queryKey: [ROSS1000_KEY, propertyId, month],
    queryFn: () => ross1000Api.getMonth(propertyId, month),
    refetchOnMount: 'always',
  });
}

export function useRefreshRoss1000() {
  const client = useQueryClient();
  return () => Promise.all([[ROSS1000_KEY], ['compliance'], [COMPLIANCE_ARCHIVE_KEY]].map((queryKey) => client.invalidateQueries({ queryKey })));
}

/** The portal answers 200 also when it refuses the day: only `accepted` is a success. */
export async function sendRoss1000Day(propertyId: string, day: string, capacity: Ross1000Capacity, hash: string) {
  const outcome = await ross1000Api.send(propertyId, day, capacity, hash);
  if (outcome.state !== 'accepted') throw new Ross1000NotAccepted(outcome.state);
  return outcome;
}

export function useRoss1000File(propertyId: string, month: string) {
  return useMutation({
    mutationFn: () => ross1000Api.downloadMonthFile(propertyId, month),
    onSuccess: (file) => saveBlobAs(file, `ross1000-${month}.xml`),
  });
}

/** The records of a day already sent, with what the portal said of each. */
export function useRoss1000Records(propertyId: string, day: string, capacity: Ross1000Capacity | null, enabled: boolean) {
  return useQuery({
    queryKey: [ROSS1000_KEY, propertyId, 'records', day, capacity],
    queryFn: async () => (await ross1000Api.preview(propertyId, day, capacity!)).records ?? [],
    enabled: enabled && capacity !== null,
    retry: false,
  });
}
