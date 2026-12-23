import { describe, expect, it } from 'vitest';
import type { Routine, RoutineSimulationResult } from '@/types';
import { automationIntent, cleaningRoutineOf, customRoutine, EMPTY_STEPS, stepsComplete, stepsOf, trialOutcome } from '../automation-model';

const routine = (extra: Partial<Routine>): Routine => ({
  id: 'r', orgId: 'o', name: 'Test', eventType: 'CheckinOccurred', eventConfig: '{}', conditionJson: '{}',
  actionsJson: '[{"type":"CreateCleaningRequest","config":{}}]', testMode: false, active: false, ...extra,
});
const simulated = (extra: Partial<RoutineSimulationResult>): RoutineSimulationResult => ({
  routineId: 'r', routineName: 'Test', conditionsMatched: true, wouldExecute: true, actions: [{ index: 0, type: 'NotifyTeam', wouldBlock: false }], ...extra,
});

describe('automationIntent', () => {
  it.each([
    ['automatizza le pulizie', ['cleaning']],
    ['Fai fare all’AI le risposte agli ospiti', ['replies']],
    ['automate the police reports', ['alloggiati']],
    ['automatizza pulizie e risposte', ['cleaning', 'replies']],
    ['automatizza un avviso al team per i gruppi numerosi', ['custom']],
    ['automatizza', []],
    ['Come funziona la pulizia?', null],
    ['Apri la prenotazione di Mia Test', null],
  ])('%s', (text, kinds) => expect(automationIntent(text)).toEqual(kinds));
});

describe('customRoutine', () => {
  it('is always a trial and off, with the minimums of the host as conditions', () => {
    const steps = stepsOf({ eventType: 'AfterCheckin', days: 3, action: 'NotifyTeam', minNights: 7, minGuests: null, directOnly: true }, 'Dopo 3 giorni avvisa');
    expect(stepsComplete(steps)).toBe(true);
    expect(customRoutine(steps, 'Dopo 3 giorni avvisa')).toMatchObject({
      eventType: 'AfterCheckin', eventConfig: { days: 3 }, testMode: true, active: false, actions: [{ type: 'NotifyTeam' }],
      condition: { groups: [{ operator: 'AND', rules: [{ fieldId: 'stayDuration', operator: 'greaterThan', value: 6 }, { fieldId: 'channel', operator: 'equals', value: 'Direct' }] }] },
    });
  });

  it('waits for the message template, a day in range and whole minimums', () => {
    const ready = { ...EMPTY_STEPS, event: 'BeforeCheckin' as const, action: 'MessageToGuest' as const, templateId: 't1' };
    expect(stepsComplete(ready)).toBe(true);
    expect(stepsComplete({ ...ready, templateId: '' })).toBe(false);
    expect(stepsComplete({ ...ready, days: '61' })).toBe(false);
    expect(stepsComplete({ ...ready, minNights: '0' })).toBe(false);
    expect(stepsComplete({ ...ready, event: '' })).toBe(false);
  });
});

it('goes on with the cleaning routine that works, else with the paused one', () => {
  const paused = routine({ id: 'paused' });
  expect(cleaningRoutineOf([paused, routine({ id: 'live', active: true })])?.id).toBe('live');
  expect(cleaningRoutineOf([paused])?.id).toBe('paused');
  expect(cleaningRoutineOf([routine({ actionsJson: '[{"type":"NotifyTeam"}]' })])).toBeUndefined();
});

it('never says a routine would act when it would not', () => {
  expect(trialOutcome(simulated({}))).toEqual({ would: true, cleaner: undefined });
  expect(trialOutcome(simulated({ conditionsMatched: false, wouldExecute: false, actions: [] }))).toEqual({ would: false, stopped: false });
  expect(trialOutcome(simulated({ actions: [{ index: 0, type: 'CreateCleaningRequest', wouldBlock: true, code: 'x' }] }))).toEqual({ would: false, stopped: true, code: 'x' });
  expect(trialOutcome(simulated({ code: 'routine_ai_subscription_required' }))).toMatchObject({ would: false, stopped: true });
});
