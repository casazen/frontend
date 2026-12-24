import type { TFunction } from 'i18next';
import type { ServiceRequestChecklistItem, ServiceRequestWorkPhoto, WorkProofFields, WorkProofKind } from '@/types/service-request';

export interface WorkProofStatus {
  kind: WorkProofKind;
  items: ServiceRequestChecklistItem[];
  done: number;
  openItems: ServiceRequestChecklistItem[];
  before: ServiceRequestWorkPhoto[];
  after: ServiceRequestWorkPhoto[];
  // Arrival photos need no time filter: the server takes photos only once the job is taken.
  countedBefore: number;
  requiredBefore: number;
  missingBefore: number;
  // Only result photos taken from the start count, as on the server.
  countedAfter: number;
  requiredPhotos: number;
  missingPhotos: number;
  ready: boolean;
}

const isAfter = (photo: ServiceRequestWorkPhoto) => (photo.phase ?? 'After') === 'After';

export function workProofStatus(request: WorkProofFields): WorkProofStatus | null {
  const items = request.checklist ?? [];
  if (items.length === 0) return null;
  const photos = request.workPhotos ?? [];
  const since = request.startedAt ?? request.scheduledStart ?? null;
  const before = photos.filter((photo) => photo.phase === 'Before');
  const after = photos.filter(isAfter);
  const countedAfter = after.filter((photo) => !since || Date.parse(photo.uploadedAt) >= Date.parse(since)).length;
  const requiredPhotos = request.requiredAfterPhotos ?? 0;
  const requiredBefore = request.requiredBeforePhotos ?? 0;
  const openItems = items.filter((item) => !item.done);
  const missingPhotos = Math.max(requiredPhotos - countedAfter, 0);
  const missingBefore = Math.max(requiredBefore - before.length, 0);
  return {
    kind: request.proofKind ?? 'OnSite',
    items,
    done: items.length - openItems.length,
    openItems,
    before,
    after,
    countedBefore: before.length,
    requiredBefore,
    missingBefore,
    countedAfter,
    requiredPhotos,
    missingPhotos,
    ready: openItems.length === 0 && missingPhotos === 0 && missingBefore === 0,
  };
}

export function hasWorkProof(request: Pick<WorkProofFields, 'checklist' | 'workPhotos'>): boolean {
  return (request.workPhotos ?? []).length > 0 || (request.checklist ?? []).some((item) => item.done);
}

export function workProofProgress(status: WorkProofStatus, t: TFunction): string {
  const parts: string[] = [];
  if (status.requiredBefore > 0) {
    parts.push(t('workProof.progressBefore', { count: Math.min(status.countedBefore, status.requiredBefore), required: status.requiredBefore }));
  }
  parts.push(t('workProof.progressList', { done: status.done, total: status.items.length }));
  if (status.requiredPhotos > 0) {
    parts.push(t(`workProof.progressAfter.${status.kind}`, { count: Math.min(status.countedAfter, status.requiredPhotos), required: status.requiredPhotos }));
  }
  return parts.join(' · ');
}

export function workProofPercent(status: WorkProofStatus): number {
  const steps = status.items.length + status.requiredBefore + status.requiredPhotos;
  const reached = status.done + Math.min(status.countedBefore, status.requiredBefore) + Math.min(status.countedAfter, status.requiredPhotos);
  return steps === 0 ? 100 : Math.round((reached / steps) * 100);
}

// Item ids are `area.item`: i18next reads the dot as nesting.
export const checklistItemKey = (id: string) => `workProof.items.${id}`;

export const checklistLabel = (item: Pick<ServiceRequestChecklistItem, 'id' | 'label'>, t: TFunction): string =>
  item.label?.trim() ? item.label : t(checklistItemKey(item.id));

export interface AttachedProof {
  done: number;
  total: number;
  before: number;
  after: number;
  showBefore: boolean;
  showAfter: boolean;
}

// What a dispute carries of the supplier's proof: the list as it was ticked and the photos it took, whatever the kind of service asked for.
export function attachedProof(fields: Pick<WorkProofFields, 'checklist' | 'workPhotos' | 'requiredBeforePhotos' | 'requiredAfterPhotos'>): AttachedProof | null {
  const items = fields.checklist ?? [];
  const photos = fields.workPhotos ?? [];
  if (items.length === 0 && photos.length === 0) return null;
  const before = photos.filter((photo) => photo.phase === 'Before').length;
  const after = photos.filter(isAfter).length;
  return {
    done: items.filter((item) => item.done).length,
    total: items.length,
    before,
    after,
    showBefore: before > 0 || (fields.requiredBeforePhotos ?? 0) > 0,
    showAfter: after > 0 || (fields.requiredAfterPhotos ?? 0) > 0,
  };
}

export function attachedProofText(proof: AttachedProof, t: TFunction, withTimes = false): string {
  const parts: string[] = [];
  if (proof.total > 0) parts.push(t(withTimes ? 'workProof.attached.listTimes' : 'workProof.attached.list', { done: proof.done, total: proof.total }));
  if (proof.showBefore) parts.push(t('workProof.attached.before', { count: proof.before }));
  if (proof.showAfter) parts.push(t('workProof.attached.after', { count: proof.after }));
  return parts.join(' · ');
}
