import { describe, expect, it } from 'vitest';
import type { FeatureFlags } from '@/config/feature-flags';
import { panelOf } from '../panel-registry';
import { BOOKING, PROPERTY, workOf } from './open-panel';

const flags = new Proxy({}, { get: () => true }) as FeatureFlags;
const everything = { can: () => true, flags };
const stay = { guestName: 'Mia Test', checkIn: '2026-12-18' } as never;
const inBooking = (activityType: string, action?: string) => ({ ...workOf({ activityType }, { action, entityType: 'Booking', entityId: BOOKING }), stay });
const inProperty = (action: string, entityType = 'Property') => ({ ...workOf({ activityType: action }, { action, entityType, entityId: PROPERTY }), bookingId: null });

const CASES = [
  ['identity', inBooking('IdentityVerification')],
  ['checkInLink', inBooking('CheckInLinkToSend')],
  ['checkIn', inBooking('CheckInPending')],
  ['checkOut', inBooking('CheckOutPending')],
  ['propertyReady', workOf({ taskType: 'ConfirmPropertyReady' })],
  ['extraRequest', workOf({ stayTask: 'extraRequest', source: { stayTask: { refId: 'r' } } } as never)],
  ['specialRequest', inBooking('BookingSpecialRequest')],
  ['accessCode', workOf({ stayTask: 'accessCode' } as never)],
  ['dataCopy', inBooking('GuestDataCopyRequested')],
  ['dataErasure', inBooking('GuestDataErasureRequested')],
  ['receipt', inBooking('ReceiptToRetrieve')],
  ['alloggiati', inBooking('AlloggiatiDeadline')],
  ['istatProof', inProperty('UploadIstatProof', 'PropertyPeriod:2026-11')],
  ['taxDeclaration', inProperty('DeclareTouristTax', 'PropertyPeriod:2026-11')],
  ['taxRate', inProperty('EnterMunicipalityTaxRate')],
  ['taxRefund', inBooking('TouristTaxRefundDue')],
  ['ticino', inProperty('NotifyTicinoPolice', 'PropertyDay:2026-12-17')],
  ['autoSend', inProperty('ActivateOctorateSend')],
  ['credentials', inProperty('RenewPoliceCredentials')],
  ['reply', inBooking('MessageToReply')],
  ['approveReply', workOf({ activityType: 'MessageToApprove' }, { entityType: 'ApprovalQueueItem', entityId: 'd' })],
  ['scheduledMessage', inBooking('ScheduledMessageIssue')],
  ['bookingRequest', workOf({ taskType: 'RespondToRequest' })],
] as const;

describe('the panel of each activity', () => {
  it.each(CASES)('%s', (kind, item) => {
    expect(panelOf(item, everything)?.kind).toBe(kind);
    expect(panelOf(item, { ...everything, can: () => false })).toBeUndefined();
  });

  it('never offers an automation for identity, personal data, taxes and proofs', () => {
    const never = ['identity', 'dataCopy', 'dataErasure', 'receipt', 'istatProof', 'taxDeclaration', 'taxRate', 'taxRefund', 'ticino', 'credentials'];
    for (const [kind, item] of CASES) if (never.includes(kind)) expect(panelOf(item, everything)?.automation).toBeUndefined();
  });
});
