import { describe, expect, it } from 'vitest';
import itLocale from '@/i18n/locales/it.json';
import enLocale from '@/i18n/locales/en.json';
import type { BookingOctorateSync } from '@/types';
import type { AlloggiatiStatusDto } from '@/types/alloggiati.types';
import type { CheckoutGuestNotification, CheckoutWizardCompleteResult, CheckoutWizardState, SwissStayNotificationState } from '@/types/compliance.types';
import {
  CHANNEL_MANAGER_LINE_KEY,
  NEXT_STEP_KEYS,
  SWISS_RESULT,
  alloggiatiNow,
  channelManagerLinked,
  checkoutNextStepOf,
  checkoutResultLines,
  swissNotificationStateOf,
} from '../lib/checkout-result';

function sync(changes: Partial<BookingOctorateSync> = {}): BookingOctorateSync {
  return { state: 'Synced', lastOperation: 'Create', lastSyncedAt: '2026-09-20T08:00:00Z', errorCode: null, canRetry: false, ...changes };
}

const valueOf = (locale: unknown, key: string): unknown =>
  key.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined), locale);
const hasKey = (locale: unknown, key: string): boolean => typeof valueOf(locale, key) === 'string';

describe('channelManagerLinked', () => {
  it('channelManagerLinked_NoMirror_IsNotOnTheChannelManager', () => {
    expect(channelManagerLinked(null)).toBe(false);
    expect(channelManagerLinked(undefined)).toBe(false);
  });

  it('channelManagerLinked_TheChannelManagerConfirmedAnOperation_IsOnIt', () => {
    expect(channelManagerLinked(sync({ lastOperation: 'Create' }))).toBe(true);
    expect(channelManagerLinked(sync({ lastOperation: 'Update', lastSyncedAt: '2026-09-23T10:00:00Z' }))).toBe(true);
  });

  it.each(['Pending', 'Failed', 'Conflict', 'NotAllowedByChannel'] as const)(
    'channelManagerLinked_%s_MayMeanThereIsNoReservationSoNothingIsSaid',
    (state) => {
      expect(channelManagerLinked(sync({ state, errorCode: 'octorate_unavailable', canRetry: true }))).toBe(false);
    },
  );
});

describe('alloggiatiNow', () => {
  const fromWizard: CheckoutWizardState['alloggiati'] = {
    status: 'DaInviareManualmente',
    sent: false,
    deadlineAt: '2026-09-22T22:00:00Z',
    isOverdue: false,
    dataComplete: false,
  };

  it('alloggiatiNow_NothingReadYet_KeepsTheWizardsOwn', () => {
    expect(alloggiatiNow(fromWizard, undefined)).toBe(fromWizard);
  });

  it('alloggiatiNow_AnAnswerThatIsNotAStatus_KeepsTheWizardsOwn', () => {
    expect(alloggiatiNow(fromWizard, { dataComplete: true } as AlloggiatiStatusDto)).toBe(fromWizard);
  });

  it('alloggiatiNow_TheServerHoldsMoreNow_ShowsWhatTheServerHolds', () => {
    const live = { bookingId: 'b-1', status: 'InviatoManualmente', dataComplete: true, deadlineAt: '2026-09-22T22:00:00Z', isOverdue: false } as AlloggiatiStatusDto;

    expect(alloggiatiNow(fromWizard, live)).toEqual({ status: 'InviatoManualmente', sent: true, deadlineAt: '2026-09-22T22:00:00Z', isOverdue: false, dataComplete: true });
  });

  it('alloggiatiNow_ReceiptStillPending_IsNotSentYet', () => {
    const live = { bookingId: 'b-1', status: 'SentReceiptPending', dataComplete: true, deadlineAt: '2026-09-22T22:00:00Z', isOverdue: false } as AlloggiatiStatusDto;

    expect(alloggiatiNow(fromWizard, live).sent).toBe(false);
  });
});

describe('checkoutResultLines', () => {
  const closed = {
    propertyReady: true,
    bookingStatus: 'CheckedOut',
    serviceRequestId: null,
    wizard: {
      alloggiati: { status: 'InviatoManualmente', sent: true, deadlineAt: '2026-09-22T22:00:00Z', isOverdue: false, dataComplete: true },
      cleaning: { choice: 'Skip' },
      touristTax: { collection: 'CollectedAtProperty' },
    },
  } as unknown as CheckoutWizardCompleteResult;
  const key = (text: string) => text;

  it('checkoutResultLines_BookingNotOnTheChannelManager_HasNoLineForIt', () => {
    const lines = checkoutResultLines(closed, false, key);

    expect(lines.map((line) => line.element)).toEqual(['departure', 'alloggiati', 'cleaning', 'touristTax', 'propertyReady']);
  });

  it('checkoutResultLines_BookingOnTheChannelManager_HasOneNeutralLineThatIsNeverDone', () => {
    const lines = checkoutResultLines(closed, true, key);

    expect(lines.map((line) => line.element)).toEqual(['departure', 'channelManager', 'alloggiati', 'cleaning', 'touristTax', 'propertyReady']);
    expect(lines[1]).toEqual({ element: 'channelManager', tone: 'attention', text: CHANNEL_MANAGER_LINE_KEY });
  });

  it('checkoutResultLines_ItalianStayNotSent_KeepsTheAlloggiatiLine', () => {
    const notSent = {
      ...closed,
      wizard: {
        ...closed.wizard,
        alloggiati: { ...closed.wizard.alloggiati, status: 'DaInviareManualmente', sent: false },
        guestNotification: { kind: 'Alloggiati', swissState: null, arrivalDay: '2026-09-20', dueAt: null },
      },
    } as CheckoutWizardCompleteResult;

    const line = checkoutResultLines(notSent, false, key).find((candidate) => candidate.element === 'alloggiati');

    expect(line).toEqual({ element: 'alloggiati', tone: 'attention', text: 'compliance.checkout.done.alloggiatiToSend' });
  });

  it.each([
    ['ToNotify', 'attention', 'compliance.checkout.done.swissToNotify'],
    ['Notified', 'done', 'compliance.checkout.done.swissNotified'],
    ['NotRequired', 'done', 'compliance.checkout.done.swissNotRequired'],
    ['NotOwed', 'done', 'compliance.checkout.done.swissNotOwed'],
    ['Unknown', 'attention', 'compliance.checkout.done.swissToCheck'],
  ] as const)('checkoutResultLines_SwissStay%s_TellsTheNotificationToTheCantonAndNeverAlloggiati', (swissState, tone, text) => {
    const swiss = swissClosed({ kind: 'Ticino', swissState, arrivalDay: '2026-09-20', dueAt: null });

    const lines = checkoutResultLines(swiss, false, key);

    expect(lines.map((line) => line.element)).toEqual(['departure', 'guestNotification', 'cleaning', 'touristTax', 'propertyReady']);
    expect(lines[1]).toEqual({ element: 'guestNotification', tone, text });
  });

  it('checkoutResultLines_SwissStayFromACantonWithoutAState_IsToCheck', () => {
    const swiss = swissClosed({ kind: 'SwissCanton', swissState: null, arrivalDay: '2026-09-20', dueAt: null });

    expect(checkoutResultLines(swiss, false, key)[1]).toEqual({ element: 'guestNotification', tone: 'attention', text: 'compliance.checkout.done.swissToCheck' });
  });

  function swissClosed(guestNotification: CheckoutGuestNotification): CheckoutWizardCompleteResult {
    return {
      ...closed,
      wizard: { ...closed.wizard, alloggiati: { ...closed.wizard.alloggiati, status: 'NotDue', sent: false }, guestNotification },
    } as CheckoutWizardCompleteResult;
  }
});

describe('swissNotificationStateOf', () => {
  it('swissNotificationStateOf_ItalianOrAnOlderApi_IsNone', () => {
    expect(swissNotificationStateOf({})).toBeNull();
    expect(swissNotificationStateOf({ guestNotification: { kind: 'Alloggiati', swissState: null, arrivalDay: '2026-09-20', dueAt: null } })).toBeNull();
  });

  it('swissNotificationStateOf_SwissStay_IsItsStateOrUnknown', () => {
    expect(swissNotificationStateOf({ guestNotification: { kind: 'Ticino', swissState: 'ToNotify', arrivalDay: '2026-09-20', dueAt: null } })).toBe('ToNotify');
    expect(swissNotificationStateOf({ guestNotification: { kind: 'SwissCanton', swissState: null, arrivalDay: '2026-09-20', dueAt: null } })).toBe('Unknown');
  });
});

describe('checkoutNextStepOf', () => {
  it('checkoutNextStepOf_AlloggiatiBeforeThePropertyReady', () => {
    expect(checkoutNextStepOf({ alloggiatiSent: false, propertyReady: false })).toBe('sendAlloggiati');
    expect(checkoutNextStepOf({ alloggiatiSent: true, propertyReady: false })).toBe('markReady');
  });

  it('checkoutNextStepOf_NothingLeft_SaysSo', () => {
    expect(checkoutNextStepOf({ alloggiatiSent: true, propertyReady: true })).toBe('nothing');
  });

  it('checkoutNextStepOf_SwissStay_IsItsNotificationNeverAlloggiati', () => {
    expect(checkoutNextStepOf({ alloggiatiSent: false, propertyReady: false, swissNotification: 'ToNotify' })).toBe('notifyGuests');
    expect(checkoutNextStepOf({ alloggiatiSent: false, propertyReady: true, swissNotification: 'Unknown' })).toBe('checkGuestNotification');
    expect(checkoutNextStepOf({ alloggiatiSent: false, propertyReady: false, swissNotification: 'Notified' })).toBe('markReady');
    expect(checkoutNextStepOf({ alloggiatiSent: false, propertyReady: true, swissNotification: 'NotRequired' })).toBe('nothing');
    expect(checkoutNextStepOf({ alloggiatiSent: false, propertyReady: true, swissNotification: 'NotOwed' })).toBe('nothing');
  });

  it('checkoutNextStepOf_NeverSendsTheHostToTheChannelManager', () => {
    const swissStates: Array<SwissStayNotificationState | null> = [null, 'ToNotify', 'Unknown', 'Notified'];
    const steps = swissStates.flatMap((swissNotification) =>
      [true, false].flatMap((alloggiatiSent) => [true, false].map((propertyReady) => checkoutNextStepOf({ alloggiatiSent, propertyReady, swissNotification }))),
    );

    expect(new Set(steps)).toEqual(new Set(['sendAlloggiati', 'notifyGuests', 'checkGuestNotification', 'markReady', 'nothing']));
    expect(Object.keys(NEXT_STEP_KEYS).sort()).toEqual(['checkGuestNotification', 'markReady', 'nothing', 'notifyGuests', 'sendAlloggiati']);
    expect(Object.values(NEXT_STEP_KEYS).flatMap((next) => [valueOf(itLocale, next), valueOf(enLocale, next)]).join(' ')).not.toMatch(/channel manager/i);
  });
});

describe('words of the result', () => {
  const keys = [...Object.values(NEXT_STEP_KEYS), CHANNEL_MANAGER_LINE_KEY];
  const swissKeys = [
    ...Object.values(SWISS_RESULT).map((result) => result.key),
    NEXT_STEP_KEYS.notifyGuests,
    NEXT_STEP_KEYS.checkGuestNotification,
    'compliance.checkout.done.next.guestNotificationLink',
    'compliance.checkout.steps.guestNotification.label',
    'compliance.checkout.steps.guestNotification.title',
    'compliance.checkout.steps.guestNotification.hint',
    'compliance.checkout.guestNotification.notBlocking',
    'compliance.checkout.guestNotification.dataIncomplete',
    'compliance.checkout.guestData.descriptionSwiss',
  ];

  it.each(swissKeys)('%s_ExistsInItalianAndEnglishAndNamesNoItalianAuthority', (key) => {
    for (const locale of [itLocale, enLocale]) {
      expect(hasKey(locale, key)).toBe(true);
      expect(valueOf(locale, key)).not.toMatch(/alloggiati|questura|tulps/i);
    }
  });

  it.each(keys)('%s_ExistsInItalianAndEnglish', (key) => {
    expect(hasKey(itLocale, key)).toBe(true);
    expect(hasKey(enLocale, key)).toBe(true);
  });

  it('theChannelManagerWords_NeverNameTheSupplierOfTheConnection', () => {
    const texts = keys.flatMap((key) => [valueOf(itLocale, key), valueOf(enLocale, key)]);

    expect(texts.every((text) => typeof text === 'string')).toBe(true);
    expect(texts.join(' ')).not.toMatch(/octorate/i);
  });

  it('theChannelManagerBlock_HoldsTheOneNeutralLineAndNoStateOfTheChannelManager', () => {
    // No «being sent», «sent», «failed», «conflict», «Retry now» or «Check again»: the result tells no state of the channel manager.
    for (const locale of [itLocale, enLocale]) {
      expect(Object.keys(valueOf(locale, 'compliance.checkout.done.channelManager') as Record<string, unknown>)).toEqual(['automatic']);
    }
  });
});
