/* eslint-disable react-refresh/only-export-components -- ACTION_ROUTE_MAP (ADR-026-R6) is declared in this file and the task that raises a "To do" of a new action appends its entry here: fast refresh falls back to a full reload of this file, nothing else. */
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { Link, generatePath } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  CalendarCheck,
  CalendarClock,
  ChartColumn,
  ClipboardList,
  Clock,
  Coins,
  FilePen,
  FileText,
  FileUser,
  House,
  HousePlus,
  IdCard,
  KeyRound,
  Landmark,
  Link2,
  ListChecks,
  LogIn,
  LogOut,
  MessageSquare,
  Plug,
  Receipt,
  Send,
  ShieldCheck,
  Sparkles,
  SprayCan,
  Unplug,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { TodoActivity } from '@/api/internal-activities.api';
import { VERIFICATIONS_PATH } from '@/lib/arrival-routes';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getManifestEntry, hasEntryPermission, type PermissionPredicate } from '@/config/route-manifest';
import type { BookingTab } from '@/features/bookings/lib/booking-tabs';
import { CONNECTION_HEALTH_SECTION, POLICE_CREDENTIALS_SECTION } from '@/features/compliance/lib/connection-health-model';
import { COMPLIANCE_COCKPIT_PATH, ticinoLayerPath } from '@/features/compliance/ticino/ticino-layer-address';
import { OWNER_STAY_PARAM } from '@/features/owners/owner-stay-address';
import { TAX_RATE_PARAM } from '@/features/properties/lib/tax-rate-address';
import { guideOfActivity, withGuide, type GuideKey } from '@/features/guided-path/guides';
import { CLEANING_VAT_PARAM, CLEANING_VAT_PERMISSION } from '@/features/owner-accounting/cleaning-vat-model';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import { messageThreadPath } from '@/lib/message-hub-routes';
import { cn } from '@/lib/utils';
import { describeTodo, dayOf, identityAwaitsGuest, monthOf } from './lib/todo-model';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

export type TodoRouteTarget = 'entity' | 'property' | 'thread';

export interface TodoRoute {
  path: string;
  target?: TodoRouteTarget;
  idParam?: string;
  entityType?: string;
  tab?: BookingTab;
  search?: Readonly<Record<string, string>>;
  propertyParam?: string;
  /**
   * The kinds of entity an item must be about for this route to apply: several kinds of item share one action (`ResumeWizard` is the wizard of a
   * property and every step of the activation with Octorate), and each opens its own page. An item of another kind skips the route.
   */
  onlyFor?: readonly string[];
  entityParam?: string;
  /** The month in the kind of entity of the item (`PropertyPeriod:2026-11`); an item without one opens the page without it. */
  monthParam?: string;
  /** A page where the thing is only seen: its button says «Apri» and never names an action the page does not offer. */
  view?: true;
  /**
   * The permissions the person needs besides the ones of the page (`requiredPermissions` of its entry), in the area of the page: a page can be read by who cannot do what its item asks (the page of an intervention is read with
   * `property.read`, the question of the VAT of a cleaning is answered with `property.write`), and the button is offered only to who can do it. Without them in the predicate of the person the route is skipped.
   */
  permissions?: readonly string[];
  threadKind?: 'ota' | 'direct';
  /** The layer over the page, opened on the property and the day of the item (`PropertyDay:2026-11-29`). */
  layer?: 'ticino';
}

export interface TodoActionTarget {
  route: TodoRoute;
  fallback?: TodoRoute | readonly TodoRoute[];
}

const BOOKING = 'Booking';

const SERVICE_REQUEST = 'ServiceRequest';

const OTA_THREAD = 'OtaMessageThread';

const PANEL_STEP = 'OnboardingPanelStep';
const ONBOARDING_PART = 'OnboardingPart';
const ASSIST_REQUEST = 'OnboardingAssistRequest';
const ONBOARDING_FLOW = 'OnboardingFlow';

const FISCAL_DOCUMENT = 'FiscalDocument';
const FISCAL_DOCUMENT_PAYMENT = 'FiscalDocumentPayment';

const APPROVAL_ITEM = 'ApprovalQueueItem';

const MARKETPLACE_ACTIVATION = 'MarketplaceActivation';

const CHANNEL_WIZARD = '/app/short-rent/integrations/channel-manager';

const OWNER_STATEMENT_VERSION = 'OwnerStatementVersion';
const OWNER_STAY = 'OwnerStay';

/**
 * Where the "Do now" button of an item leads, by the `action` the server sends (ADR-026-R6): the single registry of the app. The task that
 * raises a "To do" of a new action adds its entry here (and its `ActivityAction` member in the backend), and the screen that opens it
 * adds its route to the ROUTE_MANIFEST if it does not exist: `__tests__/action-routes.test.ts` fails when an entry does not resolve to a page of the manifest.
 *
 * The addresses of the sketch of ADR-026 (`/check-in`, `/compliance/verification`, `/listings/{id}`, `/messages/{id}`, `/settings/channels`)
 * are not pages of the app: each action opens the nearest page that exists today, and the task that builds the screen it should open
 * replaces the entry:
 * - `StartCheckIn`: the host wizard "Guest check-in" of the booking (`/check-in`, E03/F01/US04/T02), or, for who may not write the booking,
 *   the tab Documenti of the booking, where the online check-in of the guests is sent and followed;
 * - `VerifyIdentity`: the queue of the verifications, or the same tab for who may not decide them;
 * - `UploadAlloggiatiProof`: the Alloggiati section of the booking; `UploadIstatProof`: the archive of the proofs with the upload open on the property and the month (`upload=1`);
 * - `FixListingError`: the wizard «Aggiungi immobile» of the property named by the item, at the step of the channels where the state of each
 *   channel and what to fix are told (E02/F03/US01/T04); for who may not write the properties the page of the property, and the channels
 *   when the item names none;
 * - `ReplyToMessage`: the conversation in the hub of messages (E05/F05/US04), `/messages/ota:{id}` for an item about a thread of a channel (`OtaMessageThread`) and
 *   `/messages/direct:{id}` for an item about the booking of a direct conversation; `ApproveAiDraft`: the queue of the approvals with that item first (`?item=`), or the tab Messaggi of the booking;
 * - `ResumeWizard`: the activation of the property, the wizard that is resumed by property, and the steps of the activation of CasaZen with Octorate
 *   (epic E10), told apart by the entity (`onlyFor`): a guided step of the panel opens its own page (it finds its kind from the id of the step), a
 *   part put off or left half way, and a «Fallo per me» request, open the plan (their items know the id of a stored row, not the part). The flow to
 *   complete opens the summary of the activation (its item knows a derived id, not the flow, so the table opens on all the flows);
 * - `CopyCheckInLink`: the tab Documenti of the booking (`?tab=guest`), where the panel of the check-in link says where the link stands and has «Copia link» (E23/F01, NF-122);
 * - `FixScheduledMessage`: the scheduled messages of the booking (`focus=scheduled`: next to the conversation, or in the first tab), with what a blocked one waits for and «Modifica», «Salta» and «Invia ora» (E05/F07, NF-71).
 *
 * A route filled with the id of the entity (`target: 'entity'`) names the kind of entity the item must be about (`entityType`, `Booking`
 * for the page of a booking): `ApproveAiDraft` may be about a queue item, whose id is not a booking's, so such an item gets no booking address from it (the button is left
 * out and the row leads to the list). A conversation is opened through its key (`target: 'thread'`), which the kind of entity tells apart.
 */
export const ACTION_ROUTE_MAP = {
  ReviewImportedProperty: {
    route: { path: '/app/short-rent/activation', propertyParam: 'propertyId', onlyFor: ['PropertyImportReview'] },
  },
  ReviewBooking: {
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING },
  },
  StartCheckIn: {
    route: { path: '/app/short-rent/bookings/:id/check-in', target: 'entity', entityType: BOOKING },
    fallback: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'guest', view: true },
  },
  CompleteCheckOut: {
    route: { path: '/app/short-rent/bookings/:id/checkout', target: 'entity', entityType: BOOKING },
    fallback: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, view: true },
  },
  VerifyIdentity: {
    route: { path: VERIFICATIONS_PATH, onlyFor: [BOOKING], entityParam: 'booking' },
    fallback: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'guest', view: true },
  },
  UploadAlloggiatiProof: {
    // What is missing is the communication, not its receipt: the receipt of a communication already made has its own type below.
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'alloggiati', permissions: ['alloggiati.submit'] },
    fallback: [
      { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'alloggiati', view: true },
      { path: '/app/short-rent/alloggiati', view: true },
    ],
  },
  UploadIstatProof: {
    route: {
      path: '/app/short-rent/compliance/istat',
      propertyParam: 'property',
      monthParam: 'period',
      search: { upload: '1' },
      permissions: ['alloggiati.submit'],
    },
    fallback: { path: '/app/short-rent/compliance', view: true },
  },
  CheckIstat: {
    route: { path: '/app/short-rent/compliance/istat', propertyParam: 'property', monthParam: 'period' },
    fallback: { path: '/app/short-rent/compliance', view: true },
  },
  FixListingError: {
    route: { path: '/app/short-rent/properties/create', propertyParam: 'propertyId', search: { step: 'channels' } },
    fallback: [{ path: '/app/short-rent/properties/:id', target: 'property', view: true }, { path: '/app/short-rent/channels', view: true }],
  },
  ReplyToMessage: {
    route: { path: '/app/short-rent/messages/:threadKey', target: 'thread', entityType: OTA_THREAD, threadKind: 'ota' },
    fallback: { path: '/app/short-rent/messages/:threadKey', target: 'thread', entityType: BOOKING, threadKind: 'direct' },
  },
  ApproveAiDraft: {
    route: { path: '/app/short-rent/approval-queue', onlyFor: [APPROVAL_ITEM], entityParam: 'item' },
    fallback: [
      { path: '/app/short-rent/approval-queue' },
      { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'messages', view: true },
    ],
  },
  ResumeWizard: {
    route: { path: '/app/short-rent/onboarding/panel', onlyFor: [PANEL_STEP], entityParam: 'step' },
    fallback: [
      { path: '/app/short-rent/onboarding', onlyFor: [ONBOARDING_PART, ASSIST_REQUEST] },
      { path: '/app/short-rent/onboarding/summary', onlyFor: [ONBOARDING_FLOW] },
      { path: '/app/short-rent/marketplace/mine', onlyFor: [MARKETPLACE_ACTIVATION] },
      { path: '/app/short-rent/properties/:id/activation', target: 'property' },
    ],
  },
  CheckImportedListing: {
    route: { path: '/app/short-rent/properties/create', propertyParam: 'propertyId', onlyFor: ['Property'] },
    fallback: { path: '/app/short-rent/properties/:id', target: 'property', view: true },
  },
  ReconnectChannel: {
    route: { path: CHANNEL_WIZARD, search: { step: 'consent' } },
    fallback: { path: '/app/short-rent/channels', view: true },
  },
  ConfirmChannelMapping: {
    route: { path: CHANNEL_WIZARD, search: { step: 'mapping' } },
  },
  // A fiscal document of the channel manager the SDI rejected or that is still to collect (E06/F03/US02/T01, `ActivityAction` 30): that document, open in the page of the documents; an item about a booking
  // opens the documents of that booking.
  // An item about an owner (`PropertyOwner`, E17/F01/US01/T02: the owner who issues the documents of its stays has no issuer profile that can issue) opens the step «Proprietari che emettono» of the wizard
  // «Fatturazione» (E17/F03/US01/T01), where the profile is made and completed; for who may open neither, the fiscal page.
  ReviewFiscalDocument: {
    route: { path: '/app/short-rent/fiscal/setup', onlyFor: ['PropertyOwner'], search: { step: 'owner-issuers' } },
    fallback: [
      { path: '/app/short-rent/fiscal/documents', onlyFor: [FISCAL_DOCUMENT, FISCAL_DOCUMENT_PAYMENT], entityParam: 'document' },
      { path: '/app/short-rent/fiscal/documents', onlyFor: [BOOKING], entityParam: 'bookingId' },
      { path: '/app/short-rent/fiscal', view: true },
    ],
  },
  // The SDI rejected an electronic invoice of CasaZen (E17/F01/US02/T03, `ActivityAction` 31): the guided correction of the document, in the page of the documents, on the document the item is about
  // (`?document=<id>&step=correct`: the page opens its detail at the step of the correction and never leaves it). The item names the document and a code, never a word of it: the reason in plain words is read from
  // the SDI state of the document. For who may not open the documents page, the fiscal page of the host.
  CorrectInvoice: {
    route: { path: '/app/short-rent/fiscal/documents', onlyFor: [FISCAL_DOCUMENT], entityParam: 'document', search: { step: 'correct' } },
    fallback: { path: '/app/short-rent/fiscal', view: true },
  },
  // A self-billed invoice (TD17) waits for the agency (FIX/BE-TD17-ALERTS, `ActivityAction` 32): one the SDI rejected (`SelfBillingRejected`, about the document) or the drafts of a month to check and issue
  // (`SelfBillingDraftsToReview`, about the month): the page of the self-billed invoices of the account. The address names the document, or the month. It is the page
  // of the organization billing administrator (`orgBillingAdmin`, no other permission: the owner and the administrators hold `agency.invoice.manage`, the permission the server asks to list these items), and it has no
  // read-only twin: whoever is not one is offered no button.
  ReviewSelfBilling: {
    route: { path: '/app/account/self-billing', onlyFor: [FISCAL_DOCUMENT], entityParam: 'document' },
    fallback: { path: '/app/account/self-billing', monthParam: 'period' },
  },
  // The actions the traffic light of the cockpit raises (E03/F02/US01/T03, NF-52): the feeder opens a "To do" for each red or yellow item, with the
  // action of the cockpit. They lead where the cockpit leads (`COMPLIANCE_ACTION_TARGETS` of `lib/compliance-routes.ts`), so the «Adesso» block of the
  // Home and the page of the adempimenti end in the same place. `UploadIstatProof` and `VerifyIdentity` above were there before it.
  // - `SendAlloggiatiManually`: the Alloggiati section of the booking (the item is about the stay);
  // - `ActivateOctorateSend`: the wizard that activates the send of the property (E03/F01/US02/T02, `?property=<id>`: the police send is the property's), or, for who may not
  //   change the sender, the page of the property on the section of its connection health;
  // - `EnterMunicipalityTaxRate`: the page of the property with the rate of its municipality open (`?taxRate=1`), since the item names no stay whose check-in could ask it;
  // - `RenewPoliceCredentials`: the credentials in the page of the property, or the Alloggiati dashboard for who may not open it;
  // - `DeclareTouristTax`: the archive of the proofs, with the upload open on the tax declaration of the property (the month is in the entity type of the item,
  //   `PropertyPeriod:yyyy-MM`; the archive reads `kind`, `property` and `period` from the address).
  SendAlloggiatiManually: {
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'alloggiati', permissions: ['booking.write'] },
    fallback: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'alloggiati', view: true },
  },
  ActivateOctorateSend: {
    route: { path: '/app/short-rent/compliance/sender', propertyParam: 'property' },
    fallback: { path: '/app/short-rent/properties/:id', target: 'property', search: { section: CONNECTION_HEALTH_SECTION }, view: true },
  },
  RenewPoliceCredentials: {
    route: { path: '/app/short-rent/properties/:id', target: 'property', search: { tab: 'documents', section: POLICE_CREDENTIALS_SECTION }, permissions: ['property.write'] },
    fallback: [
      { path: '/app/short-rent/properties/:id', target: 'property', search: { tab: 'documents', section: POLICE_CREDENTIALS_SECTION }, view: true },
      { path: '/app/short-rent/alloggiati', view: true },
    ],
  },
  DeclareTouristTax: {
    route: {
      path: '/app/short-rent/alloggiati/reports',
      propertyParam: 'property',
      monthParam: 'period',
      search: { kind: 'TouristTaxDeclaration', upload: '1' },
      permissions: ['alloggiati.submit', 'payment.read', 'payment.write'],
    },
    fallback: { path: '/app/short-rent/alloggiati/reports', propertyParam: 'property', monthParam: 'period', search: { kind: 'TouristTaxDeclaration' }, view: true },
  },
  CopyCheckInLink: {
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'guest' },
  },
  FixScheduledMessage: {
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'messages', search: { focus: 'scheduled' }, permissions: ['booking.write'] },
    fallback: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'messages', search: { focus: 'scheduled' }, view: true },
  },
  // The owner could not be told by e-mail that a statement was published (E13/F01/US02/T02, `ActivityAction` 50, type `OwnerStatementNoticeFailed`): the statement of that version, in the Amministrazione
  // (`/app/account/owner-close/versions/:versionId`), where the agency sees what the owner was to be told and tells the owner by hand. The item is about the version of the statement (`OwnerStatementVersion`),
  // never a booking. The page is the one of the organization administrator (`orgBillingAdmin`, on the agency plan): anyone else gets no button, and no other page stands in for it.
  ReviewOwnerStay: {
    route: { path: '/app/account/owners', onlyFor: [OWNER_STAY], entityParam: OWNER_STAY_PARAM },
  },
  NotifyTicinoPolice: {
    route: { path: COMPLIANCE_COCKPIT_PATH, layer: 'ticino', permissions: ['alloggiati.submit'] },
    fallback: { path: COMPLIANCE_COCKPIT_PATH, layer: 'ticino', view: true },
  },
  EnterMunicipalityTaxRate: {
    route: { path: '/app/short-rent/properties/:id', target: 'property', search: { [TAX_RATE_PARAM]: '1' }, permissions: ['property.write'] },
  },
  ReviewOwnerStatement: {
    route: { path: '/app/account/owner-close/versions/:versionId', target: 'entity', entityType: OWNER_STATEMENT_VERSION, idParam: 'versionId' },
  },
  // A flow only prepares the payment of a supplier: the person pays, on the page of the intervention.
  PaySupplier: {
    route: { path: '/app/short-rent/interventions/:id', target: 'entity', entityType: SERVICE_REQUEST, permissions: ['servicerequest.write'] },
    fallback: { path: '/app/short-rent/interventions/:id', target: 'entity', entityType: SERVICE_REQUEST, view: true },
  },
  // A cleaning recharged to an owner at its cost whose VAT nobody stated (FIX/FE-CLEANING-VAT-QUESTION, backend FIX/BE-CLEANING-VAT, `ActivityAction` 140, type `CleaningVatToState`): the item is about the cleaning request
  // (`ServiceRequest`), and «Fallo ora» opens the page of that request in the interventions with the question «La ditta di pulizie ha applicato l'IVA su questa fattura?» over it (`?cleaningVat=<request>`, the pattern of
  // `?decision=<booking>`). The page is read with `property.read` and the question is answered with `property.write` (what the endpoint asks): the button is for who may answer, and no other page stands in for it.
  // The items raised before that action existed (`ReviewBooking`, type `CleaningVatToState`) keep the button of their own action.
  StateCleaningVat: {
    route: {
      path: '/app/short-rent/interventions/:id',
      target: 'entity',
      entityType: SERVICE_REQUEST,
      entityParam: CLEANING_VAT_PARAM,
      permissions: [CLEANING_VAT_PERMISSION],
    },
  },
} satisfies Record<string, TodoActionTarget>;

/**
 * Where "Do now" leads for a kind of item (`activityType`) that has a page of its own though it shares its action with others: it wins over the entry of the action, which stays its
 * fallback for who cannot open it.
 * - `TouristTaxRefundDue` (E25/F01/US01/T01, action `ReviewBooking`): the tax step of the check-in wizard of the booking, where the collection and the amount to give back to the guest are
 *   told (the page of the booking tells neither); for who may not write the booking, the page of the booking.
 * - `CompanyTenantDecision` (E18/F02/US01/T01, action `ReviewBooking`): the page of the withholding with the dialog of the decision about the stay open on it (`?decision=<booking>`), where the two readings of the
 *   rule are told and the regime is recorded (the page of the booking decides nothing); for an item that names no booking, the page of the booking is the fallback of its action.
 * - `BookingOverlap`: the planner on the booking; `BookingSyncConflict`: the change of the booking, where the two versions are compared; `CleaningDateChanged`: the interventions of the booking;
 *   `BookingSpecialRequest`: the request on the page of the booking.
 */
const ROUTE_MAP_BY_TYPE = {
  ReceiptToRetrieve: {
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'alloggiati', search: { upload: '1' }, permissions: ['alloggiati.submit'] },
  },
  ReceiptToCheck: {
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'alloggiati' },
  },
  IntegrationError: {
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'alloggiati' },
  },
  GuestDataCopyRequested: {
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, search: { focus: 'privacy' }, permissions: ['guest.read'] },
  },
  GuestDataErasureRequested: {
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, search: { focus: 'privacy' }, permissions: ['guest.read'] },
  },
  BookingOverlap: {
    route: { path: '/app/short-rent/bookings/calendar', onlyFor: [BOOKING], entityParam: 'focus', search: { view: 'timeline' } },
  },
  BookingSyncConflict: {
    route: { path: '/app/short-rent/bookings/:id/edit', target: 'entity', entityType: BOOKING },
  },
  CleaningDateChanged: {
    route: { path: '/app/short-rent/interventions', onlyFor: [BOOKING], entityParam: 'bookingId' },
  },
  BookingSpecialRequest: {
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, search: { focus: 'requests' } },
  },
  CheckInArrivalFollowUp: {
    route: { path: '/app/short-rent/bookings/:id', target: 'entity', entityType: BOOKING, tab: 'guest', search: { focus: 'arrival' } },
  },
  GuestInvoiceCorrectionRequested: {
    route: { path: '/app/short-rent/fiscal/documents', onlyFor: [FISCAL_DOCUMENT], entityParam: 'document' },
    fallback: { path: '/app/short-rent/fiscal', view: true },
  },
  TouristTaxRefundDue: {
    route: { path: '/app/short-rent/bookings/:id/check-in', target: 'entity', entityType: BOOKING, search: { step: 'tax' } },
  },
  CompanyTenantDecision: {
    route: { path: '/app/account/withholding', onlyFor: [BOOKING], entityParam: 'decision' },
  },
} satisfies Record<string, TodoActionTarget>;

export type TodoAction = keyof typeof ACTION_ROUTE_MAP;

const ACTION_ICONS: Record<TodoAction, LucideIcon> = {
  ReviewImportedProperty: HousePlus,
  ReviewBooking: CalendarCheck,
  StartCheckIn: LogIn,
  CompleteCheckOut: LogOut,
  VerifyIdentity: IdCard,
  UploadAlloggiatiProof: ShieldCheck,
  UploadIstatProof: ChartColumn,
  CheckIstat: ChartColumn,
  FixListingError: Wrench,
  ReplyToMessage: MessageSquare,
  ApproveAiDraft: Sparkles,
  ResumeWizard: ListChecks,
  CheckImportedListing: House,
  ReconnectChannel: Unplug,
  ConfirmChannelMapping: Link2,
  ReviewFiscalDocument: FileText,
  CorrectInvoice: FilePen,
  ReviewSelfBilling: Receipt,
  SendAlloggiatiManually: Send,
  ActivateOctorateSend: Plug,
  RenewPoliceCredentials: KeyRound,
  DeclareTouristTax: Landmark,
  CopyCheckInLink: Link2,
  FixScheduledMessage: CalendarClock,
  ReviewOwnerStatement: FileUser,
  ReviewOwnerStay: CalendarCheck,
  EnterMunicipalityTaxRate: Landmark,
  NotifyTicinoPolice: Send,
  PaySupplier: Coins,
  StateCleaningVat: SprayCan,
};

const NO_ID = '00000000-0000-0000-0000-000000000000';

type TodoRouteSubject = Pick<TodoActivity, 'action' | 'entityType' | 'entityId' | 'propertyId'> & Partial<Pick<TodoActivity, 'activityType' | 'reason'>>;

function usable(id: string | null | undefined): id is string {
  return Boolean(id) && id !== NO_ID;
}

function propertyOf(activity: TodoRouteSubject): string | null {
  if (usable(activity.propertyId)) return activity.propertyId;
  return activity.entityType === 'Property' && usable(activity.entityId) ? activity.entityId : null;
}

function entityOf(route: TodoRoute, activity: TodoRouteSubject): string | null {
  if (route.entityType !== undefined && activity.entityType !== route.entityType) return null;
  return usable(activity.entityId) ? activity.entityId : null;
}

function buildRoute(route: TodoRoute, activity: TodoRouteSubject, hasPermission?: PermissionPredicate): string | null {
  if (route.onlyFor && !route.onlyFor.includes(activity.entityType)) return null;
  const entry = getManifestEntry(route.path);
  if (!entry) return null;
  if (hasPermission && !hasEntryPermission(entry, hasPermission)) return null;
  if (hasPermission && route.permissions?.some((permission) => !hasPermission(entry.context, permission))) return null;

  if (route.layer === 'ticino') {
    const id = propertyOf(activity);
    const day = dayOf(activity.entityType);
    return id && day ? ticinoLayerPath(id, day) : null;
  }

  let path = entry.path;
  if (route.target === 'thread') {
    const id = entityOf(route, activity);
    if (!id || !route.threadKind) return null;
    path = messageThreadPath(`${route.threadKind}:${id}`);
  } else if (route.target) {
    const id = route.target === 'property' ? propertyOf(activity) : entityOf(route, activity);
    if (!id) return null;
    path = generatePath(entry.path, { [route.idParam ?? 'id']: id });
  }

  const query = new URLSearchParams();
  if (route.propertyParam) {
    const id = propertyOf(activity);
    if (!id) return null;
    query.set(route.propertyParam, id);
  }
  if (route.entityParam) {
    if (!usable(activity.entityId)) return null;
    query.set(route.entityParam, activity.entityId);
  }
  const month = route.monthParam ? monthOf(activity.entityType) : null;
  if (route.monthParam && month) query.set(route.monthParam, month);
  if (route.tab && route.tab !== 'details') query.set('tab', route.tab);
  for (const [name, value] of Object.entries(route.search ?? {})) query.set(name, value);
  const search = query.toString();
  return search ? `${path}?${search}` : path;
}

/**
 * The address "Do now" opens for an item, or `null` when there is none to offer: an action unknown to this version of the app, an item
 * that lacks the id its page needs (or is about another kind of entity than the page's), or a person who can open neither the page nor
 * its read-only fallback. The button is then left out, and never sends the person to a page that answers "no access".
 */
export function todoActionRoute(activity: TodoRouteSubject, hasPermission?: PermissionPredicate): string | null {
  return todoActionLink(activity, hasPermission)?.to ?? null;
}

interface TodoActionLink {
  to: string;
  labelKey: string;
  /** What the person does on that page, where they can do it: the page is opened with it (`withGuide`), and points at the control. */
  guide?: GuideKey;
}

/** The address of `todoActionRoute` with the words of its button: the name of the action, or «Apri» where the thing is only seen. */
export function todoActionLink(activity: TodoRouteSubject, hasPermission?: PermissionPredicate): TodoActionLink | null {
  if (needsArrivalActions(activity)) {
    const to = buildRoute(ROUTE_MAP_BY_TYPE.CheckInArrivalFollowUp.route, activity, hasPermission);
    return to ? { to, labelKey: 'checkInFollowUp.manageAccess', guide: 'checkin' } : null;
  }
  const ofItsType: TodoActionTarget | undefined =
    activity.activityType !== undefined && Object.hasOwn(ROUTE_MAP_BY_TYPE, activity.activityType)
      ? ROUTE_MAP_BY_TYPE[activity.activityType as keyof typeof ROUTE_MAP_BY_TYPE]
      : undefined;
  const ofItsAction: TodoActionTarget | undefined = Object.hasOwn(ACTION_ROUTE_MAP, activity.action) ? ACTION_ROUTE_MAP[activity.action as TodoAction] : undefined;
  for (const target of [ofItsType, ofItsAction]) {
    if (!target) continue;
    const fallbacks = target.fallback === undefined ? [] : Array.isArray(target.fallback) ? target.fallback : [target.fallback as TodoRoute];
    for (const route of [target.route, ...fallbacks]) {
      const address = buildRoute(route, activity, hasPermission);
      if (!address) continue;
      if (route.view) return { to: address, labelKey: 'dashboard.todo.open' };
      return { to: address, labelKey: labelKeyOf(activity, target === ofItsType), guide: guideOfActivity(activity) };
    }
  }
  return null;
}

// Types with words of their own, though the page is the one of their action.
const LABELLED_TYPES: ReadonlySet<string> = new Set([...Object.keys(ROUTE_MAP_BY_TYPE), 'CleaningDue', 'RoutineTask']);

function labelKeyOf(activity: TodoRouteSubject, ownPage: boolean): string {
  const type = activity.activityType;
  const named = type !== undefined && LABELLED_TYPES.has(type) && (ownPage || !Object.hasOwn(ROUTE_MAP_BY_TYPE, type));
  return `activity.todo.cta.${named ? type : activity.action}`;
}

function needsArrivalActions(activity: TodoRouteSubject) {
  return identityAwaitsGuest(activity)
    || (activity.activityType === 'CheckInPending' && activity.action === 'StartCheckIn');
}

interface TodoActivityCardProps {
  activity: TodoActivity;
  propertyNames: ReadonlyMap<string, string>;
  /** The photos of each property by its id: an item about a property shows its cover. */
  propertyPhotos?: ReadonlyMap<string, readonly string[]>;
  /**
   * Decides what the person may do. Whether they may open the page "Do now" leads to (without it the button is always offered), and
   * whether they may mark the item as done, which asks the permission to write the properties of Affitti brevi (without it there is no
   * such button: what cannot be checked is not offered).
   */
  hasPermission?: PermissionPredicate;
  primary?: boolean;
}

export function TodoActivityCard({ activity, propertyNames, propertyPhotos, hasPermission, primary = false }: TodoActivityCardProps) {
  const { t, i18n } = useTranslation();
  const { aiAccess, sdiAccess } = useFeatureFlags();
  const { pathOf } = useMovedPagePath();
  if (aiAccess === false && activity.action === 'ApproveAiDraft') return null;
  if (sdiAccess === false && activity.action === 'CorrectInvoice') return null;
  const text = describeTodo(activity, { t, exists: (key) => i18n.exists(key), locale: i18n.language, propertyNames });
  const link = todoActionLink(activity, hasPermission);
  const route = link && withGuide(pathOf(link.to), link.guide);
  const arrivalFollowUp = activity.activityType === 'CheckInArrivalFollowUp' || needsArrivalActions(activity);
  const actionLabel = arrivalFollowUp ? t('checkInFollowUp.manageAccess')
    : route?.startsWith(VERIFICATIONS_PATH) ? t('checkInFollowUp.openReview')
      : link && activity.action === 'PaySupplier' ? t(link.labelKey) : null;
  const Icon = Object.hasOwn(ACTION_ICONS, activity.action) ? ACTION_ICONS[activity.action as TodoAction] : ClipboardList;
  const cover = activity.propertyId && propertyPhotos ? (propertyPhotos.get(activity.propertyId) ?? []) : null;

  return (
    <li
      data-testid="todo-activity"
      data-urgency={text.urgency}
      data-action={activity.action}
      className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto]"
    >
      <div className="col-start-1 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden="true" className="cz-icon-tile bg-primary-soft text-primary-text [--cz-icon-size:1.125rem] [--cz-icon-tile-size:2.25rem]" data-testid="todo-icon">
            <Icon strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h2 className="break-words text-base font-semibold" data-testid="todo-title">
              {text.title}
            </h2>
            <div className={cn('break-words text-sm text-foreground/70', cover && 'flex items-center gap-1.5')} data-testid="todo-object">
              {cover ? <PropertyThumb photoUrls={cover} className="h-5 w-7 rounded [&_svg]:size-3" /> : null}
              <span className="min-w-0">{text.object}</span>
            </div>
          </div>
        </div>
        {text.urgency === 'High' ? (
          <Badge variant="destructive" className="gap-1" data-testid="todo-urgency">
            <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
            {text.urgencyLabel}
          </Badge>
        ) : null}
      </div>

      {text.deadline ? (
        <p
          className={cn('col-start-1 flex items-center gap-1.5 text-sm', text.deadline.overdue ? 'font-medium text-danger-foreground' : 'text-foreground/70')}
          data-testid="todo-deadline"
          data-overdue={text.deadline.overdue || undefined}
        >
          <Clock aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 break-words">{text.deadline.text}</span>
        </p>
      ) : null}

      {text.why ? (
        <p className="col-start-1 break-words text-sm" data-testid="todo-why">
          {text.why}
        </p>
      ) : null}

      {route ? (
        <div className="sm:col-start-2 sm:row-start-1 sm:row-span-3 sm:self-center">
          <Button asChild size="sm" variant={primary ? 'default' : 'outline'} className="min-h-11 md:min-h-0">
            <Link to={route} aria-label={actionLabel ? undefined : t('activity.todo.actions.doNowFor', { title: text.title })} data-testid="todo-do-now">
              {actionLabel ?? t('activity.todo.actions.doNow')}
            </Link>
          </Button>
        </div>
      ) : null}

    </li>
  );
}
