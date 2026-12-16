import { describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { responseDeadline } from '../response-deadline';

const requested = { status: 'Richiesto', respondBy: '2026-12-17T09:00:00Z' } as const;
const t = i18n.getFixedT('it');

describe('intervention deadlines', () => {
  it('switches from supplier to customer only when the supplier submits a quote', () => {
    expect(responseDeadline(requested, 'it', t)).toMatch(/fornitore.*10:00/);
    const quote = { sentAt: requested.respondBy, totalCents: 4800, lines: [], answerBy: '2026-12-17T12:30:00Z' };
    expect(responseDeadline({ ...requested, quote }, 'it', t)).toMatch(/Preventivo.*13:30/);
    expect(responseDeadline({ ...requested, quote: { ...quote, answerBy: null } }, 'it', t)).toBe('Preventivo da valutare');
  });

  it('omits obsolete and invalid dates', () => {
    expect(responseDeadline({ ...requested, status: 'PresoInCarico' }, 'it', t)).toBeNull();
    expect(responseDeadline({ ...requested, respondBy: 'invalid' }, 'it', t)).toBeNull();
  });
});
