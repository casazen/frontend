import {
  AlertTriangle, BedDouble, CalendarClock, CheckCircle2, Circle, CircleDot, ClipboardCheck, Clock, CreditCard, DoorOpen, FileText, Gift, KeyRound,
  LogOut, ScanFace, Sparkles, UserRound, type LucideIcon,
} from 'lucide-react';
import { addDays } from '@/lib/stay-dates';
import type { StayActor, StayJourney, StayStepKey, StayStepState, StayTask, StayTaskList, StayTaskType } from '@/types/stay-journey.types';

export const STEP_ICONS: Record<StayStepKey, LucideIcon> = {
  payment: CreditCard,
  checkin: ClipboardCheck,
  identity: ScanFace,
  alloggiati: FileText,
  accessCode: KeyRound,
  arrival: DoorOpen,
  cleaning: Sparkles,
  departure: LogOut,
};

export const TASK_ICONS: Record<StayTaskType, LucideIcon> = {
  identity: ScanFace,
  extraRequest: Gift,
  checkin: ClipboardCheck,
  alloggiati: FileText,
  payment: CreditCard,
  accessCode: KeyRound,
  cleaning: Sparkles,
  conflict: AlertTriangle,
};

export type StepTone = 'done' | 'host' | 'guest' | 'blocked' | 'idle';

export const STATE_LOOK: Record<StayStepState, { tone: StepTone; icon: LucideIcon }> = {
  Done: { tone: 'done', icon: CheckCircle2 },
  YourTurn: { tone: 'host', icon: CircleDot },
  GuestTurn: { tone: 'guest', icon: UserRound },
  InProgress: { tone: 'guest', icon: Clock },
  Waiting: { tone: 'idle', icon: Circle },
  Blocked: { tone: 'blocked', icon: AlertTriangle },
  Scheduled: { tone: 'idle', icon: CalendarClock },
  NotRequired: { tone: 'idle', icon: BedDouble },
};

export const TONE_CLASSES: Record<StepTone, string> = {
  done: 'bg-success-soft text-success-foreground ring-success-border',
  host: 'bg-warning-soft text-warning-foreground ring-warning-border',
  guest: 'bg-info-soft text-info-foreground ring-info-border',
  blocked: 'bg-destructive/10 text-destructive ring-destructive/40',
  idle: 'bg-muted text-foreground/75 ring-border',
};

/** Who must act, as the row says it: the agency («tocca a te»), the guest, a supplier or nobody yet. */
export function actorKey(actor: StayActor | null): string {
  if (actor === 'Host') return 'stayJourney.actor.host';
  if (actor === 'Guest') return 'stayJourney.actor.guest';
  if (actor === 'Supplier') return 'stayJourney.actor.supplier';
  return 'stayJourney.actor.system';
}

/** The step of the booking that a task belongs to: «Apri la prenotazione» opens the booking with that step. */
export function stepOfTask(type: StayTaskType): StayStepKey | null {
  if (type === 'extraRequest' || type === 'conflict') return null;
  return type;
}

export function taskKey(task: Pick<StayTask, 'type' | 'bookingId'>): string {
  return `${task.type}:${task.bookingId}`;
}

export function flattenTasks(list: StayTaskList | undefined): StayTask[] {
  return list?.days.flatMap((day) => day.tasks) ?? [];
}

export type DayGroup = 'today' | 'tomorrow' | 'later';

/** Oggi, Domani and then the rest of the period: the arrival day decides the group, never the due time. */
export function dayGroupOf(day: string, today: string): DayGroup {
  if (day <= today) return 'today';
  if (day === addDays(today, 1)) return 'tomorrow';
  return 'later';
}

export function groupTasksByDay(list: StayTaskList | undefined, today: string): { group: DayGroup; day: string; tasks: StayTask[] }[] {
  const groups: { group: DayGroup; day: string; tasks: StayTask[] }[] = [];
  for (const { day, tasks } of list?.days ?? []) {
    if (tasks.length === 0) continue;
    const group = dayGroupOf(day, today);
    const last = groups.at(-1);
    if (group === 'later' && last?.group === 'later') last.tasks.push(...tasks);
    else groups.push({ group, day, tasks: [...tasks] });
  }
  return groups;
}

/** The queue page that owns a kind of task: a tile of Da fare opens it with the right filter. */
export function queuePathOf(type: StayTaskType, checkinQueue: boolean): string | null {
  switch (type) {
    case 'identity':
    case 'checkin':
      return checkinQueue ? `/app/short-rent/check-ins?filter=${type === 'identity' ? 'toVerify' : 'awaitingGuest'}` : '/app/short-rent/verifications';
    case 'extraRequest':
      return '/app/short-rent/guest-requests';
    case 'alloggiati':
      return '/app/short-rent/alloggiati';
    case 'payment':
      return '/app/short-rent/payments';
    case 'cleaning':
      return '/app/short-rent/interventions';
    case 'conflict':
      return '/app/short-rent/bookings/calendar';
    default:
      return null;
  }
}

export function plannerPathOf(day?: string): string {
  return day ? `/app/short-rent/bookings/calendar?from=${day}` : '/app/short-rent/bookings/calendar';
}

/** On the booking the steps with something to do are the list of the panel, so Precedente and Successiva walk the stay. */
export function tasksFromJourney(
  journey: StayJourney | undefined,
  booking: { id: string; bookingCode?: string | null; guestName: string; propertyId: string; propertyName?: string | null; propertyShortCode?: string | null; arrival: string },
  canDecide: (type: StayTaskType) => boolean,
): StayTask[] {
  return (journey?.steps ?? []).flatMap((step) => {
    if (!step.task) return [];
    return [{
      id: `${step.task}:${booking.id}`,
      type: step.task,
      bookingId: booking.id,
      bookingCode: booking.bookingCode ?? '',
      guestName: booking.guestName,
      propertyId: booking.propertyId,
      propertyName: booking.propertyName ?? '',
      propertyShortCode: booking.propertyShortCode ?? null,
      arrival: booking.arrival,
      dueAt: step.dueAt,
      actor: step.actor === 'Guest' || step.actor === 'Supplier' ? step.actor : 'Host',
      arrivalBlocked: journey?.arrivalBlocked ?? false,
      text: step.text,
      refId: null,
      canDecide: canDecide(step.task),
    }];
  });
}

/** The one arrival of today that cannot happen yet: identity before check-in, because the access code waits for the identity. */
export function blockedArrivalOf(list: StayTaskList | undefined, today: string): StayTask | undefined {
  const blocked = flattenTasks(list).filter((task) => task.arrivalBlocked && task.arrival.slice(0, 10) === today);
  return blocked.find((task) => task.type === 'identity') ?? blocked.find((task) => task.type === 'checkin') ?? blocked[0];
}
