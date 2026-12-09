import { beforeEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { greetingMessage, guestStayMessage } from '../whatsapp-messages';

describe('WhatsApp messages', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it('guestStayMessage_WithNameAndProperty_SaysWhichStay', () => {
    expect(guestStayMessage({ firstName: ' Sofia ', propertyName: 'Casa Rossi', checkInDate: '2026-11-20', checkOutDate: '2026-11-23' }, 'it', i18n.t)).toBe(
      'Ciao Sofia, ti scrivo per il tuo soggiorno a Casa Rossi dal 20 novembre al 23 novembre.',
    );
  });

  it('guestStayMessage_WithoutNameOrProperty_StillReadsWell', () => {
    expect(guestStayMessage({ firstName: '', checkInDate: '2026-11-20', checkOutDate: '2026-11-23' }, 'it', i18n.t)).toBe(
      'Ciao, ti scrivo per il tuo soggiorno dal 20 novembre al 23 novembre.',
    );
  });

  it('guestStayMessage_English_IsWrittenInEnglish', async () => {
    await i18n.changeLanguage('en');
    expect(guestStayMessage({ firstName: 'Sofia', propertyName: 'Casa Rossi', checkInDate: '2026-11-20', checkOutDate: '2026-11-23' }, 'en', i18n.t)).toMatch(
      /^Hi Sofia, I'm writing about your stay at Casa Rossi from November 20 to November 23\.$/,
    );
  });

  it('greetingMessage_WithoutName_IsNoMessage', () => {
    expect(greetingMessage('Mario', i18n.t)).toBe('Ciao Mario,');
    expect(greetingMessage('  ', i18n.t)).toBeUndefined();
    expect(greetingMessage(null, i18n.t)).toBeUndefined();
  });
});
