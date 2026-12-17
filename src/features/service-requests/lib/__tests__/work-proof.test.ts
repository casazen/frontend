import { describe, expect, it } from 'vitest';
import type { ServiceRequestWorkPhoto, WorkProofFields } from '@/types/service-request';
import type { TFunction } from 'i18next';
import { checklistItemKey, checklistLabel, workProofPercent, workProofProgress, workProofStatus } from '../work-proof';

const photo = (id: string, uploadedAt: string, phase?: 'Before' | 'After'): ServiceRequestWorkPhoto => ({ id, url: `/p/${id}`, uploadedAt, phase });

const proofOf = (overrides: Partial<WorkProofFields> = {}) => workProofStatus({
  checklist: [
    { id: 'cleaning.rooms', done: true, doneAt: '2026-12-01T10:00:00Z' },
    { id: 'cleaning.trash', done: false, doneAt: null },
  ],
  requiredAfterPhotos: 2,
  startedAt: '2026-12-01T09:30:00Z',
  scheduledStart: '2026-12-01T09:00:00Z',
  workPhotos: [],
  ...overrides,
});

describe('workProofStatus', () => {
  it('workProofStatus_NoList_IsNull', () => {
    expect(proofOf({ checklist: [] })).toBeNull();
    expect(proofOf({ checklist: undefined })).toBeNull();
  });

  it('workProofStatus_CountsOnlyFinishedWorkPhotosFromTheStartAsTheServerDoes', () => {
    const status = proofOf({
      workPhotos: [
        photo('before', '2026-12-01T09:40:00Z', 'Before'),
        photo('early', '2026-12-01T09:20:00Z', 'After'),
        photo('legacy', '2026-12-01T11:00:00Z'),
        photo('after', '2026-12-01T11:05:00Z', 'After'),
      ],
    })!;

    expect(status.before.map((p) => p.id)).toEqual(['before']);
    expect(status.after.map((p) => p.id)).toEqual(['early', 'legacy', 'after']);
    expect(status.countedAfter).toBe(2);
    expect(status.missingPhotos).toBe(0);
    expect(status.ready).toBe(false);
  });

  it('workProofStatus_ListDoneAndPhotosThere_IsReady', () => {
    const status = proofOf({
      checklist: [{ id: 'cleaning.rooms', done: true, doneAt: null }],
      workPhotos: [photo('a', '2026-12-01T11:00:00Z', 'After'), photo('b', '2026-12-01T11:01:00Z', 'After')],
    })!;

    expect(status.ready).toBe(true);
  });

  it('workProofStatus_NotStarted_CountsFromTheScheduledStart', () => {
    const status = proofOf({ startedAt: null, workPhotos: [photo('a', '2026-12-01T09:10:00Z', 'After')] })!;

    expect(status.countedAfter).toBe(1);
    expect(status.missingPhotos).toBe(1);
  });

  it('workProofStatus_ArrivalPhotoRequiredAndMissing_IsNotReady', () => {
    const status = proofOf({
      requiredBeforePhotos: 1,
      checklist: [{ id: 'cleaning.rooms', done: true, doneAt: null }],
      workPhotos: [photo('a', '2026-12-01T11:00:00Z', 'After'), photo('b', '2026-12-01T11:01:00Z', 'After')],
    })!;

    expect(status.missingBefore).toBe(1);
    expect(status.ready).toBe(false);
  });

  it('workProofStatus_ArrivalPhotoBeforeTheStart_Counts', () => {
    const status = proofOf({
      requiredBeforePhotos: 1,
      checklist: [{ id: 'cleaning.rooms', done: true, doneAt: null }],
      workPhotos: [
        photo('arrival', '2026-12-01T09:10:00Z', 'Before'),
        photo('a', '2026-12-01T11:00:00Z', 'After'),
        photo('b', '2026-12-01T11:01:00Z', 'After'),
      ],
    })!;

    expect(status.countedBefore).toBe(1);
    expect(status.ready).toBe(true);
  });

  it('workProofStatus_GuestServiceWithoutPhotos_IsReadyWithTheListAlone', () => {
    const status = proofOf({
      proofKind: 'GuestService',
      requiredAfterPhotos: 0,
      requiredBeforePhotos: 0,
      checklist: [{ id: 'excursion.done', done: true, doneAt: null }],
    })!;

    expect(status.kind).toBe('GuestService');
    expect(status.ready).toBe(true);
  });

  it('workProofProgress_PutsTheArrivalFirstAndNamesThePhotosOfTheKind', () => {
    const t = ((key: string, values: Record<string, unknown>) => `${key}:${JSON.stringify(values)}`) as unknown as TFunction;
    const status = proofOf({
      proofKind: 'Handover',
      requiredBeforePhotos: 1,
      workPhotos: [photo('arrival', '2026-12-01T09:40:00Z', 'Before'), photo('car', '2026-12-01T10:00:00Z', 'After')],
    })!;

    expect(workProofProgress(status, t).split(' · ')).toEqual([
      'workProof.progressBefore:{"count":1,"required":1}',
      'workProof.progressList:{"done":1,"total":2}',
      'workProof.progressAfter.Handover:{"count":1,"required":2}',
    ]);
    expect(workProofPercent(status)).toBe(60);
  });

  it('workProofProgress_NoPhotosRequired_ShowsOnlyTheList', () => {
    const t = ((key: string) => key) as unknown as TFunction;
    const status = proofOf({ proofKind: 'GuestService', requiredAfterPhotos: 0 })!;

    expect(workProofProgress(status, t)).toBe('workProof.progressList');
  });

  it('checklistLabel_HostPoint_KeepsTheWordsOfTheHost_TemplateItemIsTranslated', () => {
    const t = ((key: string) => `t:${key}`) as unknown as Parameters<typeof checklistLabel>[1];

    expect(checklistLabel({ id: 'host.1', label: 'Bagna le piante' }, t)).toBe('Bagna le piante');
    expect(checklistLabel({ id: 'cleaning.rooms', label: null }, t)).toBe('t:workProof.items.cleaning.rooms');
  });

  it('checklistItemKey_IsTheNestedKeyOfTheItem', () => {
    expect(checklistItemKey('cleaning.rooms')).toBe('workProof.items.cleaning.rooms');
  });
});
