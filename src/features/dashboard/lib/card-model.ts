import { HOST_KIND_OF, isHostKind, type AutomationKind } from '@/features/automation/automation-model';
import type { HostAutomationFollowUp } from '@/types/host-automation.types';
import type { WorkItem } from './work-model';

export type WorkFamily = 'guests' | 'law' | 'messages' | 'homes' | 'money' | 'listings' | 'owners';

/** The groups of the work of today, in the suggested order. The first two never move: a guest at the door and the law do not wait. */
export const WORK_LEVELS = ['arrivals', 'law', 'answers', 'homes', 'money', 'rest'] as const;
export type WorkLevel = (typeof WORK_LEVELS)[number];
export const FIXED_LEVELS = 2;

const FAMILY_OF_TASK: Readonly<Record<string, WorkFamily>> = {
  identity: 'guests', checkin: 'guests', accessCode: 'guests', extraRequest: 'messages', alloggiati: 'law', payment: 'money', cleaning: 'homes', conflict: 'guests',
  IdentityVerification: 'guests', CompleteGuestCheckIn: 'guests', CheckOut: 'guests', SendAlloggiati: 'law', ResolveAlloggiatiFailure: 'law', RespondToRequest: 'messages',
  RespondToServiceRequest: 'homes', ConfirmFinalAmount: 'homes', PayServiceRequest: 'money', ConfirmPropertyReady: 'homes', ResolveCalendarConflict: 'guests',
  ReviewFailedPayment: 'money', CollectBalance: 'money',
};

const FAMILY_OF_ACTIVITY: Readonly<Record<string, WorkFamily>> = {
  CheckInPending: 'guests', CheckInArrivalFollowUp: 'guests', CheckInLinkToSend: 'guests', CheckOutPending: 'guests', IdentityVerification: 'guests',
  BookingOverlap: 'guests', BookingSyncConflict: 'guests', GuestDataCopyRequested: 'guests', GuestDataErasureRequested: 'guests', BookingSpecialRequest: 'messages',
  AlloggiatiDeadline: 'law', IstatDeadline: 'law', ReceiptToRetrieve: 'law', ReceiptToCheck: 'law', IstatToCheck: 'law', TouristTaxDeadline: 'law', PoliceNotificationDue: 'law', MunicipalityTaxRateMissing: 'law', TouristTaxRefundDue: 'money',
  MessageToApprove: 'messages', MessageToReply: 'messages', ScheduledMessageIssue: 'messages',
  CleaningDue: 'homes', CleaningDateChanged: 'homes',
  FiscalDocument: 'money', SelfBillingRejected: 'money', SelfBillingDraftsToReview: 'money', CleaningVatToState: 'money', SupplierPaymentReady: 'money',
  OwnerStayToReview: 'owners', OwnerStaySyncFailed: 'owners', OwnerDocumentExpiring: 'owners', OwnerStatementNoticeFailed: 'owners', CompanyTenantDecision: 'money',
};

const LAW_ACTIONS = new Set(['ActivateOctorateSend', 'RenewPoliceCredentials']);

export function familyOf({ row }: Pick<WorkItem, 'row'>): WorkFamily {
  if (row.id.startsWith('message-')) return 'messages';
  if (LAW_ACTIONS.has(row.source?.activity?.action ?? '')) return 'law';
  const task = row.stayTask ?? row.taskType;
  return (task ? FAMILY_OF_TASK[task] : undefined) ?? (row.activityType ? FAMILY_OF_ACTIVITY[row.activityType] : undefined) ?? 'listings';
}

const LEVEL_OF_FAMILY: Readonly<Record<WorkFamily, WorkLevel>> = {
  guests: 'homes', law: 'law', messages: 'answers', homes: 'homes', money: 'money', listings: 'rest', owners: 'rest',
};

/** Work climbs by itself: whatever can leave a guest of today at the door is in the first group, whichever kind of work it is. */
export function levelOf(item: WorkItem, today: string): WorkLevel {
  const family = familyOf(item);
  if (family === 'law') return 'law';
  const arrival = item.stay?.checkIn ?? item.row.checkInArrival;
  const atTheDoor = arrival === today && item.stay?.status !== 'CheckedIn' && (family === 'guests' || family === 'homes');
  return item.row.arrivalBlocked || atTheDoor ? 'arrivals' : LEVEL_OF_FAMILY[family];
}

/** The order the person chose, always whole: a group that is unknown is dropped and one that is missing takes its suggested place at the end. */
export function levelOrder(chosen: readonly string[] | undefined): WorkLevel[] {
  const free = WORK_LEVELS.slice(FIXED_LEVELS);
  const kept = free.filter((level) => chosen?.includes(level)).sort((a, b) => chosen!.indexOf(a) - chosen!.indexOf(b));
  return [...WORK_LEVELS.slice(0, FIXED_LEVELS), ...kept, ...free.filter((level) => !kept.includes(level))];
}

/** The items arrive in the order of their deadline, which stays the order inside a group. */
export function inOrder(items: readonly WorkItem[], order: readonly WorkLevel[], today: string): WorkItem[] {
  return items
    .map((item, index) => ({ item, index, level: order.indexOf(levelOf(item, today)) }))
    .sort((a, b) => a.level - b.level || a.index - b.index)
    .map(({ item }) => item);
}

/** How many of the twelve columns each card takes: the first the whole row, the others so that no row is left with a hole. */
export function cardSpans(count: number): number[] {
  const rest = count - 1;
  if (rest < 1) return count === 1 ? [12] : [];
  if (rest === 1) return [12, 12];
  if (rest === 2) return [12, 6, 6];
  if (rest === 5) return [12, 4, 4, 4, 6, 6];
  const rowsOfThree = [0, 1, 2, 3].find((rows) => rest >= rows * 3 && (rest - rows * 3) % 4 === 0) ?? 0;
  const small = rest - rowsOfThree * 3;
  return [12, ...Array<number>(rowsOfThree * 3).fill(4), ...Array<number>(small).fill(3)];
}

const CHECK_IN_ACTIVITIES: ReadonlySet<string> = new Set(['CheckInPending', 'CheckInArrivalFollowUp', 'CheckInLinkToSend']);

/** The automation that would take this very work off the list. */
export function automationOf({ row }: Pick<WorkItem, 'row'>): AutomationKind | null {
  if (row.stayTask === 'cleaning' || row.activityType === 'CleaningDue') return 'cleaning';
  if (row.id.startsWith('message-') || row.activityType === 'MessageToReply' || row.activityType === 'MessageToApprove') return 'replies';
  if (row.stayTask === 'alloggiati' || row.taskType === 'SendAlloggiati' || row.activityType === 'AlloggiatiDeadline') return 'alloggiati';
  if (row.stayTask === 'payment' || row.taskType === 'CollectBalance' || row.taskType === 'ReviewFailedPayment') return 'balances';
  if (row.stayTask === 'checkin' || row.taskType === 'CompleteGuestCheckIn' || CHECK_IN_ACTIVITIES.has(row.activityType ?? '')) return 'guestDocuments';
  if (row.activityType === 'OwnerDocumentExpiring') return 'ownerDocuments';
  if (row.taskType === 'RespondToRequest') return 'requests';
  return null;
}

/** What that automation would start from: the booking of the work, or the version of the document that expires. */
export function automationSubject(item: Pick<WorkItem, 'row' | 'bookingId' | 'stay'>): { subjectId?: string; subject?: string } {
  if (item.row.activityType === 'OwnerDocumentExpiring') return { subjectId: item.row.entityId, subject: item.row.sub };
  return { subjectId: item.bookingId ?? item.row.bookingId, subject: item.stay?.guestName ?? item.row.subject };
}

/** Work CasaZen already wrote about and still waits an answer for: it comes back by itself on the day the server says. */
export function isFollowed(item: WorkItem, following: readonly HostAutomationFollowUp[], today: string): boolean {
  // A refused card is a new fact: the message about the balance did not say it.
  if (item.row.taskType === 'ReviewFailedPayment') return false;
  const kind = automationOf(item);
  if (!kind || !isHostKind(kind)) return false;
  const { subjectId } = automationSubject(item);
  return following.some((entry) => entry.kind === HOST_KIND_OF[kind] && entry.subjectId === subjectId && entry.until > today);
}
