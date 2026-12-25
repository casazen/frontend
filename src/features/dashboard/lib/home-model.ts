import { guideOfTask, withGuide } from '@/features/guided-path/guides';
import type { Routine } from '@/types/routine.types';
import type { TodoActivity } from '@/api/internal-activities.api';
import type { StayTask, StayTaskType } from '@/types/stay-journey.types';
import { activeStayRoutines } from '@/features/bookings/lib/booking-routines';
import { parseActions } from '@/lib/routine-model';
import type { TFunction } from 'i18next';
import type { PermissionPredicate } from '@/config/route-manifest';
import { arrivalActionsPath, verificationPath } from '@/lib/arrival-routes';
import type { PendingVerification } from '@/types/verification.types';
import { translateErrorCode } from '@/lib/api-errors';
import { complianceActionRoute } from '@/lib/compliance-routes';
import { getServiceCategoryLabel, getServiceRequestStatusLabel } from '@/lib/i18n-labels';
import { messageThreadPath } from '@/lib/message-hub-routes';
import { addDays, formatRomeDateTime, formatStayDate, romeDateOf, romeWallClock, todayInRome } from '@/lib/stay-dates';
import { COMPLIANCE_COCKPIT_ACTIONS, type ComplianceCockpitAction } from '@/types/compliance.types';
import type { HostThreadSummary } from '@/types/guest-message.types';
import type { MessageHubChannel, MessageHubThread } from '@/types/message-hub.types';
import { interventionPath } from '@/features/service-requests/interventions/paths';
import { noPropertyLabel } from '@/features/service-requests/lib/place';
import type {
  DashboardIcalFeed,
  DashboardToday,
  DashboardTodayService,
  DashboardTodayStay,
  DashboardTodoItem,
} from '@/types/dashboard.types';

export type NoteTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface RowNote {
  text: string;
  tone: NoteTone;
  overdue?: boolean;
}

export type RowAction =
  | { kind: 'link'; label: string; to: string }
  | { kind: 'respond'; label: string; bookingId: string }
  | { kind: 'task'; label: string; type: StayTaskType; bookingId: string }
  | { kind: 'cleaning'; label: string; bookingId: string; to: string };

export type TodayKind = 'arrivals' | 'departures' | 'cleaning' | 'jobs';

export interface HomeRow {
  startTime?: string;
  identityPending?: boolean;
  taskType?: string;
  id: string;
  kind?: TodayKind;
  arrivalTask?: Pick<HomeRow, 'identityPending' | 'note' | 'sub' | 'to' | 'checkInArrival'> & { showReminder: boolean };
  arrivalDates?: string;
  guestCount?: string;
  done?: boolean;
  title: string;
  subject?: string;
  /** The property the row is about, drawn with its picture before `sub`. */
  property?: { id: string | null; name: string };
  sub?: string;
  note?: RowNote;
  stayCleaning?: RowNote;
  to: string;
  bookingId?: string;
  checkInArrival?: string;
  unread?: number;
  /** Work of today although no deadline says so: a guest who waits for an answer, or an item the server marks as urgent. */
  dueToday?: boolean;
  /** Why it has to be done, when the row brings its own words. */
  reason?: string;
  /** What is known of this very item, for the line under it: what is missing, or the words of the guest. */
  detail?: string;
  activityType?: string;
  /** What an item of the list of what is to do is about, in the words of the server. */
  entityId?: string;
  conflictBookingId?: string;
  channel?: MessageHubChannel;
  action?: RowAction;
  /** When the work is due and how the server ranks it (lower first), for the list of the Cruscotto. */
  dueAt?: string | null;
  priority?: number;
  /** The day the work belongs to when it has no deadline: the arrival or the departure of the stay. */
  day?: string;
  stayTask?: StayTaskType;
  arrivalBlocked?: boolean;
  source?: RowSource;
}

/** The record the row was made from: what its panel needs to read and save the right thing. */
export interface RowSource {
  activity?: TodoActivity;
  todo?: DashboardTodoItem;
  thread?: HomeThread;
  feed?: DashboardIcalFeed;
  stayTask?: StayTask;
}

interface Context {
  t: TFunction;
  locale: string;
  /** The routines are flows of «Agenti AI»: they are named so. */
  agents?: boolean;
}

const SERVICES_PATH = '/app/short-rent/marketplace/mine';
const CALENDAR_PATH = '/app/short-rent/bookings/calendar';
const bookingPath = (bookingId: string) => `/app/short-rent/bookings/${bookingId}`;
const clock = (instant: string): string => {
  const wall = romeWallClock(instant);
  return wall ? `${String(wall.hour).padStart(2, '0')}:${String(wall.minute).padStart(2, '0')}` : '';
};

export function stayRange(from: string, to: string, locale: string): string {
  const short: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  return `${formatStayDate(from.slice(0, 10), locale, short)}–${formatStayDate(to.slice(0, 10), locale, short)}`;
}

const SERVICE_TONES: Record<string, NoteTone> = { Richiesto: 'neutral', PresoInCarico: 'info', InCorso: 'info', Completato: 'success', Pagato: 'success', Rifiutato: 'danger' };

export function arrivalNote(stay: DashboardTodayStay, t: TFunction): RowNote {
  if (stay.status === 'CheckedIn' || stay.status === 'CheckedOut') return { text: t('dashboard.today.note.arrived'), tone: 'success' };
  if (stay.checkIn?.dataComplete) return { text: t('dashboard.today.note.docsOk'), tone: 'success' };
  switch (stay.checkIn?.state) {
    case 'Completed': return { text: t('dashboard.today.note.submittedIncomplete'), tone: 'warning' };
    case 'Sent': return { text: t('dashboard.today.note.linkSent'), tone: 'neutral' };
    case 'InProgress': return { text: t('dashboard.today.note.inProgress'), tone: 'info' };
    case 'Expired': return { text: t('dashboard.today.note.expired'), tone: 'warning' };
    case 'NotSent': return { text: t('dashboard.today.note.linkNotSent'), tone: 'warning' };
    default: return { text: t('dashboard.today.note.unknown'), tone: 'neutral' };
  }
}

function arrivalRow(stay: DashboardTodayStay, { t, locale }: Context, cleaning?: DashboardTodayService): HomeRow {
  return {
    ...(cleaning ? { stayCleaning: stayCleaningNote(cleaning, t) } : {}),
    id: `arrival-${stay.bookingId}`,
    kind: 'arrivals',
    bookingId: stay.bookingId,
    arrivalDates: stayRange(stay.checkInDate, stay.checkOutDate, locale),
    guestCount: t('dashboard.today.guests', { count: stay.numberOfGuests }),
    done: stay.status === 'CheckedIn' || stay.status === 'CheckedOut',
    title: stay.guestName || t('compliance.checkout.guestFallback'),
    property: { id: stay.propertyId, name: stay.propertyName },
    sub: `${stayRange(stay.checkInDate, stay.checkOutDate, locale)} · ${t('dashboard.today.guests', { count: stay.numberOfGuests })}`,
    note: arrivalNote(stay, t),
    to: `${bookingPath(stay.bookingId)}?tab=guest`,
  };
}

export interface PaymentAccess {
  /** The Cruscotto shows the balance only in its new look; `payment` itself comes only to a caller who may read payments. */
  show: boolean;
  record: boolean;
}

function serviceTime(service: DashboardTodayService): string {
  return service.scheduledStart ? `${clock(service.scheduledStart)}${service.scheduledEnd ? `–${clock(service.scheduledEnd)}` : ''}` : '';
}

function stayCleaningNote(service: DashboardTodayService, t: TFunction): RowNote {
  return {
    text: [t('dashboard.today.note.cleaning', { status: getServiceRequestStatusLabel(service.status, t) }), service.supplierName, serviceTime(service)]
      .filter(Boolean).join(' · '),
    tone: SERVICE_TONES[service.status] ?? 'neutral',
  };
}

function departureRow(
  stay: DashboardTodayStay, { t, agents }: Context, routines: readonly Routine[] = [], payment: PaymentAccess = { show: false, record: false },
  stayCleaning?: DashboardTodayService,
): HomeRow {
  const departed = stay.status === 'CheckedOut';
  const cleaning = stay.cleaning;
  const balanceDue = payment.show && !departed && (stay.payment?.toCollect ?? 0) > 0;
  const note: RowNote | undefined = balanceDue
    ? { text: t('dashboard.today.note.balanceDue'), tone: stay.payment?.overdue ? 'danger' : 'warning' }
    : departed
    ? { text: t('dashboard.today.note.departed'), tone: 'success' }
    : stayCleaning
      ? undefined
    : cleaning
      ? { text: t('dashboard.today.note.cleaning', { status: getServiceRequestStatusLabel(cleaning.status, t) }), tone: SERVICE_TONES[cleaning.status] ?? 'neutral' }
      : activeStayRoutines(routines, stay).some(routine => routine.eventType !== 'BookingCanceled' &&
        parseActions(routine.actionsJson).some(action => action?.type === 'CreateCleaningRequest'))
        ? { text: t(agents ? 'agents.places.cleaningNote' : 'dashboard.today.note.cleaningRoutine'), tone: 'info' }
        : undefined;
  return {
    id: `departure-${stay.bookingId}`,
    kind: 'departures',
    done: departed,
    title: stay.guestName,
    property: { id: stay.propertyId, name: stay.propertyName },
    sub: t('dashboard.today.guests', { count: stay.numberOfGuests }),
    note,
    ...(stayCleaning ? { stayCleaning: stayCleaningNote(stayCleaning, t) } : {}),
    to: bookingPath(stay.bookingId),
    bookingId: stay.bookingId,
    ...(balanceDue && payment.record ? { action: { kind: 'link' as const, label: t('dashboard.today.action.recordPayment'), to: `${bookingPath(stay.bookingId)}?tab=payment` } } : {}),
  };
}

function serviceRow(service: DashboardTodayService, { t }: Context): HomeRow {
  const time = serviceTime(service);
  return {
    id: `service-${service.id}`,
    startTime: service.scheduledStart || undefined,
    kind: service.category === 'cleaning' ? 'cleaning' : 'jobs',
    done: service.status === 'Completato' || service.status === 'Pagato',
    title: service.serviceName?.trim() || getServiceCategoryLabel(service.category, t),
    property: service.propertyId && service.propertyName ? { id: service.propertyId, name: service.propertyName } : undefined,
    sub: [service.propertyId ? null : noPropertyLabel(service, t), service.supplierName, time].filter(Boolean).join(' · ') || undefined,
    note: { text: getServiceRequestStatusLabel(service.status, t), tone: SERVICE_TONES[service.status] ?? 'neutral' },
    to: service.bookingId ? bookingPath(service.bookingId) : SERVICES_PATH,
  };
}

export function buildTodayRows(
  today: DashboardToday,
  options: { propertyId: string; canWrite: boolean; routines?: readonly Routine[]; payment?: PaymentAccess; mergeStayCleaning?: boolean },
  context: Context,
): HomeRow[] {
  const inScope = (item: { propertyId: string | null }) => !options.propertyId || item.propertyId === options.propertyId;
  const arrivals = today.arrivals.items.filter(inScope);
  const departures = today.departures.items.filter(inScope);
  const services = today.services.items.filter(inScope);
  const stayIds = new Set([...arrivals, ...departures].map(stay => stay.bookingId));
  const ofStay = (service: DashboardTodayService) =>
    options.mergeStayCleaning === true && service.category === 'cleaning' && service.bookingId !== null && stayIds.has(service.bookingId);
  const cleanings = new Map<string, DashboardTodayService>();
  for (const service of services) if (ofStay(service) && !cleanings.has(service.bookingId!)) cleanings.set(service.bookingId!, service);
  // A stay is one row: its cleaning goes on the departure (else the arrival); a cleaning whose stay is not listed keeps its own row.
  const departing = new Set(departures.map(stay => stay.bookingId));
  return [
    ...arrivals.map((stay) => arrivalRow(stay, context, departing.has(stay.bookingId) ? undefined : cleanings.get(stay.bookingId))),
    ...departures.map((stay) => departureRow(stay, context, options.routines, options.payment, cleanings.get(stay.bookingId))),
    ...services.filter(service => !ofStay(service)).map((service) => serviceRow(service, context)),
  ];
}

export function matchesTodayKind(row: HomeRow, kind: TodayKind | 'all'): boolean {
  return kind === 'all' || row.kind === kind || (kind === 'cleaning' && row.stayCleaning !== undefined);
}

/** «3 arrivi, 2 partenze e 1 pulizia»: the counts of the whole day, whatever the filter of the list. */
export function daySummary(today: DashboardToday, { t, locale }: Context): string {
  const cleanings = today.services.items.filter((service) => service.category === 'cleaning').length;
  const parts = [
    today.arrivals.count > 0 ? t('dashboard.queues.summary.arrivals', { count: today.arrivals.count }) : null,
    today.departures.count > 0 ? t('dashboard.queues.summary.departures', { count: today.departures.count }) : null,
    cleanings > 0 ? t('dashboard.queues.summary.cleanings', { count: cleanings }) : null,
  ].filter((part): part is string => part !== null);
  return parts.length ? new Intl.ListFormat(locale, { type: 'conjunction' }).format(parts) : t('dashboard.queues.summary.none');
}

/** How pressing a deadline is, in words: red within a day, amber within three, otherwise a plain date. */
export function urgencyOf(dueAt: string | null, { t, locale }: Context, now: Date = new Date()): RowNote {
  const due = dueAt ? new Date(dueAt).getTime() : Number.NaN;
  if (Number.isNaN(due) || !dueAt) return { text: t('dashboard.todo.urgency.whenYouCan'), tone: 'neutral' };
  const hoursLeft = (due - now.getTime()) / 3_600_000;
  const day = romeDateOf(dueAt);
  const today = todayInRome(now);
  const time = clock(dueAt);
  const text =
    hoursLeft < 0
      ? t('dashboard.todo.urgency.overdue')
      : day === today
        ? t('dashboard.todo.urgency.todayAt', { time })
        : day === addDays(today, 1)
          ? t('dashboard.todo.urgency.tomorrowAt', { time })
          : t('dashboard.todo.urgency.dateAt', { date: formatStayDate(day, locale, { day: 'numeric', month: 'long' }), time });
  return { text, ...(hoursLeft < 0 ? { overdue: true } : {}), tone: hoursLeft <= 24 ? 'danger' : hoursLeft <= 72 ? 'warning' : 'neutral' };
}

const TODO_ACTIONS = [
  'RespondToRequest',
  'ResolveAlloggiatiFailure',
  'SendAlloggiati',
  'CompleteGuestCheckIn',
  'ReviewFailedPayment',
  'CheckOut',
  'ConfirmPropertyReady',
  'ActivateProperty',
  'RespondToServiceRequest',
  'ConfirmFinalAmount',
  'PayServiceRequest',
  'ResolveCalendarConflict',
] as const;
type TodoAction = (typeof TODO_ACTIONS)[number];

const isTodoAction = (action: string): action is TodoAction => (TODO_ACTIONS as readonly string[]).includes(action);
const isCockpitAction = (action: string): action is ComplianceCockpitAction => (COMPLIANCE_COCKPIT_ACTIONS as readonly string[]).includes(action);

const CONFLICT_LEAD_DAYS = 2;

function calendarConflictPath(item: DashboardTodoItem): string {
  const params = new URLSearchParams({ view: 'timeline' });
  const first = romeDateOf(item.dueAt);
  if (first) params.set('from', addDays(first, -CONFLICT_LEAD_DAYS));
  if (item.propertyId) params.set('propertyId', item.propertyId);
  return `${CALENDAR_PATH}?${params.toString()}`;
}

const cinMissingOf = (item: DashboardTodoItem) => (item.missing ?? []).some((m) => m.code.startsWith('activation_cin'));

// The server gives these no deadline, but someone is waiting for the host: they are work of today, never of «più avanti».
const WAITING_WITHOUT_DATE: ReadonlySet<string> = new Set<TodoAction>([
  'ReviewFailedPayment', 'ConfirmPropertyReady', 'RespondToServiceRequest', 'ConfirmFinalAmount', 'PayServiceRequest', 'ResolveAlloggiatiFailure',
]);

function todoPath(item: DashboardTodoItem, hasPermission: PermissionPredicate): string {
  if (item.action === 'CompleteGuestCheckIn' && item.bookingId && hasPermission('short-rent', 'booking.read')) {
    return arrivalActionsPath(item.bookingId);
  }
  if (item.action === 'ResolveCalendarConflict') return calendarConflictPath(item);
  if (isCockpitAction(item.action)) {
    const route = complianceActionRoute({ action: item.action, propertyId: item.propertyId, bookingId: item.bookingId }, hasPermission);
    if (route) return item.action === 'ActivateProperty' && cinMissingOf(item) ? `${route}?step=cin` : route;
  }
  if (item.serviceRequestId && hasPermission('short-rent', 'property.read')) return interventionPath(item.serviceRequestId);
  if (item.bookingId) return item.action === 'ReviewFailedPayment' ? `${bookingPath(item.bookingId)}?tab=payment` : bookingPath(item.bookingId);
  return item.propertyId && item.action === 'ActivateProperty' ? `/app/short-rent/properties/${item.propertyId}` : SERVICES_PATH;
}

function missingText(item: DashboardTodoItem, t: TFunction): string | undefined {
  const missing = (item.missing ?? []).find((m) => m.code === 'guest_field_missing' || m.code === 'guest_data_incomplete'
    || m.code === 'guest_identity_pending_at_arrival' || m.code === 'guest_check_in_pending_at_arrival' || m.code === 'calendar_conflict');
  if (!missing) return undefined;
  if (missing.code === 'calendar_conflict') return t('dashboard.todo.missing.calendarConflict');
  if (missing.code === 'guest_identity_pending_at_arrival') return t('dashboard.todo.missing.guestIdentity');
  if (missing.code === 'guest_check_in_pending_at_arrival') return t('dashboard.todo.missing.checkInUnsubmitted');
  return missing.code === 'guest_field_missing' ? t('dashboard.todo.missing.guestFields', { count: missing.count ?? 1 }) : t('dashboard.todo.missing.guestData');
}

/**
 * How pressing a night taken twice is: it is due from the first night the two share (a date, not a time of day), red when that is
 * within three days or has begun, amber otherwise.
 */
function conflictNote(item: DashboardTodoItem, { t, locale }: Context, now?: Date): RowNote {
  const first = romeDateOf(item.dueAt);
  if (!first) return { text: t('dashboard.todo.urgency.whenYouCan'), tone: 'neutral' };
  const today = todayInRome(now);
  return {
    text: t('dashboard.todo.ResolveCalendarConflict.since', { date: formatStayDate(first, locale, { day: 'numeric', month: 'long' }) }),
    tone: first <= addDays(today, 3) ? 'danger' : 'warning',
  };
}

export type HomeThread = HostThreadSummary | MessageHubThread;

function isHubThread(thread: HomeThread): thread is MessageHubThread {
  return 'threadKey' in thread;
}

export interface TodoOptions {
  propertyId: string;
  canWrite: boolean;
  hasPermission: PermissionPredicate;
  threads?: readonly HomeThread[];
  reviews?: readonly PendingVerification[];
}

function messageRow(thread: HomeThread, { t, locale }: Context): HomeRow {
  const hub = isHubThread(thread);
  const bookingId = thread.bookingId ?? undefined;
  const to = withGuide(messageThreadPath(hub ? thread.threadKey : `direct:${thread.bookingId}`), 'reply');
  const preview = (hub ? thread.preview : thread.lastGuestMessagePreview)?.trim();
  const guest = (thread.guestName ?? '').trim() || t('dashboard.todo.RespondToGuest.guestFallback');
  return {
    id: `message-${hub ? thread.threadKey : thread.bookingId}`,
    title: t('dashboard.todo.RespondToGuest.title', { label: guest }),
    subject: guest,
    property: thread.propertyName ? { id: thread.propertyId ?? null, name: thread.propertyName } : undefined,
    sub: preview ? `«${preview}»` : undefined,
    detail: preview ? `«${preview}»` : undefined,
    note: {
      text: t('dashboard.todo.RespondToGuest.waiting', {
        when: formatRomeDateTime(thread.lastMessageAt, locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
      }),
      tone: 'warning',
    },
    to,
    bookingId,
    unread: thread.unreadCount,
    dueToday: true,
    channel: hub ? thread.channel : undefined,
    source: { thread },
    action: { kind: 'link', label: t('dashboard.todo.RespondToGuest.cta'), to },
  };
}

/**
 * The rows of "Da fare": what the server says, in its order (most pressing first), then the guests who wrote and wait for an answer
 * (SR-12), then the calendars that do not update.
 * An action this version of the app does not know has no text to show: it is left out, never shown as a bare key.
 */
export function buildTodoRows(today: DashboardToday, feeds: readonly DashboardIcalFeed[], options: TodoOptions, context: Context, now?: Date): HomeRow[] {
  const { t, locale } = context;
  const approvals = new Map(today.approvals.items.map((approval) => [approval.bookingId, approval]));
  const inScope = (propertyId: string | null) => !options.propertyId || propertyId === null || propertyId === options.propertyId;

  const pending = (options.reviews ?? []).filter(review => inScope(review.propertyId));
  const reviewIds = new Set(pending.map(review => review.bookingId));
  const reviews = pending.map((review): HomeRow => {
    const to = withGuide(verificationPath(review.bookingId), 'identity');
    return {
      id: `review-${review.bookingId}`,
      bookingId: review.bookingId,
      taskType: 'IdentityVerification',
      title: t('checkInFollowUp.identityPending'),
      identityPending: true,
      subject: review.guestName,
      sub: review.propertyName,
      checkInArrival: review.checkInDate.slice(0, 10),
      to,
      action: { kind: 'link', label: t('checkInFollowUp.openReview'), to },
    };
  });

  const items = today.todo.items
    .filter((item) => isTodoAction(item.action) && inScope(item.propertyId))
    .filter(item => item.action !== 'CompleteGuestCheckIn' || !item.bookingId || !reviewIds.has(item.bookingId))
    .map((item, position): HomeRow => {
      const action = item.action as TodoAction;
      const approval = action === 'RespondToRequest' && item.bookingId ? approvals.get(item.bookingId) : undefined;
      const cinMissing = action === 'ActivateProperty' && cinMissingOf(item);
      const to = withGuide(todoPath(item, options.hasPermission), cinMissing ? 'cin' : guideOfTask(action));
      const conflict = action === 'ResolveCalendarConflict';
      const sub = approval
        ? `${stayRange(approval.checkInDate, approval.checkOutDate, locale)} · ${t('dashboard.today.guests', { count: approval.numberOfGuests })}`
        : missingText(item, t);
      const propertyName = approval ? approval.propertyName : action === 'ActivateProperty' || conflict ? null : item.propertyName;
      const cta = t(cinMissing ? 'dashboard.todo.ActivateProperty.ctaCin' : `dashboard.todo.${action}.cta`);
      const respond = action === 'RespondToRequest' && options.canWrite && item.bookingId;
      const linkLabel = action === 'RespondToRequest' ? t('dashboard.todo.open') : cta;
      return {
        taskType: action,
        id: `${action}-${conflict ? `${position}-` : ''}${item.bookingId ?? item.serviceRequestId ?? item.propertyId ?? item.label}`,
        title: t(`dashboard.todo.${action}.title`, { label: item.label }),
        identityPending: item.missing?.some(m => m.code === 'guest_identity_pending_at_arrival'),
        checkInArrival: action === 'CompleteGuestCheckIn' && item.dueAt ? romeDateOf(item.dueAt) : undefined,
        subject: item.label,
        property: propertyName ? { id: approval?.propertyId ?? item.propertyId, name: propertyName } : undefined,
        sub: sub || undefined,
        detail: approval ? undefined : missingText(item, t),
        ...(!item.dueAt && WAITING_WITHOUT_DATE.has(action) ? { dueToday: true } : {}),
        note: conflict ? conflictNote(item, context, now) : urgencyOf(item.dueAt, context, now),
        to,
        bookingId: conflict ? undefined : (item.bookingId ?? undefined),
        ...(conflict && item.bookingId ? { conflictBookingId: item.bookingId } : {}),
        dueAt: approval?.respondBy ?? item.dueAt,
        priority: item.priority,
        source: { todo: item },
        action: respond ? { kind: 'respond', label: cta, bookingId: item.bookingId! } : { kind: 'link', label: linkLabel, to },
      };
    });

  const messages = (options.threads ?? [])
    .filter((thread) => inScope(thread.propertyId ?? null) && (!isHubThread(thread) || thread.needsReply !== false))
    .map((thread) => messageRow(thread, context));

  const failing = feeds
    .filter((feed) => feed.lastImportStatus === 'Failure' || feed.lastImportStatus === 'PartialFailure')
    .filter((feed) => !feed.retryingAutomatically)
    .filter((feed) => inScope(feed.propertyId))
    .map(
      (feed): HomeRow => ({
        id: `ical-${feed.feedId}`,
        title: t('dashboard.todo.ical.title', { feed: feed.label?.trim() || t(`ical.channels.${feed.channel}`), property: feed.propertyName }),
        subject: feed.propertyName,
        sub: translateErrorCode(feed.lastErrorCode, t) ?? feed.lastError ?? undefined,
        note: { text: t('dashboard.todo.ical.note'), tone: 'warning' },
        dueToday: true,
        source: { feed },
        to: withGuide(`/app/short-rent/properties/${feed.propertyId}?tab=ical`, 'ical'),
        action: { kind: 'link', label: t('dashboard.todo.ical.cta'), to: withGuide(`/app/short-rent/properties/${feed.propertyId}?tab=ical`, 'ical') },
      }),
    );

  return [...reviews, ...items, ...messages, ...failing];
}


export function urgencyRank(row: Pick<HomeRow, 'identityPending' | 'note'>) {
  return row.identityPending || row.note?.tone === 'danger' ? 0 : row.note?.tone === 'warning' ? 1 : 2;
}

export function organizeDay(rows: HomeRow[], tasks: HomeRow[], filter: string | null, followUp = false) {
  const showArrivals = !filter || filter === 'arrivals' || filter === 'all';
  const pending = new Map(tasks.flatMap(task =>
    task.taskType === 'CompleteGuestCheckIn' && task.bookingId ? [[task.bookingId, task] as const] : [],
  ));
  const merged = new Set<HomeRow>();
  const agenda = rows.map(row => {
    const task = showArrivals && row.kind === 'arrivals' && row.bookingId && !row.done ? pending.get(row.bookingId) : undefined;
    if (!task || merged.has(task)) return row;
    merged.add(task);
    return { ...row, arrivalTask: { ...task, showReminder: followUp && !!task.checkInArrival } };
  });
  const rank = (row: HomeRow) => {
    if (row.arrivalTask?.note?.overdue) return -1;
    if (row.arrivalTask) return urgencyRank(row.arrivalTask);
    if (row.startTime) return 3;
    return row.kind === 'departures' ? 4 : row.kind === 'arrivals' ? 5 : 6;
  };
  const time = (row: HomeRow) => row.startTime ? Date.parse(row.startTime) : 0;
  return { rows: agenda.sort((a, b) => rank(a) - rank(b) || time(a) - time(b)), tasks: tasks.filter(task => !merged.has(task)) };
}
