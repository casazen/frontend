import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { markServiceRequestChecklistItem, uploadServiceRequestPhoto } from '@/api/service-requests.api';
import { workProofStatus, type WorkProofStatus } from '@/features/service-requests/lib/work-proof';
import type { ServiceRequestChecklistItem, SupplierServiceRequest, WorkPhotoPhase } from '@/types/service-request';

export const MAX_WORK_PHOTOS = 12;

export interface WorkProofDraft {
  status: WorkProofStatus;
  busy: boolean;
  added: Record<WorkPhotoPhase, number>;
  error: 'toggle' | 'photo' | null;
  canAddPhotos: boolean;
  toggle: (item: ServiceRequestChecklistItem) => void;
  addPhotos: (files: File[], phase: WorkPhotoPhase) => void;
}

/**
 * The supplier's proof while the completion dialog is open: ticks and photos are saved one by one,
 * so nothing done on site is lost if the completion itself fails.
 */
export function useWorkProofDraft(request: SupplierServiceRequest): WorkProofDraft | null {
  const client = useQueryClient();
  const [items, setItems] = useState(request.checklist ?? []);
  const [added, setAdded] = useState({ Before: 0, After: 0 });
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
    mutationFn: ({ files, phase }: { files: File[]; phase: WorkPhotoPhase }) => uploadServiceRequestPhoto(request.id, files, phase),
    onSuccess: (_result, { files, phase }) => setAdded((count) => ({ ...count, [phase]: count[phase] + files.length })),
    onSettled: refresh,
  });

  const base = workProofStatus({ ...request, checklist: items });
  if (!base) return null;
  const countedAfter = base.countedAfter + added.After;
  const countedBefore = base.countedBefore + added.Before;
  const missingPhotos = Math.max(base.requiredPhotos - countedAfter, 0);
  const missingBefore = Math.max(base.requiredBefore - countedBefore, 0);
  const status = {
    ...base,
    countedAfter,
    countedBefore,
    missingPhotos,
    missingBefore,
    ready: base.openItems.length === 0 && missingPhotos === 0 && missingBefore === 0,
  };
  const photoCount = (request.workPhotos?.length ?? 0) + added.After + added.Before;
  return {
    status,
    added,
    busy: mark.isPending || upload.isPending,
    error: mark.isError ? 'toggle' : upload.isError ? 'photo' : null,
    canAddPhotos: photoCount < MAX_WORK_PHOTOS,
    toggle: (item) => mark.mutate({ id: item.id, done: !item.done }),
    addPhotos: (files, phase) => {
      const room = MAX_WORK_PHOTOS - photoCount;
      if (room > 0 && files.length > 0) upload.mutate({ files: files.slice(0, room), phase });
    },
  };
}
