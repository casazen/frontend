import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { markServiceRequestChecklistItem, uploadServiceRequestPhoto } from '@/api/service-requests.api';
import { workProofStatus, type WorkProofStatus } from '@/features/service-requests/lib/work-proof';
import type { ServiceRequestChecklistItem, SupplierServiceRequest } from '@/types/service-request';

export const MAX_WORK_PHOTOS = 12;

export interface WorkProofDraft {
  status: WorkProofStatus;
  busy: boolean;
  error: 'toggle' | 'photo' | null;
  canAddPhotos: boolean;
  toggle: (item: ServiceRequestChecklistItem) => void;
  addAfterPhotos: (files: File[]) => void;
}

/**
 * The supplier's proof while the completion dialog is open: ticks and photos are saved one by one,
 * so nothing done on site is lost if the completion itself fails.
 */
export function useWorkProofDraft(request: SupplierServiceRequest): WorkProofDraft | null {
  const client = useQueryClient();
  const [items, setItems] = useState(request.checklist ?? []);
  const [addedAfter, setAddedAfter] = useState(0);
  const refresh = () => client.invalidateQueries({ queryKey: ['supplier', 'inbox'] });
  const mark = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) => markServiceRequestChecklistItem(request.id, id, done),
    onMutate: ({ id, done }) => setItems((current) => current.map((item) => (
      item.id === id ? { ...item, done, doneAt: done ? new Date().toISOString() : null } : item
    ))),
    onError: (_error, { id, done }) => setItems((current) => current.map((item) => (
      item.id === id ? { ...item, done: !done, doneAt: null } : item
    ))),
    onSettled: refresh,
  });
  const upload = useMutation({
    mutationFn: (files: File[]) => uploadServiceRequestPhoto(request.id, files, 'After'),
    onSuccess: (_result, files) => setAddedAfter((count) => count + files.length),
    onSettled: refresh,
  });

  const base = workProofStatus({ ...request, checklist: items });
  if (!base) return null;
  const countedAfter = base.countedAfter + addedAfter;
  const missingPhotos = Math.max(base.requiredPhotos - countedAfter, 0);
  const status = { ...base, countedAfter, missingPhotos, ready: base.openItems.length === 0 && missingPhotos === 0 };
  const photoCount = (request.workPhotos?.length ?? 0) + addedAfter;
  return {
    status,
    busy: mark.isPending || upload.isPending,
    error: mark.isError ? 'toggle' : upload.isError ? 'photo' : null,
    canAddPhotos: base.requiredPhotos > 0 && photoCount < MAX_WORK_PHOTOS,
    toggle: (item) => mark.mutate({ id: item.id, done: !item.done }),
    addAfterPhotos: (files) => {
      const room = MAX_WORK_PHOTOS - photoCount;
      if (room > 0 && files.length > 0) upload.mutate(files.slice(0, room));
    },
  };
}
