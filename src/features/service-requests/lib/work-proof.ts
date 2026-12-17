import type { ServiceRequestChecklistItem, ServiceRequestWorkPhoto, WorkProofFields } from '@/types/service-request';

export interface WorkProofStatus {
  items: ServiceRequestChecklistItem[];
  done: number;
  openItems: ServiceRequestChecklistItem[];
  before: ServiceRequestWorkPhoto[];
  after: ServiceRequestWorkPhoto[];
  /** Photos of the finished work that count for the completion: taken from the start of the job. */
  countedAfter: number;
  requiredPhotos: number;
  missingPhotos: number;
  ready: boolean;
}

const isAfter = (photo: ServiceRequestWorkPhoto) => (photo.phase ?? 'After') === 'After';

/** Where the proof of a job stands, counted as the server counts it. Null for a job without a to-do list. */
export function workProofStatus(request: WorkProofFields): WorkProofStatus | null {
  const items = request.checklist ?? [];
  if (items.length === 0) return null;
  const photos = request.workPhotos ?? [];
  const since = request.startedAt ?? request.scheduledStart ?? null;
  const after = photos.filter(isAfter);
  const countedAfter = after.filter((photo) => !since || Date.parse(photo.uploadedAt) >= Date.parse(since)).length;
  const requiredPhotos = request.requiredAfterPhotos ?? 0;
  const openItems = items.filter((item) => !item.done);
  const missingPhotos = Math.max(requiredPhotos - countedAfter, 0);
  return {
    items,
    done: items.length - openItems.length,
    openItems,
    before: photos.filter((photo) => photo.phase === 'Before'),
    after,
    countedAfter,
    requiredPhotos,
    missingPhotos,
    ready: openItems.length === 0 && missingPhotos === 0,
  };
}

/** The i18n key of an item: ids are `area.item`, and i18next reads the dot as nesting. */
export const checklistItemKey = (id: string) => `workProof.items.${id}`;
