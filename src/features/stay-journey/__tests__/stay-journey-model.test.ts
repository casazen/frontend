import { describe, expect, it } from 'vitest';
import type { StayJourney, StayTask, StayTaskList } from '@/types/stay-journey.types';
import { dayGroupOf, groupTasksByDay, queuePathOf, tasksFromJourney } from '../stay-journey-model';
import { readOpenTask, withTask, withoutTask } from '../task-panel-params';

const task = (overrides: Partial<StayTask>): StayTask => ({
  id: 'identity:b1', type: 'identity', bookingId: 'b1', bookingCode: 'TEST-1', guestName: 'Ospite Uno', propertyId: 'p1', propertyName: 'Villa Test',
  propertyShortCode: 'VTE', arrival: '2026-12-18', dueAt: null, actor: 'Host', arrivalBlocked: false, text: 'Da verificare', refId: null, canDecide: true,
  ...overrides,
});

describe('stay journey model', () => {
  it.each([
    ['2026-12-17', 'today'],
    ['2026-12-18', 'today'],
    ['2026-12-19', 'tomorrow'],
    ['2026-12-20', 'later'],
  ] as const)('dayGroupOf_%s_Is_%s', (day, group) => {
    expect(dayGroupOf(day, '2026-12-18')).toBe(group);
  });

  it('groupTasksByDay_DaysAfterTomorrow_AreOneGroup', () => {
    const list: StayTaskList = {
      from: '2026-12-18', to: '2026-12-31', counts: { all: 4, me: 4, guest: 0, byType: {} },
      days: [
        { day: '2026-12-18', tasks: [task({})] },
        { day: '2026-12-19', tasks: [task({ bookingId: 'b2' })] },
        { day: '2026-12-20', tasks: [task({ bookingId: 'b3' })] },
        { day: '2026-12-22', tasks: [task({ bookingId: 'b4' })] },
        { day: '2026-12-23', tasks: [] },
      ],
    };
    expect(groupTasksByDay(list, '2026-12-18').map((group) => [group.group, group.tasks.length])).toEqual([['today', 1], ['tomorrow', 1], ['later', 2]]);
  });

  it('queuePathOf_IdentityWithTheQueueOn_OpensCheckInsFilteredOnToVerify', () => {
    expect(queuePathOf('identity', true)).toBe('/app/short-rent/check-ins?filter=toVerify');
    expect(queuePathOf('identity', false)).toBe('/app/short-rent/verifications');
    expect(queuePathOf('conflict', true)).toBe('/app/short-rent/bookings/calendar');
  });

  it('tasksFromJourney_OnlyStepsWithATask_InTheOrderOfTheStay', () => {
    const journey: StayJourney = {
      bookingId: 'b1', arrivalBlocked: true, blockedReason: 'identity', blockedThresholdHours: 48, nextAction: null, pendingDecisions: 1,
      steps: [
        { key: 'payment', label: 'Pagamento', state: 'Done', actor: null, dueAt: null, text: 'Pagato', task: null },
        { key: 'checkin', label: 'Check-in online', state: 'GuestTurn', actor: 'Guest', dueAt: null, text: '1 di 3', task: 'checkin' },
        { key: 'identity', label: 'Identità', state: 'YourTurn', actor: 'Host', dueAt: null, text: 'Da verificare', task: 'identity' },
      ],
    };
    const tasks = tasksFromJourney(journey, { id: 'b1', guestName: 'Ospite', propertyId: 'p1', arrival: '2026-12-18' }, (type) => type !== 'identity');
    expect(tasks.map((item) => [item.type, item.actor, item.canDecide, item.arrivalBlocked])).toEqual([['checkin', 'Guest', true, true], ['identity', 'Host', false, true]]);
  });
});

describe('task panel address', () => {
  it('readOpenTask_TaskAndBooking_OpensThatTask', () => {
    expect(readOpenTask(new URLSearchParams('task=identity&booking=b1'))).toEqual({ type: 'identity', step: null, bookingId: 'b1' });
  });

  it('readOpenTask_StepOnTheBookingPage_OpensTheStepOfThatBooking', () => {
    expect(readOpenTask(new URLSearchParams('step=identity'), 'b9')).toEqual({ type: 'identity', step: 'identity', bookingId: 'b9' });
    expect(readOpenTask(new URLSearchParams('step=arrival'), 'b9')).toEqual({ type: null, step: 'arrival', bookingId: 'b9' });
    expect(readOpenTask(new URLSearchParams('step=identity'))).toBeNull();
  });

  it('readOpenTask_UnknownType_OpensNothing', () => {
    expect(readOpenTask(new URLSearchParams('task=other&booking=b1'))).toBeNull();
  });

  it('withTask_AndWithoutTask_KeepTheFiltersOfTheList', () => {
    const opened = withTask(new URLSearchParams('who=me&from=2026-12-16&to=2026-12-22'), 'checkin', 'b2');
    expect(opened.toString()).toBe('who=me&from=2026-12-16&to=2026-12-22&task=checkin&booking=b2');
    expect(withoutTask(opened).toString()).toBe('who=me&from=2026-12-16&to=2026-12-22');
  });
});
