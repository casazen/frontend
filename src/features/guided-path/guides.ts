export const GUIDE_PARAM = 'guide';

interface Guide {
  /** The `data-guide` of the part of the page where the work is done; more than one, in order of preference. */
  marker: string;
  /** The work is done in a dialog that the address opens: once it is open there is nothing to point at behind it. */
  dialog?: true;
  /** The person decides between answers: the place is shown, and no answer is suggested. */
  decision?: true;
  /** Another way to close the same work, on the same page. */
  other?: { key: string; search: Readonly<Record<string, string>> };
}

/**
 * One entry for each kind of work the Cruscotto and «Da fare» send to a page: the words are `guidedPath.step.<key>` (`title`, which is also the title of
 * the line in the Cruscotto, and `body`, what to do on the page), the place is the `data-guide` marker of the control.
 */
export const GUIDES = {
  receipt: { marker: 'receipt', dialog: true },
  receiptCheck: { marker: 'alloggiati', decision: true },
  alloggiati: { marker: 'alloggiati', other: { key: 'haveReceipt', search: { upload: '1', guide: 'receipt' } } },
  alloggiatiFix: { marker: 'alloggiati' },
  channelStay: { marker: 'alloggiati' },
  checkin: { marker: 'checkin' },
  checkinLink: { marker: 'checkin' },
  checkout: { marker: 'wizard' },
  propertyReady: { marker: 'wizard' },
  cleaning: { marker: 'wizard' },
  identity: { marker: 'identity', decision: true },
  istat: { marker: 'proof-upload', dialog: true },
  istatCheck: { marker: 'istat-days istat-month', decision: true },
  touristTax: { marker: 'proof-upload', dialog: true },
  taxRate: { marker: 'tax-rate', dialog: true },
  taxRefund: { marker: 'wizard' },
  listingFix: { marker: 'wizard' },
  listingCheck: { marker: 'wizard' },
  importedProperty: { marker: 'imported-property' },
  activation: { marker: 'activation' },
  cin: { marker: 'activation' },
  resume: { marker: 'resume' },
  channelConsent: { marker: 'wizard' },
  channelMapping: { marker: 'wizard' },
  ical: { marker: 'ical' },
  reply: { marker: 'reply' },
  approve: { marker: 'approve', decision: true },
  scheduledMessage: { marker: 'scheduled-messages' },
  overlap: { marker: 'overlap planner' },
  syncConflict: { marker: 'sync-conflict', decision: true },
  cleaningAssign: { marker: 'wizard interventions' },
  cleaningDate: { marker: 'interventions' },
  intervention: { marker: 'intervention', decision: true },
  cleaningVat: { marker: 'intervention', dialog: true, decision: true },
  bookingRequest: { marker: 'booking-next', decision: true },
  specialRequest: { marker: 'special-request', decision: true },
  routine: { marker: 'booking-next', decision: true },
  payment: { marker: 'payment' },
  balance: { marker: 'payment', dialog: true },
  fiscalDocument: { marker: 'fiscal-document' },
  ownerIssuer: { marker: 'wizard' },
  selfBilling: { marker: 'self-billing' },
  invoiceCorrect: { marker: 'fiscal-document' },
  authorityNotice: { marker: 'authority-notice', dialog: true },
  policeSender: { marker: 'wizard' },
  policeCredentials: { marker: 'police-credentials' },
  ownerStatement: { marker: 'owner-statement' },
  ownerStay: { marker: 'owner-stay', dialog: true, decision: true },
  tenantDecision: { marker: 'tenant-decision', dialog: true, decision: true },
  privacyCopy: { marker: 'guest-privacy guest-privacy-actions', decision: true },
  privacyErasure: { marker: 'guest-privacy guest-privacy-actions', decision: true },
} as const satisfies Record<string, Guide>;

export type GuideKey = keyof typeof GUIDES;

export function guideOf(value: string | null): GuideKey | null {
  return value !== null && Object.hasOwn(GUIDES, value) ? (value as GuideKey) : null;
}

export function guideTitleKey(key: GuideKey): string {
  return `guidedPath.step.${key}.title`;
}

export function withGuide(path: string, key: GuideKey | undefined): string {
  if (!key) return path;
  const [address, hash] = path.split('#');
  const [pathname, search] = address.split('?');
  const params = new URLSearchParams(search);
  params.set(GUIDE_PARAM, key);
  return `${pathname}?${params}${hash ? `#${hash}` : ''}`;
}

const FAILED_SEND: ReadonlySet<string> = new Set(['alloggiati_failed', 'credentials_refused']);

const BY_TYPE: Readonly<Record<string, GuideKey>> = {
  ReceiptToRetrieve: 'receipt',
  ReceiptToCheck: 'receiptCheck',
  CleaningDue: 'cleaning',
  BookingOverlap: 'overlap',
  BookingSyncConflict: 'syncConflict',
  CleaningDateChanged: 'cleaningDate',
  BookingSpecialRequest: 'specialRequest',
  TouristTaxRefundDue: 'taxRefund',
  CompanyTenantDecision: 'tenantDecision',
  RoutineTask: 'routine',
  GuestDataCopyRequested: 'privacyCopy',
  GuestDataErasureRequested: 'privacyErasure',
};

const BY_ACTION: Readonly<Record<string, GuideKey>> = {
  ReviewImportedProperty: 'importedProperty',
  StartCheckIn: 'checkin',
  CompleteCheckOut: 'checkout',
  VerifyIdentity: 'identity',
  UploadIstatProof: 'istat',
  CheckIstat: 'istatCheck',
  DeclareTouristTax: 'touristTax',
  EnterMunicipalityTaxRate: 'taxRate',
  NotifyTicinoPolice: 'authorityNotice',
  FixListingError: 'listingFix',
  CheckImportedListing: 'listingCheck',
  ReplyToMessage: 'reply',
  ApproveAiDraft: 'approve',
  ResumeWizard: 'resume',
  ReconnectChannel: 'channelConsent',
  ConfirmChannelMapping: 'channelMapping',
  ReviewFiscalDocument: 'fiscalDocument',
  CorrectInvoice: 'invoiceCorrect',
  ReviewSelfBilling: 'selfBilling',
  SendAlloggiatiManually: 'alloggiati',
  ActivateOctorateSend: 'policeSender',
  RenewPoliceCredentials: 'policeCredentials',
  CopyCheckInLink: 'checkinLink',
  FixScheduledMessage: 'scheduledMessage',
  ReviewOwnerStatement: 'ownerStatement',
  ReviewOwnerStay: 'ownerStay',
  StateCleaningVat: 'cleaningVat',
};

interface GuidedActivity {
  action: string;
  activityType?: string;
  reason?: string | null;
  entityType: string;
}

/** The work an item asks for: the same action is asked for different things (the proof of a send that was never made is not a receipt to upload). */
export function guideOfActivity({ action, activityType = '', reason, entityType }: GuidedActivity): GuideKey | undefined {
  if (Object.hasOwn(BY_TYPE, activityType)) return BY_TYPE[activityType];
  if (action === 'UploadAlloggiatiProof') return reason && FAILED_SEND.has(reason) ? 'alloggiatiFix' : 'alloggiati';
  if (action === 'ReviewBooking') return activityType === 'IntegrationError' ? 'channelStay' : 'routine';
  if (action === 'ReviewFiscalDocument' && entityType === 'PropertyOwner') return 'ownerIssuer';
  if (activityType === 'CheckInArrivalFollowUp') return 'checkin';
  return Object.hasOwn(BY_ACTION, action) ? BY_ACTION[action] : undefined;
}

const BY_TASK: Readonly<Record<string, GuideKey>> = {
  CompleteGuestCheckIn: 'checkin',
  IdentityVerification: 'identity',
  VerifyIdentity: 'identity',
  ActivateProperty: 'activation',
  CheckOut: 'checkout',
  ConfirmPropertyReady: 'propertyReady',
  RespondToRequest: 'bookingRequest',
  RespondToServiceRequest: 'intervention',
  ConfirmFinalAmount: 'intervention',
  PayServiceRequest: 'intervention',
  ReviewFailedPayment: 'payment',
  ResolveCalendarConflict: 'overlap',
  SendAlloggiati: 'alloggiati',
  SendAlloggiatiManually: 'alloggiati',
  ResolveAlloggiatiFailure: 'alloggiatiFix',
  UploadAlloggiatiReceipt: 'receipt',
  UploadIstatProof: 'istat',
  DeclareTouristTax: 'touristTax',
  EnterMunicipalityTaxRate: 'taxRate',
  ActivateOctorateSend: 'policeSender',
  RenewPoliceCredentials: 'policeCredentials',
  NotifyTicinoPolice: 'authorityNotice',
  NotifyGuestsAuthority: 'authorityNotice',
};

/** The work of a line of the Cruscotto that comes from the summary of the day. */
export function guideOfTask(taskType: string): GuideKey | undefined {
  return Object.hasOwn(BY_TASK, taskType) ? BY_TASK[taskType] : undefined;
}
