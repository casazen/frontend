import type { TFunction } from 'i18next';
import type { TodoActivity } from '@/api/internal-activities.api';
import type { PermissionPredicate } from '@/config/route-manifest';
import { todoActionLink } from '@/features/todo/activity-card';
import { guideTitleKey, withGuide } from '@/features/guided-path/guides';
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
    if (row.taskType === 'ResolveCalendarConflict') return row.conflictBookingId ? [`conflict:${row.conflictBookingId}`] : [];
    const work = row.stayTask ?? (row.taskType ? WORK_OF_TODO[row.taskType] : undefined);
    return [row.id, ...(work && row.bookingId ? [`${work}:${row.bookingId}`] : [])];
  }));
}

function isListed(activity: TodoActivity, listed: ReadonlySet<string>): boolean {
  if (activity.activityType === 'MessageToReply') return listed.has(`message-${THREAD_ENTITIES[activity.entityType]}:${activity.entityId}`);
  const work = WORK_OF_ACTIVITY[activity.activityType];
  return work !== undefined && listed.has(`${work}:${activity.entityId}`);
}

const isSetupLeftHalfway = ({ action, entityType }: TodoActivity) => action === 'ResumeWizard' && entityType === 'OnboardingFlow';

/** The parts of the setup left halfway all open the same summary, which lists what is missing: one line is enough, the newest. */
function withOneSetup(activities: readonly TodoActivity[]): readonly TodoActivity[] {
  const newest = activities.filter(isSetupLeftHalfway).reduce<TodoActivity | null>((last, activity) => (last && last.createdAt >= activity.createdAt ? last : activity), null);
  return activities.filter((activity) => !isSetupLeftHalfway(activity) || activity === newest);
}

/** The work of the other pages (ISTAT, tourist tax, listings, fiscal documents, owners, channels…), each with the way to the page where it is done. */
export function activityRows(activities: readonly TodoActivity[], known: readonly HomeRow[], ctx: ActivityContext): HomeRow[] {
  const listed = listedAs(known);
  return withOneSetup(activities)
    .filter((activity) => !(ctx.aiAccess === false && activity.action === 'ApproveAiDraft') && !(ctx.sdiAccess === false && activity.action === 'CorrectInvoice'))
    .filter((activity) => !ctx.propertyId || !activity.propertyId || activity.propertyId === ctx.propertyId)
    .filter((activity) => !isListed(activity, listed))
    .map((activity): HomeRow => {
      const text = describeTodo(activity, ctx);
      const link = todoActionLink(activity, ctx.hasPermission);
      const to = link ? withGuide(ctx.pathOf(link.to), link.guide) : TODO_LIST_PATH;
      const name = activity.propertyId ? ctx.propertyNames.get(activity.propertyId) : undefined;
      return {
        id: `activity-${activity.id}`,
        activityType: activity.activityType,
        source: { activity },
        entityId: activity.entityId ?? undefined,
        // What there is to do, in the words the page then opens with.
        title: link?.guide ? ctx.t(guideTitleKey(link.guide)) : text.title,
        property: activity.propertyId && name ? { id: activity.propertyId, name } : undefined,
        sub: name ? todoMonth(activity.entityType, ctx.locale) ?? undefined : text.object,
        reason: text.why ?? undefined,
        note: text.deadline ? { text: text.deadline.text, tone: text.deadline.overdue ? 'danger' : 'neutral', overdue: text.deadline.overdue } : undefined,
        day: text.deadline?.day,
        dueToday: text.urgency === 'High',
        bookingId: activity.entityType === 'Booking' ? activity.entityId : undefined,
        to,
        // Without a page where it is done there is no button: the line says what to do, and never sends the person to look for it.
        ...(link ? { action: { kind: 'link' as const, label: ctx.exists(link.labelKey) ? ctx.t(link.labelKey) : ctx.t('activity.todo.actions.doNow'), to } } : {}),
      };
    });
}

/**
 * A stay that ended asks both to declare the property ready and to have it cleaned, on the same page: the cleaning stays, and it is work of today as the other one was.
 * Of a payment a flow has prepared stays the line of the flow, which says the amount and how the check went.
 */
export function withoutRepeats(known: readonly HomeRow[], others: readonly HomeRow[]): HomeRow[] {
  const bookingsOf = (rows: readonly HomeRow[], wanted: (row: HomeRow) => boolean) => new Set(rows.flatMap((row) => (row.bookingId && wanted(row) ? [row.bookingId] : [])));
  const isReady = (row: HomeRow) => row.taskType === 'ConfirmPropertyReady';
  const isCleaning = (row: HomeRow) => row.activityType === 'CleaningDue';
  const ready = bookingsOf(known, isReady);
  const cleaning = bookingsOf(others, isCleaning);
  const prepared = new Set(others.flatMap((row) => (row.activityType === 'SupplierPaymentReady' ? [row.entityId] : [])));
  const isPrepared = ({ taskType, source }: HomeRow) => taskType === 'PayServiceRequest' && prepared.has(source?.todo?.serviceRequestId ?? undefined);
  return [
    ...known.filter((row) => !isPrepared(row) && (!isReady(row) || !row.bookingId || !cleaning.has(row.bookingId))),
    ...others.map((row) => (isCleaning(row) && row.bookingId && ready.has(row.bookingId) ? { ...row, dueToday: true } : row)),
  ];
}
