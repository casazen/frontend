import { describe, expect, it } from 'vitest';
import { whatsAppHref, whatsAppNumber } from '../whatsapp-link';

describe('whatsAppNumber', () => {
  it.each([
    ['+41 91 123 45 67', '41911234567'],
    ['0041 91 123 45 67', '41911234567'],
    ['+39 347 123 4567', '393471234567'],
    ['347-123.4567', '393471234567'],
    ['(347) 1234567', '393471234567'],
    ['393471234567', '393471234567'],
    ['3931234567', '393931234567'],
    ['06 1234 5678', '390612345678'],
  ])('whatsAppNumber_%s_IsTheInternationalNumberWithoutPlus', (phone, expected) => {
    expect(whatsAppNumber(phone)).toBe(expected);
  });

  it.each(['', '   ', '+0 123 456 789', '12', '+1234567890123456', 'chiamami'])('whatsAppNumber_%s_IsNotANumberWhatsAppCanOpen', (phone) => {
    expect(whatsAppNumber(phone)).toBeNull();
  });
});

describe('whatsAppHref', () => {
  it('whatsAppHref_WithText_OpensTheChatWithTheMessageWritten', () => {
    expect(whatsAppHref('+39 347 123 4567', 'Ciao, è per «Pulizie» & co.')).toBe(
      'https://wa.me/393471234567?text=Ciao%2C%20%C3%A8%20per%20%C2%ABPulizie%C2%BB%20%26%20co.',
    );
  });

  it('whatsAppHref_WithoutText_OpensTheEmptyChat', () => {
    expect(whatsAppHref('347 123 4567', '  ')).toBe('https://wa.me/393471234567');
  });

  it('whatsAppHref_InvalidNumber_IsNull', () => {
    expect(whatsAppHref('abc', 'Ciao')).toBeNull();
  });
});
