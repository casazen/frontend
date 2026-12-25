import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTIVATED, ALREADY_DONE, ASKS_WHO, CANNOT, CONFLICTS, MATCHES, MEMORY, PASSED, PROPOSES_CLEANING, TOASTER, TRIED, UPDATED, WAITS_CREDIT } from '@/test/agents-create-fixtures';
import type { AgentRequestState } from '@/types/agents.types';
import { appPath, hasStepper, isCovered, lastExchange, stageOf, stepOf } from '../builder/builder-model';
import { filterMemory, NO_MEMORY_FILTERS, originOf, subjectsOf, topicOf } from '../memory/memory-model';
import { markSuggested, nextNudge, noticeText, nudgeId, suggestedToday } from '../nudges/nudge-model';

const testing: AgentRequestState = { ...PROPOSES_CLEANING, status: 'testing' };

describe('the stage of a request', () => {
  it('follows the server', () => {
    expect(stageOf(null, null)).toBe('start');
    expect(stageOf(null, 'write')).toBe('write');
    expect(stageOf(ASKS_WHO, null)).toBe('question');
    expect(stageOf(CONFLICTS, null)).toBe('question');
    expect(stageOf(CANNOT, null)).toBe('gap');
    expect(stageOf(MATCHES, null)).toBe('match');
    expect(stageOf(PROPOSES_CLEANING, null)).toBe('steps');
    expect(stageOf(testing, null)).toBe('testing');
    expect(stageOf(TRIED, null)).toBe('test');
    expect(stageOf({ ...TRIED, test: null }, null)).toBe('autonomy');
    expect(stageOf(ACTIVATED, 'steps')).toBe('done');
  });

  it('lets the person look back at the steps without leaving the trial', () => {
    expect(stageOf(testing, 'steps')).toBe('steps');
    expect(stageOf(TRIED, 'steps')).toBe('steps');
    expect(stageOf(TRIED, 'autonomy')).toBe('autonomy');
  });

  it('proposes no change when the flow already does the job', () => {
    expect(stageOf(ALREADY_DONE, null)).toBe('covered');
    expect(isCovered({ ...MATCHES.match!, after: ` ${MATCHES.match!.before} ` })).toBe(true);
    expect(isCovered(MATCHES.match!)).toBe(false);
  });

  it('counts the four steps only where a job is being built', () => {
    expect((['question', 'steps', 'edit', 'testing', 'test', 'autonomy', 'done'] as const).map(stepOf)).toEqual([0, 1, 1, 2, 2, 3, 3]);
    expect(hasStepper('question', 'new', ASKS_WHO)).toBe(true);
    expect(hasStepper('question', 'new', CONFLICTS)).toBe(false);
    expect(hasStepper('match', 'new', MATCHES)).toBe(false);
    expect(hasStepper('steps', 'addAgent', PROPOSES_CLEANING)).toBe(false);
  });

  it('keeps the last words of the person and the answer, without the question', () => {
    const state: AgentRequestState = { ...ASKS_WHO, messages: [{ from: 'you', text: 'uno' }, { from: 'casazen', text: 'due' }, { from: 'you', text: 'tre' }, { from: 'casazen', text: 'quattro' }, { from: 'casazen', text: ASKS_WHO.question!.text }] };
    expect(lastExchange(state)).toEqual({ you: 'tre', says: ['quattro'] });
    expect(lastExchange({ ...state, messages: [] })).toEqual({ you: null, says: [] });
  });

  it('opens only pages of the app', () => {
    expect(appPath('/app/settings/operations/agents?tab=rules')).toBe('/app/settings/operations/agents?tab=rules');
    for (const address of ['https://example.com', '//example.com', '/app//example.com', '/app\\example.com', '/application', 'javascript:alert(1)', '', undefined]) expect(appPath(address)).toBeNull();
  });
});

describe('what CasaZen says by itself', () => {
  beforeEach(() => localStorage.clear());

  it('says one thing at a time, and first what already changed', () => {
    expect(nextNudge([UPDATED, ...PASSED], TOASTER)).toEqual({ kind: 'handedOver', notices: PASSED });
    expect(nextNudge([WAITS_CREDIT, UPDATED], TOASTER)).toEqual({ kind: 'notice', notice: WAITS_CREDIT });
    expect(nextNudge([], TOASTER)).toEqual({ kind: 'suggestion', suggestion: TOASTER });
    expect(nextNudge([], { ...TOASTER, status: 'snoozed' })).toBeNull();
    expect(nextNudge([], null)).toBeNull();
    expect(nudgeId({ kind: 'handedOver', notices: PASSED })).toBe(PASSED.map(({ id }) => id).join(':'));
  });

  it('suggests once a day for each person and organization', () => {
    const morning = new Date(2026, 11, 26, 8);
    markSuggested('org-1', 'me', morning);
    expect(suggestedToday('org-1', 'me', new Date(2026, 11, 26, 22))).toBe(true);
    expect(suggestedToday('org-1', 'me', new Date(2026, 11, 27, 8))).toBe(false);
    expect(suggestedToday('org-2', 'me', morning)).toBe(false);
    expect(suggestedToday('org-1', 'anna', morning)).toBe(false);
  });

  it('stays quiet when the browser gives it no way to count', () => {
    const storage = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(suggestedToday('org-1', 'me')).toBe(true);
    storage.mockRestore();
  });

  it('names the update, the missing credit and the flows of another person', () => {
    expect(noticeText([UPDATED])).toMatchObject({ title: { key: 'agents.notice.updated' }, detail: UPDATED.items[0].title });
    expect(noticeText([WAITS_CREDIT])).toMatchObject({ title: { key: 'agents.notice.toUpdate' }, detail: { key: 'agents.notice.noCredit' } });
    expect(noticeText(PASSED)).toMatchObject({ title: { key: 'agents.notice.yoursFrom', values: { count: 2, from: 'Anna (TEST)' } } });
  });

  it('names nobody when the flows come from more than one person, or the name is no longer known', () => {
    const [first, second] = PASSED;
    expect(noticeText([first, { ...second, previousOwner: { id: 'another', name: 'Marco (TEST)' } }])).toMatchObject({ title: { key: 'agents.notice.yours', values: { count: 2 } } });
    expect(noticeText([first, { ...second, previousOwner: null }])).toMatchObject({ title: { key: 'agents.notice.yours' } });
    expect(noticeText([{ ...first, previousOwner: null }])).toMatchObject({ title: { key: 'agents.notice.yours', values: { count: 1 } } });
  });
});

describe('the memory', () => {
  it('reads the topics and the origins the server writes with a capital letter', () => {
    expect(topicOf({ scope: 'GuestRequests' })).toBe('guestRequests');
    expect(topicOf({ scope: 'Unknown' })).toBe('organization');
    expect(originOf({ source: 'Observed' })).toBe('observed');
    expect(originOf({ source: 'Detto al telefono' })).toBeNull();
  });

  it('is filtered by words, topic, subject and origin together', () => {
    const ids = (filters: Partial<typeof NO_MEMORY_FILTERS>) => filterMemory(MEMORY, { ...NO_MEMORY_FILTERS, ...filters }).map(({ id }) => id);
    expect(ids({ text: 'TRASTEVERE' })).toEqual(['memory-sofa', 'memory-keys']);
    expect(ids({ topic: 'solutions' })).toEqual(['memory-receipt', 'memory-price']);
    expect(ids({ subject: 'property-1', origin: 'observed' })).toEqual(['memory-keys']);
    expect(ids({ text: 'niente di simile' })).toEqual([]);
    expect(subjectsOf(MEMORY).map(({ label }) => label)).toEqual(['Anna (TEST)', 'Casa Navigli (TEST)', 'Casa Trastevere (TEST)', 'Lavanderia (TEST)', 'Marco (TEST)']);
  });
});
