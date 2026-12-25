import { describe, expect, it } from 'vitest';
import type { AgentEvaluationCase } from '@/types/agent-health.types';
import { caseOutcome, enoughRight, oneOf, pageOf, percentOf, rightPercent, roundPath, shortTrace, traceHref, worstFirst } from '../health-model';

const result = (key: string, passed: boolean, errorCode: string | null): AgentEvaluationCase =>
  ({ key, specialist: 'guests', passed, expected: 'done', actual: 'done', tools: [], questions: 0, tokens: 0, ms: 0, errorCode });

describe('agent health model', () => {
  it('opens a trace only from a real https address', () => {
    expect(traceHref('https://tracce.example.com/x')).toBe('https://tracce.example.com/x');
    for (const url of [null, '', 'http://tracce.example.com/x', 'javascript:alert(1)', '/relative', 'not an address']) expect(traceHref(url)).toBeNull();
  });

  it('never rounds a round up to its target', () => {
    expect(rightPercent({ right: 896, cases: 1000 })).toBe(89);
    expect(rightPercent({ right: 11, cases: 12 })).toBe(92);
    expect(enoughRight({ right: 99, cases: 110 })).toBe(true);
    expect(enoughRight({ right: 0, cases: 0 })).toBe(false);
    expect(rightPercent({ right: 54, cases: 60 })).toBe(90);
    expect(rightPercent({ right: 0, cases: 0 })).toBeNull();
    expect(percentOf(391, 482)).toBe(81);
    expect(percentOf(0, 0)).toBeNull();
  });

  it('tells a wrong answer from an answer that never came and from a case never run', () => {
    expect(caseOutcome({ passed: true, errorCode: null })).toBe('right');
    for (const code of ['provider_error', 'case_timeout', 'case_error']) expect(caseOutcome({ passed: false, errorCode: code })).toBe('noAnswer');
    expect(caseOutcome({ passed: false, errorCode: 'not_run' })).toBe('notRun');
    for (const code of ['wrong_outcome', 'out_of_limits', 'from_the_future', null]) expect(caseOutcome({ passed: false, errorCode: code })).toBe('wrong');
  });

  it('puts the cases to look at first', () => {
    const cases = [result('a', true, null), result('b', false, 'not_run'), result('c', false, 'provider_error'), result('d', false, 'wrong_tools')];
    expect(worstFirst(cases).map(({ key }) => key)).toEqual(['d', 'c', 'b', 'a']);
  });

  it('reads the address without trusting it', () => {
    expect(oneOf('month', ['day', 'week', 'month'], 'week')).toBe('month');
    expect(oneOf('year', ['day', 'week', 'month'], 'week')).toBe('week');
    expect(['3', '0', '-1', '1.5', 'x', null].map(pageOf)).toEqual([3, 1, 1, 1, 1, 1]);
    expect(roundPath('a/b')).toBe('/app/admin/agents?tab=tests&round=a%2Fb');
    expect(shortTrace('4bf92f3577b34da6a3ce929d0e0e4736')).toBe('4bf92f35…4736');
    expect(shortTrace('short')).toBe('short');
  });
});
