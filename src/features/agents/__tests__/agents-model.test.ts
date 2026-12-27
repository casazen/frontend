import { describe, expect, it } from 'vitest';
import {
  ANNA, ARRIVAL_FLOW, AGENTS_NOW, CLEANING_FLOW, FLOWS, LINEN_FLOW, ME, NO_CREDIT, NOBODY_RUN, PRICES_FLOW, RECEIPTS_FLOW, REVIEW_FLOW, SETTINGS, flowDetail, runDetail,
} from '@/test/agents-fixtures';
import type { AgentFlowTrigger } from '@/types/agents.types';
import {
  NO_FLOW_FILTERS, amountInput, askText, attemptsOf, autonomyRows, caseOf, currencyName, deadlineText, euros, filterFlows, flowAuthor, flowChips, flowProgress, isOutOfCredit, isRoutineOnly,
  matchesRunFilter, matchesRunText, mayAnswer, momentText, needsPerson, orderedOptions, parseAmount, routineVersionOf, guestsYes, isReadInRun, scriptParts, storyTime, webhookHost,
} from '../agents-model';

const NOW = new Date(AGENTS_NOW);

describe('the parts of a flow', () => {
  it('counts agents and checks together, in the order of the boards, and leaves out the confirmation when there is something else', () => {
    expect(flowChips(CLEANING_FLOW.stepKinds)).toEqual([{ kind: 'routine', count: 1 }, { kind: 'agents', count: 2 }]);
    expect(flowChips(LINEN_FLOW.stepKinds)).toEqual([{ kind: 'script', count: 1 }, { kind: 'webhook', count: 1 }]);
    expect(flowChips([{ kind: 'confirm', label: '' }])).toEqual([{ kind: 'confirm', count: 1 }]);
  });

  it('recognizes a flow that is still only its routine', () => {
    expect(isRoutineOnly(ARRIVAL_FLOW)).toBe(true);
    expect(isRoutineOnly(CLEANING_FLOW)).toBe(false);
    expect(isRoutineOnly(PRICES_FLOW)).toBe(false);
  });

  it('goes back to the routine alone through the oldest version, only when it can come back', () => {
    const flow = flowDetail(CLEANING_FLOW);
    expect(routineVersionOf(flow)).toBe(1);
    expect(routineVersionOf(flowDetail(ARRIVAL_FLOW))).toBeNull();
    expect(routineVersionOf({ ...flow, versions: flow.versions.map((version) => ({ ...version, canRestore: version.number !== 1 })) })).toBeNull();
    expect(routineVersionOf(flowDetail(PRICES_FLOW))).toBeNull();
  });
});

describe('the case a flow is started on by hand', () => {
  it.each<[string, AgentFlowTrigger[], ReturnType<typeof caseOf>]>([
    ['nothing said', [], 'booking'],
    ['a request', [{ kind: 'request' }], 'booking'],
    ['a stay', [{ kind: 'event', event: 'checkoutOccurred' }], 'booking'],
    ['a day of the week', [{ kind: 'schedule', days: [5], time: '09:00' }], null],
    ['the week that starts', [{ kind: 'event', event: 'weeklyRecurrence' }], null],
    ['a day or a stay', [{ kind: 'schedule', days: [5], time: '09:00' }, { kind: 'event', event: 'checkinOccurred' }], 'booking'],
    ['the job of a supplier', [{ kind: 'event', event: 'activityCompleted' }], null],
    ['another program, with a booking', [{ kind: 'webhook', fields: ['propertyId', 'bookingId'] }], 'booking'],
    ['another program, with a home', [{ kind: 'webhook', fields: ['propertyId'] }], 'property'],
    ['another program, with neither', [{ kind: 'webhook', fields: ['amount'] }], null],
  ])('%s', (_, triggers, expected) => {
    expect(caseOf({ triggers })).toBe(expected);
  });

  it('a flow that says nothing of how it starts is started on a booking', () => {
    expect(caseOf({})).toBe('booking');
  });
});

describe('the list of the flows', () => {
  const names = (filters: Partial<typeof NO_FLOW_FILTERS>) => filterFlows(FLOWS, { ...NO_FLOW_FILTERS, ...filters }, ME.id).map(({ name }) => name);

  it('filters by state, part, author and words without accents', () => {
    expect(names({})).toHaveLength(FLOWS.length);
    expect(names({ status: 'testing' })).toEqual([PRICES_FLOW.name]);
    expect(names({ part: 'webhook' })).toEqual([LINEN_FLOW.name]);
    expect(names({ part: 'withoutAi' })).toEqual([ARRIVAL_FLOW.name, LINEN_FLOW.name, REVIEW_FLOW.name, RECEIPTS_FLOW.name]);
    expect(names({ author: 'others' })).toEqual([LINEN_FLOW.name]);
    expect(names({ author: 'casazen' })).toEqual([RECEIPTS_FLOW.name]);
    expect(names({ text: 'venerdi' })).toEqual([LINEN_FLOW.name]);
  });

  it('says who made a flow', () => {
    expect(flowAuthor(CLEANING_FLOW, ME.id)).toBe('me');
    expect(flowAuthor(CLEANING_FLOW, ANNA.id)).toBe('others');
    expect(flowAuthor(RECEIPTS_FLOW, ME.id)).toBe('casazen');
  });

  it('says how it is going: a test sends nothing, a pause has its day, the others their numbers', () => {
    expect(flowProgress(PRICES_FLOW, 'it')).toEqual({ key: 'agents.list.nothingReal' });
    expect(flowProgress(REVIEW_FLOW, 'it')).toEqual({ key: 'agents.list.stoppedSince', values: { date: '2 dicembre' } });
    expect(flowProgress(CLEANING_FLOW, 'it')).toEqual({ key: 'agents.list.succeeded', values: { done: 18, total: 20 } });
    expect(flowProgress({ ...CLEANING_FLOW, stats: { ...CLEANING_FLOW.stats, done30d: 0, total30d: 0 } }, 'it')).toEqual({ key: 'agents.list.nothingYet' });
  });
});

describe('a job CasaZen stopped', () => {
  it.each([
    ['is of who took it, even without managing the flow', { name: 'Demo User', isMe: true }, false, 'you'],
    ['is not of who manages the flow once somebody else took it', { name: 'Anna (TEST)', isMe: false }, true, 'closed'],
    ['is not theirs when who took it has no name', { name: null, isMe: false }, true, 'closed'],
    ['that nobody took waits for who manages the flow', null, true, 'you'],
    ['that nobody took is not of who only sees the flow', null, false, 'closed'],
  ] as const)('%s', (_, assignee, managesFlow, filter) => {
    const run = { status: 'handedOver', assignee } as const;
    expect((['you', 'open', 'closed'] as const).filter((value) => matchesRunFilter(run, value, managesFlow))).toEqual([filter]);
  });
});

describe('the jobs', () => {
  const nobody = { assignee: null };

  it('puts what waits for a person in its own filter', () => {
    expect(matchesRunFilter({ status: 'waitingPerson', ...nobody }, 'you', false)).toBe(true);
    expect(matchesRunFilter({ status: 'waiting', ...nobody }, 'open', true)).toBe(true);
    expect(matchesRunFilter({ status: 'waitingPerson', ...nobody }, 'open', true)).toBe(false);
    expect(matchesRunFilter({ status: 'failed', ...nobody }, 'closed', true)).toBe(true);
    expect(matchesRunText({ flowName: 'Una notte in più', subject: { label: 'Casa Brera' } }, 'PIU')).toBe(true);
    expect(matchesRunText({ flowName: 'Una notte in più', subject: null }, 'brera')).toBe(false);
  });

  it('writes times on the clock of Rome', () => {
    expect(deadlineText('2026-12-26T17:00:00Z', 'it', NOW)).toEqual({ key: 'agents.deadline.today', values: { time: '18:00' } });
    expect(deadlineText('2026-12-26T23:30:00Z', 'it', NOW)).toEqual({ key: 'agents.deadline.tomorrow', values: { time: '00:30' } });
    expect(deadlineText('2027-01-10T11:00:00Z', 'it', NOW)).toEqual({ key: 'agents.deadline.date', values: { time: '12:00', date: '10 gennaio' } });
    expect(deadlineText(null, 'it', NOW)).toBeNull();
    expect(momentText('2026-12-25T08:00:00Z', 'it', NOW)).toEqual({ key: 'agents.moment.yesterday', values: { time: '9:00' } });
    expect(storyTime('2026-12-26T08:01:00Z', 'it', NOW)).toBe('9:01');
    expect(storyTime('2026-12-22T08:00:00Z', 'it', NOW)).toEqual({ key: 'agents.moment.date', values: { time: '9:00', date: '22 dicembre' } });
  });

  it('needs a person when CasaZen ran out of ways, not when it asks a yes', () => {
    expect(needsPerson({ code: 'supplier.none_available' })).toBe(true);
    expect(needsPerson({ code: 'limit.steps' })).toBe(true);
    expect(needsPerson({ code: 'amount.over_limit' })).toBe(false);
    expect(needsPerson(null)).toBe(false);
  });

  it('collects who was asked and how many reminders went out', () => {
    expect(attemptsOf(runDetail(NOBODY_RUN))).toMatchObject({ rows: [{ who: 'Anna', answer: 'Ha rifiutato' }, { who: 'Marco', answer: 'Non ha risposto' }], reminders: 2 });
  });

  it('keeps the option that goes on for last', () => {
    expect(orderedOptions(NOBODY_RUN.question.options).map(({ key }) => key)).toEqual(['retry', 'choose']);
  });
});

describe('amounts', () => {
  it('says the money by its name', () => {
    expect(currencyName('CHF', 'it')).toBe('franchi svizzeri');
    expect(currencyName('CHF', 'en')).toBe('Swiss francs');
    expect(currencyName('GBP', 'it')).toBe('sterline britanniche');
  });

  it.each([['65', 65], ['65,50', 65.5], ['65.5', 65.5], ['65 €', 65], ['', null], ['-3', null], ['1.000,00', null], ['abc', null], ['10,555', null]])('reads «%s»', (text, value) => {
    expect(parseAmount(text)).toBe(value);
  });

  it('writes them in the language of the app, without empty cents', () => {
    expect(amountInput(65.5, 'it')).toBe('65,5');
    expect(euros(60, 'EUR', 'it').replace(/\s/g, ' ')).toBe('60 €');
    expect(euros(60.5, 'EUR', 'it').replace(/\s/g, ' ')).toBe('60,50 €');
  });
});

describe('autonomy and questions', () => {
  it('says only what the tools of the flow can do, and that paying is always for a person', () => {
    const flow = flowDetail(CLEANING_FLOW);
    expect(autonomyRows(flow, 'it').map(({ action, freedom }) => [action, freedom])).toEqual([['contact', 'alone'], ['remind', 'alone'], ['above', 'asks'], ['pay', 'always']]);
    expect(autonomyRows({ ...flow, autonomy: 'ask' }, 'it').map(({ action, freedom }) => [action, freedom])).toEqual([['contact', 'asks'], ['remind', 'asks'], ['pay', 'always']]);
    const revenue = [{ ...flow.steps[0], tools: ['calendar.outlook', 'calendar.apply_rules', 'marketing.audiences', 'marketing.prepare_campaign'] }];
    expect(autonomyRows({ ...flow, autonomy: 'ask', steps: revenue }, 'it').map(({ action }) => action)).toEqual(['stayRules', 'campaigns', 'pay']);
    expect(autonomyRows({ ...flow, autonomy: 'testOnly', steps: [] }, 'it')[0]).toEqual({ action: 'any', freedom: 'test' });
  });

  it('turns the known codes into words, keeps the words of the flow and never shows an unknown code', () => {
    const { limits } = flowDetail(CLEANING_FLOW);
    expect(askText('amount.over_limit', limits, 'it')).toMatchObject({ key: 'agents.asks.amountOver' });
    expect(askText('amount.over_limit', { ...limits, maxAmount: null }, 'it')).toEqual({ key: 'agents.asks.amount' });
    expect(askText("Nessuno disponibile a 3 ore dall'arrivo", limits, 'it')).toBe("Nessuno disponibile a 3 ore dall'arrivo");
    expect(askText('something.new', limits, 'it')).toEqual({ key: 'agents.asks.other' });
    expect(askText('toString', limits, 'it')).toEqual({ key: 'agents.asks.other' });
  });
});

describe('who may answer a question', () => {
  it.each<[string, boolean | undefined, boolean, boolean]>([
    ['who writes, when the server says yes', true, true, true],
    ['who writes, when the server does not say', undefined, true, true],
    ['nobody the server would refuse', false, true, false],
    ['nobody who only reads, whatever the server says', true, false, false],
    ['nobody who only reads, when the server does not say', undefined, false, false],
  ])('%s', (_, canAnswer, canWrite, expected) => {
    expect(mayAnswer({ canAnswer }, canWrite)).toBe(expected);
  });

  it('is asked only of a job that has a question', () => {
    expect(mayAnswer(null, true)).toBe(true);
    expect(mayAnswer(undefined, false)).toBe(false);
  });
});

describe('a question that has to be read whole', () => {
  it.each<[string, string, string | null, boolean]>([
    ['a short reason', 'amount.over_limit', 'Senza risposta contatto la persona successiva.', false],
    ['no reason', 'amount.over_limit', null, false],
    ['the words for a guest', 'guests.reply', 'Va bene, a domani!', true],
    ['the words of the guide', 'guide.save_section', 'La chiave è nella cassetta.', true],
    ['the words of the listing', 'properties.update_description', 'Casa luminosa.', true],
    ['more than a line', 'istat.send_direct', 'Arrivi 12\nPartenze 11', true],
    ['a long list', 'istat.send_direct', 'Casa '.repeat(40), true],
  ])('%s', (_, code, detail, expected) => {
    expect(isReadInRun({ code, detail })).toBe(expected);
  });
});

describe('scripts, addresses and credit', () => {
  it('splits an explanation made of «name: text» lines and leaves any other one whole', () => {
    expect(scriptParts('Legge: Gli arrivi\nConta: I letti')).toEqual([{ title: 'Legge', text: 'Gli arrivi' }, { title: 'Conta', text: 'I letti' }]);
    expect(scriptParts('Conta gli arrivi e prepara la lista.')).toEqual([]);
  });

  it.each([
    ['lavanderia.example.com', 'lavanderia.example.com'], [' https://Lavanderia.Example.com/ordini?x=1 ', 'lavanderia.example.com'], ['http://lavanderia.example.com', null],
    ['localhost', null], ['127.0.0.1', null], ['user@example.com', null], ['example.com:8080', null], ['', null],
  ])('reads the address «%s»', (text, host) => {
    expect(webhookHost(text)).toBe(host);
  });

  it('lets the data of the guests out only when both were said: that they are wanted, and yes', () => {
    const target = { id: 'target-1', host: 'lavanderia.example.com', confirmedAt: '2026-12-04T10:00:00Z', includesGuests: true, guestsConfirmedAt: null };
    expect(guestsYes(undefined)).toBeNull();
    expect(guestsYes(target)).toBeNull();
    expect(guestsYes({ ...target, guestsConfirmedAt: '2026-12-05T10:00:00Z' })).toBe('2026-12-05T10:00:00Z');
    expect(guestsYes({ ...target, includesGuests: false, guestsConfirmedAt: '2026-12-05T10:00:00Z' })).toBeNull();
  });

  it('is out of credit only when a plan with credit used it all', () => {
    expect(isOutOfCredit(NO_CREDIT)).toBe(true);
    expect(isOutOfCredit(SETTINGS.credit)).toBe(false);
    expect(isOutOfCredit({ ...NO_CREDIT, included: 0 })).toBe(false);
    expect(isOutOfCredit(undefined)).toBe(false);
  });
});
