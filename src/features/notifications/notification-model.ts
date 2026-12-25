import { AlarmClock, AlertTriangle, BedDouble, Bell, CalendarCheck2, CalendarClock, CircleCheck, CircleX, ClipboardCheck, Coins, FileBadge, FileCheck, FileWarning, Gift, Globe, Landmark, LifeBuoy, LogOut, MessageSquare, ShieldAlert, ShieldCheck, Sparkles, Star, UserCheck, Wrench, type LucideIcon } from 'lucide-react';
import type { InAppNotification } from '@/api/notifications.api';
import type { AppContextKey, PermissionPredicate } from '@/config/route-manifest';
import { AGENTS_PATH, AGENTS_SETTINGS_PATH, agentFlowPath, agentRequestPath, agentRunPath, agentSitePath } from '@/features/agents/agents-paths';
import { swissLayerPath } from '@/features/compliance/swiss/swiss-layer-address';
import { ticinoLayerPath } from '@/features/compliance/ticino/ticino-layer-address';
import { closePath, defaultPeriod } from '@/features/owner-accounting/owner-accounting-model';
import { ONBOARDING_PLAN_PATH } from '@/lib/onboarding-parts';
import { arrivalActionsPath, verificationPath } from '@/lib/arrival-routes';
import { guestRequestPath } from '@/features/guest-requests/guest-request-model';
import { romeDateOf, todayInRome } from '@/lib/stay-dates';

interface NotificationKind {
  icon: LucideIcon;
  textKey: string;
  route: (entityId: string, context: AppContextKey | null, hasPermission?: PermissionPredicate, createdAt?: string) => string;
}

const BOOKINGS = '/app/short-rent/bookings';
const bookingRoute = (id: string) => `${BOOKINGS}/${encodeURIComponent(id)}`;
const bookingTab = (tab: string) => (id: string) => `${bookingRoute(id)}?tab=${tab}`;

const bookingTaxStep = (id: string, _context: AppContextKey | null, hasPermission?: PermissionPredicate) =>
  hasPermission && !hasPermission('short-rent', 'booking.write') ? bookingRoute(id) : `${bookingRoute(id)}/check-in?step=tax`;

const serviceRequestRoute = (id: string, context: AppContextKey | null) =>
  context === 'supplier' ? `/app/supplier/inbox/${encodeURIComponent(id)}` : '/app/short-rent/marketplace/mine';

const disputeNotification = (textKey: string, audience: 'host' | 'supplier' | 'staff'): NotificationKind => ({
  icon: ShieldCheck,
  textKey: `notifications.types.${textKey}`,
  route: (id, context) => {
    const key = encodeURIComponent(id);
    if (audience === 'staff') return `/app/admin/service-disputes?dispute=${key}`;
    if (audience === 'supplier') return `/app/supplier/inbox/${key}?section=dispute`;
    return context === 'long-rent' ? `/app/long-rent/service-requests/${key}` : `/app/short-rent/interventions/${key}`;
  },
});

const serviceRequest = (textKey: string): NotificationKind => ({ icon: Wrench, textKey, route: serviceRequestRoute });

// The request now belongs to another supplier, so its detail answers 404 to the one who lost it: the inbox is the only page left to open.
const SUPPLIER_INBOX_ROUTE = '/app/supplier/inbox';

/**
 * The notification of the guests of an arrival day to the cantonal authority (Ticino: E30/F02/US03/T01, NF-127; the other cantons: E31/F02/US02/T02, NF-131): the entity of the bell entry
 * is the PROPERTY (`QueuedInAppNotification.From`), never the day, so the click opens the layer of that property over the cockpit, which opens on its first day still to notify
 * (`ticinoLayerPath`, `swissLayerPath`). The cockpit asks `property.read` and `booking.read` (the day it lists also asks the guests): whoever may not open it goes to the page of the
 * property, as before the layer.
 */
const propertyLayerRoute =
  (layerPath: (propertyId: string) => string) =>
  (id: string, _context: AppContextKey | null, hasPermission?: PermissionPredicate) =>
    hasPermission && !(hasPermission('short-rent', 'property.read') && hasPermission('short-rent', 'booking.read'))
      ? `/app/short-rent/properties/${encodeURIComponent(id)}`
      : layerPath(id);

const ticinoRoute = propertyLayerRoute(ticinoLayerPath);
const swissRoute = propertyLayerRoute(swissLayerPath);

const ASSIST_QUEUE_ROUTE = '/app/admin/onboarding-assist';

/** An alarm about the agents, for the staff: the entity is the alarm, never a booking. */
export const STAFF_AGENTS_ALERT = 'staff-agents-alert';

const DOMAIN_SETTINGS_ROUTE = '/app/short-rent/settings/domain';

/**
 * The deadlines of the month-end close (`OwnerCloseDeadlines` of the server): the entity is the ORG, and the server raises each alert in the month its deadline falls in, so the period is
 * read from the day of the entry: the month before it for the F24 and the owners still open, the December of the year before for the Certificazione Unica. A toast of a live entry has
 * no date: it is today's.
 */
const ownerCloseRoute =
  (period: 'previousMonth' | 'previousYear', step?: 'tax') =>
  (_id: string, _context: AppContextKey | null, _hasPermission?: PermissionPredicate, createdAt?: string) => {
    const day = romeDateOf(createdAt) || todayInRome();
    const { year, month } = period === 'previousMonth' ? defaultPeriod(day) : { year: Number(day.slice(0, 4)) - 1, month: 12 };
    return `${closePath(year, month)}${step ? `&step=${step}` : ''}`;
  };

// Their entity is the request, never the booking.
const guestExtraRoute = (id: string) => guestRequestPath(id);

export const GUEST_EXTRA_NOTIFICATION_TYPES: readonly string[] = [
  'guest-extra-requested',
  'guest-extra-reminder',
  'guest-extra-paid',
  'guest-extra-lapsed',
  'guest-extra-expired',
];

export function isCheckinQueueType(type: string | null): boolean {
  return type === 'checkin.identity_to_verify' || type === 'checkin.incomplete_48h';
}

export function isGuestExtraType(type: string | null): boolean {
  return type !== null && GUEST_EXTRA_NOTIFICATION_TYPES.includes(type);
}

export type GuestExtraTone = 'pending' | 'paid' | 'closed';

const GUEST_EXTRA_TONES: Record<string, GuestExtraTone> = {
  'guest-extra-requested': 'pending',
  'guest-extra-reminder': 'pending',
  'guest-extra-paid': 'paid',
  'guest-extra-lapsed': 'closed',
  'guest-extra-expired': 'closed',
};

export function guestExtraTone(type: string): GuestExtraTone | null {
  return GUEST_EXTRA_TONES[type] ?? null;
}

const agentsBaseOf = (context: AppContextKey | null) => (context === 'account' ? AGENTS_SETTINGS_PATH : AGENTS_PATH);

const KINDS: Record<string, NotificationKind> = {
  'agent-question': { icon: Sparkles, textKey: 'notifications.types.agentQuestion', route: (id, context) => agentRunPath(agentsBaseOf(context), id) },
  'agent-handed-over': { icon: Sparkles, textKey: 'notifications.types.agentHandedOver', route: (id, context) => agentRunPath(agentsBaseOf(context), id) },
  'agent-flow-owner-changed': { icon: Sparkles, textKey: 'notifications.types.agentFlowOwnerChanged', route: (id, context) => agentFlowPath(agentsBaseOf(context), id) },
  'agent-change-requested': { icon: Sparkles, textKey: 'notifications.types.agentChangeRequested', route: (id, context) => agentRequestPath(agentsBaseOf(context), id) },
  'agent-portal-access': { icon: Globe, textKey: 'notifications.types.agentPortalAccess', route: (id, context) => agentSitePath(agentsBaseOf(context), id) },
  'agent-portal-access-needed': { icon: Globe, textKey: 'notifications.types.agentPortalAccessNeeded', route: (id, context) => agentSitePath(agentsBaseOf(context), id) },
  'agent-portal-stopped': { icon: Globe, textKey: 'notifications.types.agentPortalStopped', route: (id, context) => agentSitePath(agentsBaseOf(context), id) },
  'new-booking': { icon: BedDouble, textKey: 'notifications.types.newBooking', route: bookingRoute },
  'guest-stay-change-requested': { icon: CalendarClock, textKey: 'notifications.types.guestStayChange', route: bookingTab('portal') },
  'guest-stay-offer-accepted': { icon: CalendarCheck2, textKey: 'notifications.types.guestStayOfferAccepted', route: bookingTab('portal') },
  'guest-extra-requested': { icon: Gift, textKey: 'notifications.types.guestExtraRequested', route: guestExtraRoute },
  'guest-extra-reminder': { icon: AlarmClock, textKey: 'notifications.types.guestExtraReminder', route: guestExtraRoute },
  'guest-extra-paid': { icon: CircleCheck, textKey: 'notifications.types.guestExtraPaid', route: guestExtraRoute },
  'guest-extra-lapsed': { icon: CircleX, textKey: 'notifications.types.guestExtraLapsed', route: guestExtraRoute },
  'guest-extra-expired': { icon: CircleX, textKey: 'notifications.types.guestExtraExpired', route: guestExtraRoute },
  'guest-portal-request': { icon: ClipboardCheck, textKey: 'notifications.types.guestPortalRequest', route: () => '/app/short-rent/activities' },
  'guest-message': { icon: MessageSquare, textKey: 'notifications.types.guestMessage', route: bookingTab('messages') },
  'guest-checkin-completed': { icon: UserCheck, textKey: 'notifications.types.guestCheckinCompleted', route: bookingTab('guest') },
  'booking-flow-step': { icon: CalendarClock, textKey: 'notifications.types.bookingFlowStep', route: bookingRoute },
  'guest-data-missing': { icon: ClipboardCheck, textKey: 'notifications.types.guestDataMissing', route: arrivalActionsPath },
  'checkin-link-failed': { icon: AlertTriangle, textKey: 'notifications.types.checkinLinkFailed', route: bookingTab('guest') },
  'scheduled-message-issue': { icon: AlertTriangle, textKey: 'notifications.types.scheduledMessageIssue', route: bookingRoute },
  // The check-in queue alerts (flag CheckinQueue): the identity opens the booking on its step Identità, the check-in the card in the queue.
  'checkin.identity_to_verify': { icon: ShieldCheck, textKey: 'notifications.types.checkinIdentityToVerify', route: (id) => `/app/short-rent/bookings/${encodeURIComponent(id)}?step=identity` },
  'checkin.incomplete_48h': { icon: ClipboardCheck, textKey: 'notifications.types.checkinIncomplete48h', route: (id) => `/app/short-rent/check-ins?filter=awaitingGuest&task=checkin&booking=${encodeURIComponent(id)}` },
  'verification-required': { icon: ShieldCheck, textKey: 'notifications.types.verificationRequired', route: (id, _, can) => can && !can('short-rent', 'verification.decision') ? arrivalActionsPath(id) : verificationPath(id) },
  'assist-requested': { icon: LifeBuoy, textKey: 'notifications.types.assistRequested', route: () => ASSIST_QUEUE_ROUTE },
  'assist-reopened': { icon: LifeBuoy, textKey: 'notifications.types.assistReopened', route: () => ASSIST_QUEUE_ROUTE },
  'assist-verified': { icon: ShieldCheck, textKey: 'notifications.types.assistVerified', route: () => ONBOARDING_PLAN_PATH },
  'assist-declared': { icon: LifeBuoy, textKey: 'notifications.types.assistDeclared', route: () => ONBOARDING_PLAN_PATH },
  'alloggiati-deadline': { icon: CalendarClock, textKey: 'notifications.types.alloggiatiDeadline', route: bookingTab('alloggiati') },
  'alloggiati-overdue': { icon: ShieldAlert, textKey: 'notifications.types.alloggiatiOverdue', route: bookingTab('alloggiati') },
  'alloggiati-failed': { icon: AlertTriangle, textKey: 'notifications.types.alloggiatiFailed', route: bookingTab('alloggiati') },
  // E12/F01/US01/T02: a fiscal document of the booking was issued (`PushTypes.FiscalDocumentIssued`, sent to the hosts of the booking; the entity is the booking, never the document); the booking's
  // tab Pagamento holds its documents (the card of the booking), as for a document the SDI rejected. The pages that show it read it again as the push arrives (`use-notifications-realtime.ts`).
  'fiscal-document-issued': { icon: FileCheck, textKey: 'notifications.types.fiscalDocumentIssued', route: bookingTab('payment') },
  // E17/F01/US02/T03: the SDI rejected an invoice of the booking; the booking's tab Pagamento holds its documents, and the «Da fare» item "Correggi la fattura" opens the correction from the documents page.
  'fiscal-document-sdi-rejected': { icon: FileWarning, textKey: 'notifications.types.fiscalDocumentSdiRejected', route: bookingTab('payment') },
  'routine-notify-owner': { icon: Bell, textKey: 'notifications.types.routineOwner', route: bookingRoute },
  'routine-notify-staff': { icon: Bell, textKey: 'notifications.types.routineStaff', route: bookingRoute },
  'routine-notify-team': { icon: Bell, textKey: 'notifications.types.routineTeam', route: bookingRoute },
  'checkout-reminder': { icon: LogOut, textKey: 'notifications.types.checkoutReminder', route: bookingRoute },
  'tourist-tax-paid': { icon: Coins, textKey: 'notifications.types.touristTaxPaid', route: bookingTaxStep },
  'ota-stay-review': { icon: AlertTriangle, textKey: 'notifications.types.otaStayReview', route: bookingRoute },
  'ota-review-received': { icon: Star, textKey: 'notifications.types.otaReviewReceived', route: bookingRoute },
  'ota-review-action-failed': { icon: AlertTriangle, textKey: 'notifications.types.otaReviewActionFailed', route: bookingRoute },
  'service-completion-reminder': { icon: Wrench, textKey: 'notifications.types.completionReminder', route: (id) => `/app/supplier/inbox/${encodeURIComponent(id)}` },
  'service-dispute-opened': disputeNotification('disputeOpened', 'supplier'),
  'supplier-dispute-resolved': disputeNotification('disputeResolved', 'supplier'),
  'supplier-refund-issued': disputeNotification('refundIssued', 'supplier'),
  'supplier-dispute-ai-decision': disputeNotification('disputeUpdated', 'supplier'),
  'service-dispute-human-review': disputeNotification('disputeUpdated', 'supplier'),
  'service-dispute-redo-answered': disputeNotification('disputeUpdated', 'supplier'),
  'host-dispute-opened': disputeNotification('disputeOpened', 'host'),
  'service-dispute-resolved': disputeNotification('disputeResolved', 'host'),
  'service-refund-issued': disputeNotification('refundIssued', 'host'),
  'service-dispute-replied': disputeNotification('disputeUpdated', 'host'),
  'service-dispute-ai-decision': disputeNotification('disputeUpdated', 'host'),
  [STAFF_AGENTS_ALERT]: { icon: AlertTriangle, textKey: 'notifications.types.staffAgentsAlert', route: () => '/app/admin/agents' },
  'staff-dispute-opened': disputeNotification('disputeOpened', 'staff'),
  'staff-dispute-action': disputeNotification('disputeAction', 'staff'),
  'staff-dispute-resolved': disputeNotification('disputeResolved', 'staff'),
  'staff-dispute-refunded': disputeNotification('refundIssued', 'staff'),
  'service-request-created': serviceRequest('notifications.types.serviceRequestCreated'),
  'service-request-auto-accepted': serviceRequest('notifications.types.serviceRequestAutoAccepted'),
  'service-request-taken': serviceRequest('notifications.types.serviceRequestTaken'),
  'service-request-started': serviceRequest('notifications.types.serviceRequestStarted'),
  'service-request-completed': serviceRequest('notifications.types.serviceRequestCompleted'),
  'service-request-rejected': serviceRequest('notifications.types.serviceRequestRejected'),
  'service-request-paid': serviceRequest('notifications.types.serviceRequestPaid'),
  'service-request-cancelled': serviceRequest('notifications.types.serviceRequestCancelled'),
  'service-request-reminder': serviceRequest('notifications.types.serviceRequestReminder'),
  'service-request-time-proposed': serviceRequest('notifications.types.serviceRequestTimeProposed'),
  'service-request-proposal-accepted': serviceRequest('notifications.types.serviceRequestProposalAccepted'),
  'service-request-proposal-rejected': serviceRequest('notifications.types.serviceRequestProposalRejected'),
  'service-request-rescheduled': serviceRequest('notifications.types.serviceRequestRescheduled'),
  'service-request-quote-sent': serviceRequest('notifications.types.serviceRequestQuoteSent'),
  'service-request-quote-accepted': serviceRequest('notifications.types.serviceRequestQuoteAccepted'),
  'service-request-quote-rejected': serviceRequest('notifications.types.serviceRequestQuoteRejected'),
  'service-request-quote-expired': serviceRequest('notifications.types.serviceRequestQuoteExpired'),
  'service-request-day-before': serviceRequest('notifications.types.serviceRequestDayBefore'),
  'service-request-backup-invited': serviceRequest('notifications.types.serviceRequestBackupInvited'),
  'service-request-backup-active': serviceRequest('notifications.types.serviceRequestBackupActive'),
  'service-request-backup-won': serviceRequest('notifications.types.serviceRequestBackupWon'),
  'service-request-backup-closed': serviceRequest('notifications.types.serviceRequestBackupClosed'),
  'service-request-reassigned-away': { icon: Wrench, textKey: 'notifications.types.serviceRequestReassignedAway', route: () => SUPPLIER_INBOX_ROUTE },
  'service-payment-received': serviceRequest('notifications.types.servicePaymentReceived'),
  'ticino-notification-due': { icon: CalendarClock, textKey: 'notifications.types.ticinoNotificationDue', route: ticinoRoute },
  'ticino-notification-overdue': { icon: ShieldAlert, textKey: 'notifications.types.ticinoNotificationOverdue', route: ticinoRoute },
  'ticino-notification-declared': { icon: FileCheck, textKey: 'notifications.types.ticinoNotificationDeclared', route: ticinoRoute },
  'swiss-notification-due': { icon: CalendarClock, textKey: 'notifications.types.swissNotificationDue', route: swissRoute },
  'swiss-notification-overdue': { icon: ShieldAlert, textKey: 'notifications.types.swissNotificationOverdue', route: swissRoute },
  'swiss-notification-declared': { icon: FileCheck, textKey: 'notifications.types.swissNotificationDeclared', route: swissRoute },
  'domain-verified': { icon: Globe, textKey: 'notifications.types.domainVerified', route: () => DOMAIN_SETTINGS_ROUTE },
  'owner-login-ready': { icon: ShieldCheck, textKey: 'notifications.types.ownerLoginReady', route: () => DOMAIN_SETTINGS_ROUTE },
  'owner-login-failed': { icon: AlertTriangle, textKey: 'notifications.types.ownerLoginFailed', route: () => DOMAIN_SETTINGS_ROUTE },
  'owner-f24-deadline': { icon: Landmark, textKey: 'notifications.types.ownerF24Deadline', route: ownerCloseRoute('previousMonth', 'tax') },
  'owner-f24-overdue': { icon: AlarmClock, textKey: 'notifications.types.ownerF24Overdue', route: ownerCloseRoute('previousMonth', 'tax') },
  'owner-cu-deadline': { icon: FileBadge, textKey: 'notifications.types.ownerCuDeadline', route: ownerCloseRoute('previousYear', 'tax') },
  'owner-cu-overdue': { icon: AlarmClock, textKey: 'notifications.types.ownerCuOverdue', route: ownerCloseRoute('previousYear', 'tax') },
  'owner-close-reminder': { icon: CalendarCheck2, textKey: 'notifications.types.ownerCloseReminder', route: ownerCloseRoute('previousMonth') },
};

const GENERIC_KIND = { icon: Bell, textKey: 'notifications.types.generic' } as const;

export function notificationKind(type: string): { icon: LucideIcon; textKey: string } {
  return KINDS[type] ?? GENERIC_KIND;
}

export function notificationRoute(
  notification: Pick<InAppNotification, 'type' | 'entityId'> & Partial<Pick<InAppNotification, 'createdAt'>>,
  context: AppContextKey | null,
  hasPermission?: PermissionPredicate,
): string | null {
  const kind = KINDS[notification.type];
  if (!kind || !notification.entityId) return null;
  return kind.route(notification.entityId, context, hasPermission, notification.createdAt);
}

export const KNOWN_NOTIFICATION_TYPES: readonly string[] = Object.keys(KINDS);

export function badgeText(count: number): string {
  return count > 99 ? '99+' : String(count);
}
