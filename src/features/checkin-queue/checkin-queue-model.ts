import { addDays } from '@/lib/stay-dates';
import { CHECKIN_QUEUE_FILTERS, type CheckinQueueFilter, type CheckinQueueItem } from '@/types/checkin-queue.types';
import type { StayTask, StayTaskType } from '@/types/stay-journey.types';

export const ARRIVAL_WINDOWS = ['week', 'today', 'tomorrow'] as const;
export type ArrivalWindow = (typeof ARRIVAL_WINDOWS)[number];

export function queueFilterOf(value: string | null): CheckinQueueFilter {
  return (CHECKIN_QUEUE_FILTERS as readonly string[]).includes(value ?? '') ? (value as CheckinQueueFilter) : 'toVerify';
}

export function arrivalWindowOf(value: string | null): ArrivalWindow {
  return (ARRIVAL_WINDOWS as readonly string[]).includes(value ?? '') ? (value as ArrivalWindow) : 'week';
}

export function arrivalRange(window: ArrivalWindow, today: string): { from: string; to: string } {
  if (window === 'today') return { from: today, to: today };
  if (window === 'tomorrow') return { from: addDays(today, 1), to: addDays(today, 1) };
  return { from: today, to: addDays(today, 6) };
}

/** The headline of a card: what is waiting and from whom, read from the identity and check-in steps the API sends. */
export function cardKindOf(item: CheckinQueueItem, filter: CheckinQueueFilter): string {
  const checkin = item.steps.find((step) => step.key === 'checkin');
  const identity = item.steps.find((step) => step.key === 'identity');
  if (filter === 'toVerify') return item.caseKind === 'ManualApproval' ? 'manualApproval' : 'identity';
  if (filter === 'awaitingGuest') {
    if (checkin && checkin.state !== 'Done') return item.guestsCompleted === 0 ? 'checkinNotStarted' : 'checkinIncomplete';
    if (identity?.state === 'GuestTurn' || item.caseKind === 'PhotoRequested') return 'newPhoto';
    return 'awaitingGuest';
  }
  return filter;
}

/** The task the card opens in the panel: the case of the identity when it is ours or a photo is awaited, else the check-in. */
export function taskTypeOf(item: CheckinQueueItem, filter: CheckinQueueFilter): StayTaskType {
  const kind = cardKindOf(item, filter);
  return kind === 'identity' || kind === 'manualApproval' || kind === 'newPhoto' ? 'identity' : 'checkin';
}

export function queueTasks(items: readonly CheckinQueueItem[], filter: CheckinQueueFilter, canDecide: boolean): StayTask[] {
  return items.map((item) => {
    const type = taskTypeOf(item, filter);
    const step = item.steps.find((candidate) => candidate.key === type);
    return {
      id: `${type}:${item.bookingId}`,
      type,
      bookingId: item.bookingId,
      bookingCode: item.bookingCode,
      guestName: item.guestName,
      propertyId: item.propertyId,
      propertyName: item.propertyName,
      propertyShortCode: item.propertyShortCode,
      arrival: item.arrival,
      dueAt: item.decideBy,
      actor: step?.state === 'GuestTurn' ? 'Guest' : 'Host',
      arrivalBlocked: item.arrivalBlocked,
      text: step?.text ?? '',
      refId: null,
      canDecide,
    };
  });
}
