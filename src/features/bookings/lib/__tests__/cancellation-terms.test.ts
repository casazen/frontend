import { beforeEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import type { BookingCancellationTerms } from '@/types';
import { cancellationTermsText, guestLanguageText } from '../cancellation-terms';

const TERMS: BookingCancellationTerms = {
  slug: 'moderate', name: 'Moderata', customized: false, status: 'NoRefund', fullRefundUntil: '2026-12-04', partialRefundPercent: 50,
  partialRefundUntil: '2026-12-10', noRefundFrom: '2026-12-11', channelTermsApply: false,
};

describe('cancellation terms of the booking detail', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it('says from when the stay is no longer refundable', () => {
    expect(cancellationTermsText(TERMS, i18n.t, 'it')).toBe('Non più rimborsabile (dal 11 dic)');
  });

  it('says until when a full or partial refund holds, and when the channel decides', () => {
    expect(cancellationTermsText({ ...TERMS, status: 'FullRefund' }, i18n.t, 'it')).toBe('Rimborsabile per intero fino al 4 dic');
    expect(cancellationTermsText({ ...TERMS, status: 'PartialRefund', channelTermsApply: true }, i18n.t, 'it'))
      .toBe('Rimborso del 50% fino al 10 dic · valgono le condizioni del canale');
  });

  it('names the language of the guest, chosen at check-in or guessed from the country', () => {
    expect(guestLanguageText({ language: 'en', source: 'CheckIn' }, i18n.t, 'it')).toBe('Parla inglese');
    expect(guestLanguageText({ language: 'sv', source: 'Country' }, i18n.getFixedT('en'), 'en')).toBe('Likely language: Swedish');
  });
});
