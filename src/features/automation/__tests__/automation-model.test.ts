import { describe, expect, it } from 'vitest';
import type { Routine, RoutineSimulationResult } from '@/types';
import { automationIntent, cleaningRoutineOf, customRoutine, EMPTY_STEPS, hasLiveCleaning, stepsComplete, stepsOf, trialOutcome } from '../automation-model';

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
    ['delega le pulizie all’AI', ['cleaning']],
    ['automatizza un messaggio di benvenuto 2 giorni prima dell’arrivo', ['replies', 'custom']],
    ['automatizza i saldi mancanti', ['balances']],
    ['automatizza il promemoria dei documenti', ['guestDocuments']],
    ['automatizza le polizze dei proprietari', ['ownerDocuments']],
    ['automatizza le richieste di prenotazione', ['requests']],
    ['automate unpaid balances', ['balances']],
    ['automatizza i documenti fiscali', null],
    ['Dove trovo la delega Alloggiati?', null],
    ['la questura ha un delegato?', null],
    ['Come carico la delega del proprietario?', null],
    ['delega fatturazione elettronica', null],
    ['come faccio a disattivare la routine automatizzata delle pulizie?', null],
    ['automatizza le fatture', null],
    ['automatizza la verifica dell’identità', null],
    ['Come funziona la pulizia?', null],
    ['Apri la prenotazione di Mia Test', null],
  ])('%s', (text, kinds) => expect(automationIntent(text)).toEqual(kinds));
});

describe('customRoutine', () => {
  it('keeps the wait after an event without days, and the label of the guest', () => {
    const steps = { ...EMPTY_STEPS, event: 'BookingConfirmed' as const, action: 'AddTag' as const, wait: '2', tag: ' VIP ' };
    expect(stepsComplete({ ...steps, tag: ' ' })).toBe(false);
    expect(stepsComplete({ ...steps, wait: '0' })).toBe(false);
    expect(customRoutine(steps, 'x')).toMatchObject({ actions: [{ type: 'Wait', config: { days: 2, hours: 0 } }, { type: 'AddTag', config: { tag: 'VIP' } }] });
  });

  it('is always a trial and off, with the minimums of the host as conditions', () => {
    const steps = stepsOf({ eventType: 'AfterCheckin', days: 3, action: 'NotifyTeam', minNights: 7, minGuests: null, directOnly: true }, 'Dopo 3 giorni avvisa');
    expect(stepsComplete(steps)).toBe(true);
    expect(customRoutine(steps, 'Dopo 3 giorni avvisa')).toMatchObject({
      eventType: 'AfterCheckin', eventConfig: { days: 3 }, testMode: true, active: false, actions: [{ type: 'NotifyTeam' }],
      condition: { groups: [{ operator: 'AND', rules: [{ fieldId: 'stayDuration', operator: 'greaterThan', value: 6 }, { fieldId: 'channel', operator: 'equals', value: 'Direct' }] }] },
    });
  });

  it('keeps the text of a task within what a routine accepts', () => {
    const steps = stepsOf({ eventType: 'BookingConfirmed', days: null, action: 'CreateActivity', minNights: null, minGuests: null, directOnly: false }, 'x'.repeat(200));
    expect(steps.task).toHaveLength(140);
    expect(stepsComplete({ ...steps, task: 'x'.repeat(141) })).toBe(false);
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

it('switches on again only a paused routine that asks for the cleaning and does nothing else', () => {
  expect(cleaningRoutineOf([routine({ id: 'live', active: true }), routine({ id: 'paused' })])?.id).toBe('paused');
  expect(cleaningRoutineOf([routine({ actionsJson: '[{"type":"CreateCleaningRequest"},{"type":"MessageToGuest"}]' })])).toBeUndefined();
  expect(cleaningRoutineOf([routine({ conditionJson: '{"version":1,"groups":[{"operator":"AND","rules":[]}]}' })])).toBeUndefined();
  expect(cleaningRoutineOf([routine({ eventType: 'CheckoutOccurred' })])).toBeUndefined();
  expect(hasLiveCleaning([routine({ active: true, testMode: true })])).toBe(false);
  expect(hasLiveCleaning([routine({ active: true })])).toBe(true);
  expect(cleaningRoutineOf([routine({ actionsJson: '[{"type":"NotifyTeam"}]' })])).toBeUndefined();
});

it('never says a routine would act when it would not', () => {
  expect(trialOutcome(simulated({}))).toEqual({ would: true, cleaner: undefined });
  expect(trialOutcome(simulated({ conditionsMatched: false, wouldExecute: false, actions: [] }))).toEqual({ would: false, stopped: false });
  expect(trialOutcome(simulated({ actions: [{ index: 0, type: 'CreateCleaningRequest', wouldBlock: true, code: 'x' }] }))).toEqual({ would: false, stopped: true, code: 'x' });
  expect(trialOutcome(simulated({ code: 'routine_ai_subscription_required' }))).toMatchObject({ would: false, stopped: true });
});
