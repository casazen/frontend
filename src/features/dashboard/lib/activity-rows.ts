import type { TFunction } from 'i18next';
import type { TodoActivity } from '@/api/internal-activities.api';
import type { PermissionPredicate } from '@/config/route-manifest';
import { todoActionRoute } from '@/features/todo/activity-card';
import { describeTodo, todoMonth, TODO_LIST_PATH } from '@/features/todo/lib/todo-model';
import type { HomeRow } from './home-model';

interface ActivityContext {
  t: TFunction;
  exists: (key: string) => boolean;
  locale: string;
  propertyNames: ReadonlyMap<string, string>;
  propertyId: string;
  hasPermission: PermissionPredicate;
  /** The address of today of a page that has moved. */
  pathOf: (path: string) => string;
  aiAccess?: boolean;
  sdiAccess?: boolean;
}

// The general queue and the lists of the stay raise some of the same work: one name for each, so that it is listed once.
const WORK_OF_ACTIVITY: Readonly<Record<string, string>> = {
  CheckInPending: 'checkin', CheckInArrivalFollowUp: 'checkin', CheckInLinkToSend: 'checkin', IdentityVerification: 'identity',
  AlloggiatiDeadline: 'alloggiati', CheckOutPending: 'checkout', CleaningDue: 'cleaning', BookingOverlap: 'conflict',
};
const WORK_OF_TODO: Readonly<Record<string, string>> = {
  CompleteGuestCheckIn: 'checkin', IdentityVerification: 'identity', SendAlloggiati: 'alloggiati', ResolveAlloggiatiFailure: 'alloggiati', CheckOut: 'checkout',
};
const THREAD_ENTITIES: Readonly<Record<string, string>> = { OtaMessageThread: 'ota', Booking: 'direct' };

function listedAs(rows: readonly HomeRow[]): Set<string> {
  return new Set(rows.flatMap((row) => {
    if (row.taskType === 'ResolveCalendarConflict') return row.conflictPropertyId ? [`conflict:${row.conflictPropertyId}`] : [];
    const work = row.stayTask ?? (row.taskType ? WORK_OF_TODO[row.taskType] : undefined);
    return [row.id, ...(work && row.bookingId ? [`${work}:${row.bookingId}`] : []), ...(work === 'conflict' && row.property?.id ? [`conflict:${row.property.id}`] : [])];
  }));
}

function isListed(activity: TodoActivity, listed: ReadonlySet<string>): boolean {
  if (activity.activityType === 'MessageToReply') return listed.has(`message-${THREAD_ENTITIES[activity.entityType]}:${activity.entityId}`);
  const work = WORK_OF_ACTIVITY[activity.activityType];
  if (!work) return false;
  return listed.has(`${work}:${activity.entityId}`) || (work === 'conflict' && listed.has(`conflict:${activity.propertyId}`));
}

/** The work of the other pages (ISTAT, tourist tax, listings, fiscal documents, owners, channels…), each with the way to the page where it is done. */
export function activityRows(activities: readonly TodoActivity[], known: readonly HomeRow[], ctx: ActivityContext): HomeRow[] {
  const listed = listedAs(known);
  return activities
    .filter((activity) => !(ctx.aiAccess === false && activity.action === 'ApproveAiDraft') && !(ctx.sdiAccess === false && activity.action === 'CorrectInvoice'))
    .filter((activity) => !ctx.propertyId || !activity.propertyId || activity.propertyId === ctx.propertyId)
    .filter((activity) => !isListed(activity, listed))
    .map((activity): HomeRow => {
      const text = describeTodo(activity, ctx);
      const found = todoActionRoute(activity, ctx.hasPermission);
      const to = found ? ctx.pathOf(found) : TODO_LIST_PATH;
      const name = activity.propertyId ? ctx.propertyNames.get(activity.propertyId) : undefined;
      return {
        id: `activity-${activity.id}`,
        title: text.title,
        property: activity.propertyId && name ? { id: activity.propertyId, name } : undefined,
        sub: name ? todoMonth(activity.entityType, ctx.locale) ?? undefined : text.object,
        reason: text.why ?? undefined,
        note: text.deadline ? { text: text.deadline.text, tone: text.deadline.overdue ? 'danger' : 'neutral', overdue: text.deadline.overdue } : undefined,
        day: text.deadline?.day,
        dueToday: text.urgency === 'High',
        bookingId: activity.entityType === 'Booking' ? activity.entityId : undefined,
        to,
        action: { kind: 'link', label: ctx.t(found ? 'activity.todo.actions.doNow' : 'dashboard.todo.open'), to },
      };
    });
}
