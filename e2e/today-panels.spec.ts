import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { demoAlloggiatiGuestSummary, demoAlloggiatiStatus } from './helpers/alloggiati-mock';
import { bookingId, guestName, mockArrivalJourney, property } from './helpers/arrival-journey';
import { demoCheckoutWizard, demoTicinoDay } from './helpers/compliance-mock';
import { demoUrl } from './helpers/demo-profile';
import { demoTasks, mockFeatureFlags, mockNewScreens, mockPlanner, NEW_SCREENS } from './helpers/stay-journey-mock';
import { addDays, todayInRome } from '../src/lib/stay-dates';

const SHOTS = process.env.E2E_SHOT_DIR;
const today = todayInRome();
const arrival = addDays(today, -1);
const refId = 'cf000000-0000-4000-8000-0000000000e1';
const guestId = 'cf000000-0000-4000-8000-0000000000d1';
const thread = `direct:${bookingId}`;

type Mock = (page: Page) => Promise<unknown>;
const json = (path: string | RegExp, body: unknown, status = 200): Mock => (page) => page.route(path, (route) => route.fulfill({ status, json: body }));
const activity = (activityType: string, action: string, over: Record<string, unknown> = {}): Mock => json(/\/api\/me\/activities(\?|$)/, [
  { id: 'TEST-P1', propertyId: property.id, reason: null, dueAt: `${today}T21:00:00Z`, urgency: 'High', createdAt: `${today}T06:00:00Z`, activityType, action, entityType: 'Booking', entityId: bookingId, ...over },
]);
const ofProperty = (activityType: string, action: string, entityType = 'Property') => activity(activityType, action, { entityType, entityId: property.id });
const task = (type: string, over: Record<string, unknown> = {}): Mock => {
  const list = demoTasks();
  const base = list.days[0]?.tasks[0];
  return json(/\/api\/stay-tasks(\?|$)/, { ...list, counts: { all: 1, me: 1, guest: 0, byType: { [type]: 1 } }, days: [{ day: today, tasks: [{ ...base, id: 'TEST-P2', type, text: 'Da fare oggi', ...over }] }] });
};
const todo = (action: string): Mock => async (page) => {
  await page.route('**/api/dashboard/today**', async (route) => {
    const empty = { count: 0, items: [] };
    await route.fulfill({ json: { today, arrivals: empty, departures: empty, approvals: empty, services: empty, todo: { count: 1, items: [
      { action, priority: 1, dueAt: `${today}T16:00:00Z`, label: 'Lavoro di prova', propertyId: property.id, propertyName: property.name, bookingId, serviceRequestId: null, missing: [] },
    ] } } });
  });
};
const booking = { guestId, guest: { firstName: 'Piet', lastName: 'Jansen', email: 'guest@example.com', phone: '', country: 'NL' } };
const stay = (over: Record<string, unknown> = {}): Mock => json(`**/api/bookings/${bookingId}`, {
  id: bookingId, propertyId: property.id, propertyName: property.name, userId: 'demo-host', checkInDate: arrival, checkOutDate: addDays(today, 3), numberOfGuests: 2, numberOfAdults: 2, numberOfChildren: 0,
  basePrice: 180, touristTax: 0, cleaningFee: 0, totalPrice: 180, currency: 'EUR', status: 'Confirmed', source: 'Manual', createdAt: arrival, updatedAt: arrival, ...booking, ...over,
});
const row = { ...demoAlloggiatiGuestSummary.guests[0], position: 0 };
const second = { ...row, stayGuestId: refId, position: 1, type: 'FamilyMember', firstName: 'Leo', lastName: 'Rossi', gender: null, dateOfBirth: null, citizenship: '', birthCountry: '', birthComune: '', requiresDocument: false, missingFields: ['Gender', 'DateOfBirth', 'BirthCountry', 'Citizenship'] };
const guests = (complete: boolean): Mock => json(`**/api/alloggiati/${bookingId}/guest-summary`, {
  ...demoAlloggiatiGuestSummary, bookingId, arrivalDate: arrival, dataComplete: complete, exportReady: complete, guests: complete ? [row] : [row, second],
});
const police = (over: Record<string, unknown>): Mock => json(`**/api/alloggiati/${bookingId}/status`, demoAlloggiatiStatus({ bookingId, deadlineAt: `${today}T21:00:00Z`, ...over }));
const privacy = (activityType: string): Mock => async (page) => {
  await json(`**/api/gdpr/guests/${guestId}/portal-requests`, [{ id: refId, activityType, deadline: addDays(today, 20) }])(page);
  await json(`**/api/gdpr/guests/${guestId}`, {
    guestId, marketing: { granted: false, version: 'TEST' }, privacyNotice: { version: 'TEST' }, consentHistory: [], retention: [], isDeleted: false, hasDocumentScan: false, hasOpenBookings: false,
  })(page);
};
const inbound = { id: 'TEST-M1', direction: 'Inbound', origin: 'Guest', text: 'A che ora posso entrare domani?', sentAt: `${today}T07:10:00Z` };
const conversation = (messages: unknown[]): Mock => json(/\/api\/messages\/threads\/[^/]+(\?|$)/, {
  threadKey: thread, source: 'Direct', channel: 'Direct', kind: 'Booking', state: 'Open', unassigned: false, guestName, unreadCount: 1, needsReply: true, anonymized: false,
  allowedActions: { canReply: true, contactDetailsAllowed: true, attachmentsAllowed: false, autoReplyAllowed: true }, messages, hasEarlierMessages: false,
});
const sender = json('**/api/properties/*/sender', {
  propertyId: property.id, sender: 'Manual', istatSender: 'Manual', applies: true, source: 'Stored', state: 'NotConfigured', verification: 'NotApplicable', reason: null, guidance: null, policeAccountValid: null,
  policeAutorun: null, policeLastCron: null, questuraCredentialsConfigured: false, channelManagerAvailable: true, availableSenders: ['CasaZen', 'ChannelManager', 'Manual'], delegationAccepted: false,
  delegationTextVersion: 'TEST', declaredAt: null, lastChangedAt: null,
});

const PANELS: { kind: string; name?: string; mocks: Mock[]; ready?: (page: Page) => Promise<void> }[] = [
  { kind: 'identity', mocks: [activity('IdentityVerification', 'VerifyIdentity'), json(`**/api/verification/${bookingId}/case`, {
    bookingId, propertyId: property.id, propertyName: property.name, guestName, checkInDate: today, checkOutDate: addDays(today, 3), outcome: 'escalate', canDecide: true,
    prefill: { firstName: 'Piet', lastName: 'Jansen', birthDate: '1988-05-04', nationality: 'NL', documentType: 'Passport', documentNumber: 'TEST-9921', issuingCountry: 'NL', expiryDate: '2031-06-12' },
    evidence: [], methods: ['online_review', 'in_person', 'chat', 'whatsapp', 'email', 'other'],
  })] },
  { kind: 'checkInLink', mocks: [activity('CheckInLinkToSend', 'SendCheckInLink'), stay(), json(`**/api/bookings/${bookingId}/checkin/link-delivery`, { state: 'Failed', expiresAt: `${addDays(today, 1)}T14:00:00Z`, checkInLink: 'https://example.com/check-in/TEST' })] },
  { kind: 'checkIn', mocks: [activity('CheckInPending', 'CompleteCheckIn'), guests(false)] },
  { kind: 'checkOut', mocks: [activity('CheckOutPending', 'CompleteCheckOut'), json(/\/checkout-wizard\/start/, { ...demoCheckoutWizard, bookingId })] },
  { kind: 'propertyReady', mocks: [todo('ConfirmPropertyReady')] },
  { kind: 'specialRequest', mocks: [activity('BookingSpecialRequest', 'ReviewBooking'), stay({ specialRequests: 'Potreste preparare un lettino e un seggiolone?' }), conversation([])] },
  { kind: 'extraRequest', mocks: [task('extraRequest', { refId }), json(`**/api/guest-extra-requests/${refId}`, {
    id: refId, bookingId, bookingCode: 'TEST-00042', propertyId: property.id, propertyName: property.name, guestName, guestFirstName: 'Piet', checkIn: today, checkOut: addDays(today, 3), guests: 2, name: 'Arrivo anticipato',
    calendar: 'EarlyCheckIn', quantity: 1, unitAmount: 20, amount: 20, currency: 'EUR', status: 'Requested', tab: 'todo', closedReason: null, createdAt: `${today}T06:00:00Z`, serviceStartsAt: null, standardTime: '15:00',
    approvedAt: null, paymentDueAt: null, paymentRemindersSent: 0, agreedTime: null, needsTime: true, guestNote: 'Arriviamo alle 11.', declineReason: null, declineMessage: null, canWithdraw: false, paidAt: null, closedAt: null, propertyCity: null,
  })] },
  { kind: 'accessCode', mocks: [task('accessCode'), stay({ guest: { ...booking.guest, email: '' } }), json(`**/api/guests/${guestId}`, { id: guestId, firstName: 'Piet', lastName: 'Jansen', email: '', phoneNumber: '' })] },
  { kind: 'dataCopy', mocks: [activity('GuestDataCopyRequested', 'ReviewBooking'), stay(), privacy('GuestDataCopyRequested')] },
  { kind: 'dataErasure', mocks: [activity('GuestDataErasureRequested', 'ReviewBooking'), stay(), privacy('GuestDataErasureRequested')] },
  { kind: 'receipt', mocks: [activity('ReceiptToRetrieve', 'UploadAlloggiatiProof')] },
  { kind: 'alloggiati', mocks: [activity('AlloggiatiDeadline', 'UploadAlloggiatiProof'), guests(true), police({ directSubmission: true })] },
  { kind: 'alloggiati', name: 'alloggiati-refused', mocks: [activity('AlloggiatiDeadline', 'UploadAlloggiatiProof'), guests(false), police({ status: 'Rifiutato', errorCode: 'TEST_12', directSubmission: true, directGuests: [{ position: 1, outcome: 'Rejected' }] })] },
  { kind: 'istatProof', mocks: [ofProperty('IstatDeadline', 'UploadIstatProof', 'PropertyPeriod:2026-11')] },
  { kind: 'taxDeclaration', mocks: [ofProperty('TouristTaxDeadline', 'DeclareTouristTax', 'PropertyPeriod:2026-11'), json(/\/api\/tourist-tax\/summary/, {
    title: 'TEST', basis: 'TEST', currency: 'EUR', paymentsHidden: false, period: { from: '2026-11-01', to: '2026-11-30' }, total: {},
    comuni: [{ comune: 'Comune di prova', stays: 11, nights: 38, guests: 24, owed: 142, owedCents: 14200, staysWithoutAmount: 1, paid: null, paidCents: null, balance: null, balanceCents: null, status: null, remittances: null }],
  })] },
  { kind: 'taxRate', mocks: [ofProperty('MunicipalityTaxRateMissing', 'EnterMunicipalityTaxRate')] },
  { kind: 'taxRefund', mocks: [activity('TouristTaxRefundDue', 'ReviewBooking'), json(`**/api/bookings/${bookingId}/tourist-tax`, {
    collection: { status: 'PaidOnline', refundDue: 6, held: 12, cardRefundable: 12, currency: 'EUR' },
  })] },
  { kind: 'ticino', mocks: [ofProperty('PoliceNotificationDue', 'NotifyTicinoPolice', `PropertyDay:${arrival}`), json(/\/swiss\/ticino-notification/, demoTicinoDay({ propertyId: property.id, day: arrival }))] },
  { kind: 'autoSend', mocks: [ofProperty('ReconnectChannelManager', 'ActivateOctorateSend'), sender, json('**/api/properties/*/direct-submission**', [])] },
  { kind: 'credentials', mocks: [ofProperty('CredentialsToRenew', 'RenewPoliceCredentials')] },
  { kind: 'reply', mocks: [activity('MessageToReply', 'ReplyToMessage'), conversation([inbound])] },
  { kind: 'reply', name: 'reply-refused', mocks: [activity('MessageToReply', 'ReplyToMessage'), conversation([inbound, { id: 'TEST-M2', direction: 'Outbound', origin: 'Assistant', text: 'Buongiorno, può entrare dalle 15.', sentAt: `${today}T07:12:00Z`, deliveryState: 'Error' }])] },
  { kind: 'approveReply', mocks: [activity('MessageToApprove', 'ReviewApproval', { entityType: 'ApprovalQueueItem', entityId: refId }), conversation([inbound]), json(/\/api\/approval-queue(\?|$)/, [{
    id: refId, itemType: 'MessageDraft', itemId: refId, contentText: 'Buongiorno, può entrare dalle 15.', contentVersion: null, isAiGenerated: true, status: 'Pending', approvedByUserId: null, approvedAt: null, createdAt: `${today}T07:12:00Z`,
    expiresAt: `${addDays(today, 2)}T07:12:00Z`, propertyId: property.id, originAction: 'SendMessage', originActionStatus: 'NotStarted', originActionError: null, originActionExecutedAt: null, originActionResult: null, confidenceScore: 0.9,
    situationCode: null, threadKey: thread, editedContentText: null, editedAt: null, rejectionReason: null,
  }])] },
  { kind: 'scheduledMessage', mocks: [activity('ScheduledMessageIssue', 'ReviewBooking'), json(/\/scheduled-messages(\?|$)/, [{
    id: refId, bookingId, routineId: null, routineName: 'Istruzioni di arrivo', actionIndex: 0, plannedAtUtc: `${today}T08:00:00Z`, timeZone: 'Europe/Rome', status: 'Blocked', blockedReason: 'variable_missing:access_code', skipReason: null, edited: false,
    outsideHours: false, sentAt: null, sentThreadKey: null, channel: 'Email', channelReason: null, text: 'Ciao Piet, il codice della porta è {{access_code}}.', missingVariables: ['access_code'], canEdit: true, canSkip: true, canSendNow: true,
  }])] },
  { kind: 'bookingRequest', mocks: [todo('RespondToRequest'), json(/\/api\/bookings\/(approval-)?requests/, [{
    id: bookingId, propertyId: property.id, propertyName: property.name, checkInDate: addDays(today, 5), checkOutDate: addDays(today, 7), nights: 2, numberOfGuests: 2, numberOfAdults: 2, numberOfChildren: 0, totalPrice: 240, currency: 'EUR',
    specialRequests: 'Arriviamo in treno.', guest: booking.guest, emailConfirmedAt: null, respondBy: `${today}T18:00:00Z`,
  }])] },
];

for (const width of [1440, 390]) {
  for (const { kind, name = kind, mocks } of PANELS) {
    test(`one tap on the card opens the panel ${name}, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await mockArrivalJourney(page);
      await mockNewScreens(page);
      await mockPlanner(page);
      await mockFeatureFlags(page, { ...NEW_SCREENS, dashboardQueues: true, dashboardPlanner: true, dashboardTodayCards: true, identityOperatorWorkbench: true, guestPortal: true, scheduledMessages: true, touristTaxOnlinePayment: true });
      await json(/\/api\/me\/activities(\?|$)/, [])(page);
      await json(/\/api\/stay-tasks(\?|$)/, { from: today, to: today, counts: { all: 0, me: 0, guest: 0, byType: {} }, days: [] })(page);
      await json(/\/api\/compliance\/archive(\?|$)/, { items: [], total: 0, page: 1, pageSize: 1, alloggiatiPortalUrl: 'https://example.com/portale-test' })(page);
      await json(/\/api\/compliance\/archive\/proofs\/coverage/, { day: arrival, stays: 1, properties: [{ propertyId: property.id, propertyName: property.name, stays: 1 }] })(page);
      await json(/\/tourist-tax-rate(\?|$)/, { city: 'Comune di prova', rate: null, officialRateInForce: false })(page);
      await json(`**/api/alloggiati/${bookingId}/stay-guests/document-numbers`, [{ position: 0, documentNumber: 'TEST-45AB' }])(page);
      await json(`**/api/bookings/${bookingId}/checkin-wizard`, { booking: {}, guests: [], requiredGuestFields: [], issues: [] })(page);
      for (const mock of mocks) await mock(page);
      await page.goto(demoUrl('/app/short-rent', 'short-stay'));

      await page.getByTestId('home-work-open').first().click();
      const panel = page.getByTestId('today-panel');
      await expect(panel).toHaveAttribute('data-panel', kind);
      await expect(panel.getByTestId('panel-submit')).toBeVisible();
      await page.waitForTimeout(500);
      await page.screenshot({ path: SHOTS ? `${SHOTS}/${name}-${width}.png` : test.info().outputPath(`${name}-${width}.png`) });
      const needed = panel.locator('[data-panel-needed]').first();
      if (await needed.count() > 0) expect(await needed.evaluate((part) => part.contains(document.activeElement) || part === document.activeElement)).toBe(true);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await expect.poll(() => panel.evaluate((part) => part.scrollWidth - part.clientWidth)).toBeLessThanOrEqual(0);
    });
  }
}
