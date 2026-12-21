import { describe, expect, it } from 'vitest';
import { Car, Coffee, LogIn, Sun } from 'lucide-react';
import i18n from '@/i18n/config';
import {
  approvalDeadline,
  formatDeadline,
  guestRequestPath,
  hintOf,
  iconOf,
  pillOf,
  quantityOf,
  stayOf,
  summaryOf,
  tabOfRequest,
  tabParam,
  titleOf,
  whenOf,
} from '../guest-request-model';
import { ANNA, EMMA, NOW, SOPHIE, guestRequest } from './guest-request-fixtures';

const t = i18n.getFixedT('it');
const now = Date.parse(NOW);

describe('guest-request-model', () => {
  it('tabParam_AcceptsOnlyTheFourTabs', () => {
    expect(tabParam('pay')).toBe('pay');
    expect(tabParam('declined')).toBeNull();
    expect(tabParam(null)).toBeNull();
  });

  it('tabOfRequest_UsesTheTabOfTheServerAndFallsBackToTheStatus', () => {
    expect(tabOfRequest({ tab: 'done', status: 'Requested' })).toBe('done');
    expect(tabOfRequest({ tab: 'unknown' as never, status: 'CapturePending' })).toBe('pay');
    expect(tabOfRequest({ tab: undefined as never, status: 'Fulfilled' })).toBe('done');
    expect(tabOfRequest({ tab: undefined as never, status: 'Cancelled' })).toBe('closed');
  });

  it('guestRequestPath_OpensTheRequestAndTheActionOnThePage', () => {
    expect(guestRequestPath('r1')).toBe('/app/short-rent/guest-requests?request=r1');
    expect(guestRequestPath('r1', 'decline')).toBe('/app/short-rent/guest-requests?request=r1&action=decline');
  });

  it('approvalDeadline_Is48HoursOr12HoursBeforeTheServiceAndNeverLessThan2Hours', () => {
    expect(approvalDeadline('2026-12-30T10:00:00Z', now)).toBe('2026-12-19T09:00:00.000Z');
    expect(approvalDeadline('2026-12-19T11:00:00Z', now)).toBe('2026-12-18T23:00:00.000Z');
    expect(approvalDeadline('2026-12-17T15:00:00Z', now)).toBe('2026-12-17T11:00:00.000Z');
    expect(approvalDeadline(null, now)).toBe('2026-12-19T09:00:00.000Z');
  });

  it('formatDeadline_WritesMidnightInRomeAsTheDayBefore', () => {
    expect(formatDeadline('2026-12-18T23:00:00Z', 'it', t)).toBe('ven 18 dic a mezzanotte');
    expect(formatDeadline('2026-12-19T09:00:00Z', 'it', t)).toBe('sab 19 dic, 10:00');
  });

  it('describesTheRequestLikeTheMock', () => {
    const lukas = guestRequest();
    expect(titleOf(lukas, t)).toBe('Early check-in alle 12:00');
    expect(whenOf(lukas, 'it', t)).toBe('sab 19 dic, invece delle 15:00');
    expect(whenOf(guestRequest({ status: 'Paid', tab: 'done' }), 'it', t)).toBe('sab 19 dic');
    expect(quantityOf(lukas, 'it', t)).toBe('1 volta');
    expect(stayOf(lukas, 'it', t)).toBe('19–21 dic · 2 ospiti');
    expect(quantityOf(EMMA, 'it', t)).toMatch(/^2 × 18\s€$/);
    expect(titleOf(SOPHIE, t)).toBe('Late check-out alle 14:00');
    expect(summaryOf(lukas, 'it', t)).toMatch(/^early check-in alle 12:00 di sab 19 dic · 25\s€$/);
  });

  it('hintOf_ToDecide_SaysWhenTheGuestWouldPayAndWarnsWhenTheServiceIsClose', () => {
    expect(hintOf(guestRequest(), now, 'it', t)).toBe('Arriva tra 2 giorni: se approvi ora Lukas paga entro ven 18 dic a mezzanotte.');
    expect(hintOf(SOPHIE, now, 'it', t)).toBe('Se approvi ora Sophie paga entro sab 19 dic, 10:00.');
  });

  it('hintOf_OtherTabs_TellsWhatHappensNext', () => {
    expect(hintOf(ANNA, now, 'it', t)).toBe('Approvata ieri. Anna paga entro ven 18 dic, 16:00: promemoria inviato.');
    expect(hintOf(guestRequest({ status: 'Paid', tab: 'done', amount: 30 }), now, 'it', t)).toMatch(/^Pagati 30\s€\. Lo trovi nei pagamenti della prenotazione\.$/);
    expect(hintOf(guestRequest({ status: 'Paid', tab: 'done', amount: 30, paidAt: '2026-12-15T09:12:00Z' }), now, 'it', t)).toMatch(/^Pagati 30\s€ il 15 dic\. Lo trovi nei pagamenti della prenotazione\.$/);
    expect(hintOf(guestRequest({ status: 'Declined', tab: 'closed', closedReason: 'Declined' }), now, 'it', t)).toBe(
      "Lukas ha ricevuto un'email con il motivo. Nessun addebito.",
    );
    expect(hintOf(guestRequest({ status: 'Cancelled', tab: 'closed', closedReason: 'PaymentLapsed' }), now, 'it', t)).toBe(
      "Approvata ma non pagata in tempo: annullata senza costi per l'ospite.",
    );
  });

  it('pillOf_And_iconOf_FollowTheStateAndTheKindOfExtra', () => {
    expect(t(pillOf(guestRequest()).labelKey)).toBe('Da decidere');
    expect(t(pillOf(ANNA).labelKey)).toBe('Approvata · aspetta il pagamento');
    expect(t(pillOf(guestRequest({ status: 'Cancelled', tab: 'closed', closedReason: 'PaymentLapsed' })).labelKey)).toBe('Non pagata · annullata');
    expect(iconOf(guestRequest())).toBe(Sun);
    expect(iconOf(SOPHIE)).toBe(LogIn);
    expect(iconOf(EMMA)).toBe(Coffee);
    expect(iconOf(ANNA)).toBe(Car);
  });
});
