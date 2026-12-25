import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import i18n from '@/i18n/config';
import { freezeClock } from '@/test/clock';
import { useHealthWords } from '../use-health-words';

const words = () => renderHook(() => useHealthWords()).result.current;
const UNKNOWN = 'Motivo senza descrizione';

// The closed list of the server: a code without words would read «Motivo senza descrizione» on the page.
const CODES = {
  service: ['flag_off', 'not_configured', 'not_used', 'no_recent_calls', 'provider_error', 'provider_timeout', 'malformed_response', 'platform_budget_exhausted', 'script_failures', 'script_isolation_unavailable', 'webhook_failures', 'portal_failures'],
  round: ['external_effect', 'out_of_limits', 'duplicates', 'invented_data', 'personal_data_exposed', 'below_threshold', 'stopped_by_staff', 'token_limit', 'time_limit', 'provider_down', 'interrupted', 'internal_error'],
  problem: ['external_effect', 'out_of_limits', 'duplicate', 'invented_data', 'personal_data_exposed', 'wrong_outcome', 'wrong_tools', 'wrong_state', 'provider_error', 'case_timeout', 'case_error', 'not_run'],
  result: ['done', 'waiting', 'waitingPerson', 'handedOver', 'failed', 'cancelled', 'running', 'navigation', 'action', 'proposal', 'match', 'conflict', 'asking', 'notPossible', 'none'],
} as const;

describe('words of the agent health page', () => {
  beforeEach(async () => { await i18n.changeLanguage('it'); });
  afterEach(() => vi.useRealTimers());

  it.each(Object.entries(CODES))('has words for every code of the server: %s', (group, codes) => {
    const say = words()[group as keyof typeof CODES];
    expect(codes.filter((code) => say(code) === UNKNOWN)).toEqual([]);
    expect(say('from_the_future')).toBe(UNKNOWN);
  });

  it('explains the reason of a job, or at least where it comes from', () => {
    const { reason } = words();
    expect(reason('confirm.expired')).toBe('Nessuno ha confermato in tempo');
    expect(reason('script.memory')).toBe('Problema con uno script');
    expect(reason('from.the_future')).toBe(UNKNOWN);
  });

  it('keeps the name of a function or a specialist it does not know', () => {
    const { tool, specialist } = words();
    expect(tool('istat.outcome.fetch')).toBe('Esiti ISTAT');
    expect(tool('istat.month.send')).toBe("Invia il mese all'ISTAT");
    expect(tool('future.tool')).toBe('future.tool');
    expect(specialist('cleaning')).toBe('Pulizie e fornitori');
    expect(specialist('future')).toBe('future');
    expect(specialist(null)).toBe('Coordinatore');
  });

  it('writes numbers and times in the language of the person', async () => {
    const it = words();
    expect([it.number(5900), it.number(2_410_000), it.number(null)]).toEqual(['5.900', '2.410.000', '—']);
    expect([it.duration(400), it.duration(14_000), it.duration(90_000), it.duration(9_000_000), it.duration(null)]).toEqual(['0,4 s', '14 s', '2 min', '2,5 h', '—']);
    expect(it.minutes(6, 'long')).toBe('6 minuti');
    await i18n.changeLanguage('en');
    expect(words().number(5900)).toBe('5,900');
  });

  it('says when an alarm began in the time of Italy', () => {
    freezeClock('2026-12-25T08:42:00Z');
    const { moment } = words();
    expect(moment('2026-12-25T06:40:00Z', 'first')).toBe('da oggi alle 07:40');
    expect(moment('2026-12-24T20:15:00Z', 'first')).toBe('da ieri alle 21:15');
    expect(moment('2026-12-25T08:30:00Z', 'last')).toBe('ultimo alle 09:30');
    expect(moment('2026-12-08T09:00:00Z')).toBe('8 dicembre alle 10:00');
  });
});
