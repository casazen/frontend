import { describe, expect, it } from 'vitest';
import type { OwnerReadinessIssue } from '@/types';
import {
  cuDueDate,
  daysUntil,
  deadlineIcs,
  deadlineTone,
  deadlinesOf,
  f24DueDate,
  f24StageOf,
  journeyOf,
  urgentDeadlines,
  type TaxFacts,
} from '../close-journey-model';
import { summarize } from '../owner-accounting-model';
import { OTHER_OWNER_ID, OWNER_ID, ownerReadiness, readiness } from './owner-accounting-fixtures';

const issue = (code: string, blocking = true, ownerId: string | null = OWNER_ID): OwnerReadinessIssue => ({ code, ownerId, propertyId: null, sourceId: null, blocking });
const noTax: TaxFacts = { obligations: 0, f24: null, monthFilingState: null };
const journey = (data: ReturnType<typeof readiness>, tax: TaxFacts | null = noTax) => journeyOf(data, summarize(data), tax);

describe('the road of the month', () => {
  it('Journey_ABlockingAnomaly_MakesTheCheckTheStepToDo_AndTheOthersWait', () => {
    const data = readiness([ownerReadiness({ issues: [issue('fx_missing')], ready: false }), ownerReadiness({ ownerId: OTHER_OWNER_ID, latestStatus: 'Draft' })]);
    const result = journey(data);

    expect(result.suggested).toBe('check');
    expect(result.steps.map((step) => step.state)).toEqual(['current', 'upcoming', 'upcoming', 'done']);
    expect(result.steps[0]).toMatchObject({ left: 1, attention: true });
  });

  it('Journey_ANonBlockingWarning_DoesNotHoldTheCheck', () => {
    const data = readiness([ownerReadiness({ issues: [issue('short_let_business_presumed', false)] })]);

    expect(journey(data).steps[0]).toMatchObject({ state: 'done', left: 0, total: 1 });
  });

  it('Journey_TheStatementsAreDone_OnlyWhenEveryOpenOwnerIsPublished', () => {
    const data = readiness([
      ownerReadiness({ latestStatus: 'Approved' }),
      ownerReadiness({ ownerId: OTHER_OWNER_ID, latestStatus: 'Published' }),
    ]);
    const result = journey(data);

    expect(result.suggested).toBe('statements');
    expect(result.steps[1]).toMatchObject({ state: 'current', left: 1, total: 2 });
    expect(result.counts).toMatchObject({ approved: 1, published: 1 });
  });

  it('Journey_AClosedOwner_CountsAsDone_WhateverItsLastStatus', () => {
    const data = readiness([ownerReadiness({ status: 'Closed', latestStatus: 'Approved' }), ownerReadiness({ ownerId: OTHER_OWNER_ID, latestStatus: 'Published' })]);
    const result = journey(data);

    expect(result.steps[1].state).toBe('done');
    expect(result.steps[2]).toMatchObject({ state: 'current', left: 1 });
    expect(result.percent).toBe(88);
  });

  it('Journey_EveryOwnerClosed_AndAnF24StillToPay_LeavesOnlyTheTaxStep', () => {
    const data = readiness([ownerReadiness({ status: 'Closed' })]);
    const result = journey(data, { obligations: 168, f24: { paidAt: null, filingState: 'Generated' }, monthFilingState: 'Generated' });

    expect(result.monthDone).toBe(true);
    expect(result.allDone).toBe(false);
    expect(result.suggested).toBe('tax');
    expect(result.steps[3]).toMatchObject({ state: 'current', left: 1 });
  });

  it('Journey_AMonthWithNothing_IsEmpty_AndDone', () => {
    const result = journey(readiness([]));

    expect(result.empty).toBe(true);
    expect(result.allDone).toBe(true);
    expect(result.percent).toBe(100);
  });
});

describe('the F24 of the month', () => {
  it('F24Stage_IsToGenerate_ToPay_OrPaid_FromWhatTheServerSays', () => {
    expect(f24StageOf(noTax)).toBe('none');
    expect(f24StageOf({ ...noTax, obligations: 10 })).toBe('toGenerate');
    expect(f24StageOf({ obligations: 10, f24: { paidAt: null, filingState: 'Reviewed' }, monthFilingState: 'Reviewed' })).toBe('toPay');
    expect(f24StageOf({ obligations: 10, f24: null, monthFilingState: 'Submitted' })).toBe('paid');
    expect(f24StageOf({ obligations: 10, f24: { paidAt: '2025-02-14T10:00:00Z', filingState: 'Generated' }, monthFilingState: 'Generated' })).toBe('paid');
  });
});

describe('the deadlines', () => {
  it('Deadlines_F24IsDueOnThe16thOfTheNextMonth_AndTheCuOn16MarchOfTheNextYear', () => {
    expect(f24DueDate({ year: 2026, month: 11 })).toBe('2026-12-16');
    expect(f24DueDate({ year: 2026, month: 12 })).toBe('2027-01-16');
    expect(cuDueDate(2026)).toBe('2027-03-16');
  });

  it('Deadlines_DaysAreCountedOnTheCalendar_AndArePastAfterTheDay', () => {
    expect(daysUntil('2026-12-04', '2026-12-16')).toBe(12);
    expect(daysUntil('2026-12-16', '2026-12-16')).toBe(0);
    expect(daysUntil('2026-12-18', '2026-12-16')).toBe(-2);
  });

  it('Deadlines_TheToneGrowsAsTheDayComes', () => {
    expect(deadlineTone(20, false)).toBe('neutral');
    expect(deadlineTone(10, false)).toBe('warning');
    expect(deadlineTone(3, false)).toBe('danger');
    expect(deadlineTone(-1, false)).toBe('danger');
    expect(deadlineTone(-1, true)).toBe('success');
  });

  it('Deadlines_AreListedOnlyWhenThereIsWithholding_TheOpenOnesFirst', () => {
    const period = { year: 2026, month: 11 };
    expect(deadlinesOf({ period, today: '2026-12-04', tax: noTax, reconciliation: { obligationsTotal: 0 }, annual: null })).toEqual([]);

    const list = deadlinesOf({
      period,
      today: '2026-12-12',
      tax: { obligations: 183.18, f24: null, monthFilingState: null },
      reconciliation: { obligationsTotal: 183.18 },
      annual: { filingState: 'Generated' },
    });
    expect(list.map((deadline) => [deadline.kind, deadline.due, deadline.daysLeft, deadline.tone])).toEqual([
      ['f24', '2026-12-16', 4, 'warning'],
      ['cu', '2027-03-16', 94, 'neutral'],
    ]);
    expect(urgentDeadlines(list).map((deadline) => deadline.kind)).toEqual(['f24']);
  });

  it('Deadlines_AFiledCu_IsDone_AndNeverUrgent', () => {
    const list = deadlinesOf({ period: { year: 2026, month: 2 }, today: '2027-03-15', tax: null, reconciliation: { obligationsTotal: 10 }, annual: { filingState: 'Accepted' } });

    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ kind: 'cu', done: true, tone: 'success' });
    expect(urgentDeadlines(list)).toEqual([]);
  });
});

describe('the calendar file of a deadline', () => {
  it('DeadlineIcs_IsAnAllDayEvent_WithTwoAlarms_AndAStableUid', () => {
    const ics = deadlineIcs({ uid: 'owner-close-f24-2026-11', day: '2026-12-16', title: 'F24, ritenute di novembre', description: 'Versa entro oggi', url: 'https://app.example/x' }, new Date('2026-12-04T10:00:00Z'));

    expect(ics).toContain('UID:owner-close-f24-2026-11@casazen.it');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261216');
    expect(ics).toContain('DTEND;VALUE=DATE:20261217');
    expect(ics).toContain('SUMMARY:F24\\, ritenute di novembre');
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(ics).toContain('TRIGGER:-P3D');
    expect(ics).toContain('TRIGGER:-P1D');
    expect(ics.endsWith('\r\n')).toBe(true);
  });
});
