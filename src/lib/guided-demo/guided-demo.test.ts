import { AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TodoActivity } from '@/api/internal-activities.api';
import type { ServiceRequest } from '@/types/service-request';
import * as demoConfig from '@/config/demo.config';
import type { Booking, PagedResult, Routine } from '@/types';
import type { AgentFlowDetail, AgentFlowSummary, AgentOverview, AgentRequestState, AgentRunDetail, AgentRunSummary, AgentTemplate, AgentWebhookTarget } from '@/types/agents.types';
import type { RevenueStrategy } from '@/types/revenue-strategy.types';
import type { HostStayChangeState } from '@/types/stay-change.types';
import { invitationDestination } from '../host-invite-path';
import { guidedDemoAdapter, readGuidedFixture } from './adapter';
import { ASSISTED_ID } from './agents-data';
import { answerDemoAgents, forgetDemoAgents } from './agents-server';
import { forgetDemoRevenueStrategy } from './revenue-strategy-data';
import { SAMPLE_BOOKING_ID, sampleBooking, sampleFlat, sampleLease, sampleVilla } from './scenario';
import { ACCEPTED_BOOKING_ID, directBookings, forgetDemoOffer, OFFER_BOOKING_ID } from './stay-offer-data';

const day = '2028-02-29';

describe('guided tour reads', () => {
  it('resolves the same incomplete arrival from the home and the booking detail across a month boundary', () => {
    const booking = sampleBooking(day);
    expect(readGuidedFixture('/dashboard/today', 'short-stay', day)).toMatchObject({
      today: day, arrivals: { count: 1, items: [{ bookingId: booking.id, propertyId: sampleVilla.id,
        checkInDate: day, checkOutDate: '2028-03-02', checkIn: { state: 'InProgress', dataComplete: false } }] },
    });
    expect(readGuidedFixture(`/bookings/${booking.id}`, 'short-stay', day)).toEqual(booking);
    expect(readGuidedFixture(`/bookings/${booking.id}/checkin-session`, 'short-stay', day))
      .toMatchObject({ status: 'InCompilazione', canIssueLink: false });
  });

  it('keeps host areas separate and identifies the lease of the long-rent property', () => {
    expect(readGuidedFixture('/dashboard/today', 'long-term', day)).toBeUndefined();
    expect(readGuidedFixture('/leases', 'short-stay', day)).toBeUndefined();
    expect(readGuidedFixture('/dashboard/today', 'supplier', day)).toBeUndefined();
    expect(readGuidedFixture('/leases', 'long-term', day)).toEqual([sampleLease(day)]);
    expect(readGuidedFixture('/properties', 'dual', day, { mode: 'long' })).toEqual([sampleFlat]);
  });

  it('rejects unknown reads and every write locally', async () => {
    const headers = new AxiosHeaders();
    await expect(guidedDemoAdapter({ url: '/missing', method: 'get', headers })).rejects.toMatchObject({ response: { status: 404 } });
    await expect(guidedDemoAdapter({ url: '/bookings', method: 'post', headers })).rejects.toMatchObject({ response: { status: 405 } });
  });

  it('shows staff preparation states for demo administrators and blocks provider actions', async () => {
    const path = '/admin/octorate-preparation';
    const headers = new AxiosHeaders();
    expect(readGuidedFixture(path, 'short-stay', day)).toBeUndefined();
    expect(readGuidedFixture(path, 'admin', day)).toMatchObject([
      { status: 'WaitingForLicense', supplierReference: null, errorCode: null },
      { status: 'WaitingForLicense', supplierReference: 'TEST-TICKET-01', errorCode: 'octorate_auth_failed',
        lastFailedOperation: 'ReadAccommodation', lastUpstreamStatusCode: 403 },
      { status: 'WaitingForLicense', supplierReference: 'TEST-TICKET-01', errorCode: 'octorate_preparation_license_inactive',
        verifiedLicenseTier: 'FREE', verifiedRoomsLimit: 0, inventoryRoomCount: 0, licenseBlockReason: 'FreeTier' },
      { status: 'Ready' },
    ]);
    await expect(guidedDemoAdapter({ url: `${path}/TEST-B/resume`, method: 'post', headers }))
      .rejects.toMatchObject({ response: { status: 405 } });
  });

  it('shows the health of the agents to demo administrators, with every write blocked', async () => {
    const headers = new AxiosHeaders();
    expect(readGuidedFixture('/public/features', 'admin', day)).toEqual({ agentObservability: true });
    expect(readGuidedFixture('/admin/agents/health', 'short-stay', day)).toBeUndefined();
    expect(readGuidedFixture('/admin/agents/health', 'admin', day, { period: 'month' })).toMatchObject({ period: 'month', totals: { runs: 482 } });
    expect(readGuidedFixture('/admin/agents/evaluations', 'admin', day)).toMatchObject({ allowed: false, reasonCode: 'not_enabled' });
    expect(readGuidedFixture('/admin/agents/evaluations/missing', 'admin', day)).toBeUndefined();
    await expect(guidedDemoAdapter({ url: '/admin/agents/evaluations', method: 'post', headers })).rejects.toMatchObject({ response: { status: 405 } });
  });
});

describe('the revenue strategy in the demo', () => {
  const path = '/orgs/me/revenue-strategy';
  const send = async (method: string, url: string, body?: unknown): Promise<RevenueStrategy> =>
    (await guidedDemoAdapter({ method, url, headers: new AxiosHeaders(), data: body === undefined ? undefined : JSON.stringify(body) })).data as RevenueStrategy;

  beforeEach(() => {
    vi.spyOn(demoConfig, 'getDemoProfileKey').mockReturnValue('short-stay');
    forgetDemoRevenueStrategy();
  });
  afterEach(() => vi.restoreAllMocks());

  it('keeps the values and the houses that were changed', async () => {
    const { houses, periods, updatedAt, updatedBy, ...values } = await send('get', path);
    expect([houses.length, periods.length, updatedAt, updatedBy?.displayName]).toEqual([4, 3, '2026-12-27T09:00:00Z', 'Marta R.']);
    const [first, second] = houses;
    await send('put', path, { ...values, priority: 'fill', houses: [{ propertyId: second.propertyId, priceFloor: 75, priceCeiling: null }] });
    expect(await send('get', path)).toMatchObject({ priority: 'fill', targetOccupancyPercent: 70, houses: [first, { ...second, priceFloor: 75, priceCeiling: null }, houses[2], houses[3]], periods });
  });

  it('takes, changes and removes a period', async () => {
    const fair = { name: 'Fiera TEST', from: '2027-03-01', to: '2027-03-05', demand: 'high', propertyIds: null };
    const [created] = (await send('post', `${path}/periods`, fair)).periods;
    expect(created).toMatchObject(fair);
    expect((await send('put', `${path}/periods/${created.id}`, { ...fair, demand: 'low' })).periods[0]).toEqual({ ...created, demand: 'low' });
    expect((await send('delete', `${path}/periods/${created.id}`)).periods).toHaveLength(3);
    await expect(send('delete', `${path}/periods/${created.id}`)).rejects.toMatchObject({ response: { status: 404 } });
  });
});

describe('the offer to a guest in the guided tour', () => {
  const headers = new AxiosHeaders();
  const send = async <TData>(method: string, url: string, params?: Record<string, string>): Promise<TData> => (await guidedDemoAdapter({ method, url, headers, params })).data as TData;
  const offers = `/bookings/${OFFER_BOOKING_ID}/guest-stay-change`;

  beforeEach(() => {
    vi.spyOn(demoConfig, 'getDemoProfileKey').mockReturnValue('short-stay');
    forgetDemoOffer();
  });
  afterEach(() => vi.restoreAllMocks());

  it('is about a direct booking that has not started, with a price that follows its nights', () => {
    const [booking, accepted] = directBookings(day);
    expect(booking).toMatchObject({ id: OFFER_BOOKING_ID, source: 'Direct', status: 'Confirmed', checkInDate: '2028-03-05', checkOutDate: '2028-03-08', totalPrice: 540 });
    expect(booking.guest).toMatchObject({ lastName: '(TEST)', email: 'greta@example.com' });
    expect(readGuidedFixture(`/bookings/${booking.id}`, 'short-stay', day)).toEqual(booking);
    expect(readGuidedFixture('/bookings', 'short-stay', day)).toEqual([sampleBooking(day), booking, accepted]);
  });

  it('waits for at most a day, and stays withdrawn after the host takes it back', async () => {
    const { offer, pending, lastOffer } = await send<HostStayChangeState>('get', offers);
    expect([pending, lastOffer]).toEqual([null, null]);
    expect(offer).toMatchObject({ previousTotal: 540, newTotal: 720 });
    const hours = (Date.parse(offer!.expiresAt) - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(0);
    expect(hours).toBeLessThanOrEqual(24);

    await send('post', `${offers}/offer/${offer!.id}/withdraw`);
    expect(await send('get', offers)).toMatchObject({ pending: null, offer: null, lastOffer: { id: offer!.id, status: 'withdrawn', total: 720 } });
    expect(await send('get', `/bookings/${SAMPLE_BOOKING_ID}/guest-stay-change`)).toEqual({ pending: null, offer: null, lastOffer: null });
    await expect(send('post', `${offers}/offer/another/withdraw`)).rejects.toMatchObject({ response: { status: 405 } });
  });

  it('tells the host of the guest who accepted, and opens the booking already changed', async () => {
    const { items } = await send<{ items: { type: string; entityId: string }[] }>('get', '/me/notifications');
    expect(items[0]).toMatchObject({ type: 'guest-stay-offer-accepted', entityId: ACCEPTED_BOOKING_ID });
    const { checkInDate: checkIn, checkOutDate: checkOut, totalPrice: total } = await send<Booking>('get', `/bookings/${ACCEPTED_BOOKING_ID}`);
    expect(await send('get', `/bookings/${ACCEPTED_BOOKING_ID}/guest-stay-change`)).toMatchObject({ offer: null, lastOffer: { status: 'accepted', checkIn, checkOut, total } });
  });

  it('comes with a file of the bookings of the list, with the columns asked for', async () => {
    const { items } = await send<PagedResult<Booking>>('get', '/bookings/search');
    const lines = async (params?: Record<string, string>) => new TextDecoder().decode(new Uint8Array(await (await send<Blob>('get', '/bookings/export', params)).arrayBuffer())).trim().split('\r\n');
    expect(await lines({ columns: 'email,code' })).toEqual(['Email dell’ospite;Codice', ...items.map(({ bookingCode, guest }) => `${guest.email};${bookingCode}`)]);
    expect(await lines({ columns: 'dates,checkIn' })).toEqual(['Arrivo;Partenza;Notti', ...items.map(() => expect.stringMatching(/^\d{4}-\d{2}-\d{2};\d{4}-\d{2}-\d{2};\d$/))]);
    expect((await lines())[0].split(';')).toHaveLength(14);
  });
});

describe('the agents in the guided tour', () => {
  const headers = new AxiosHeaders();
  const ask = async <TData>(method: string, url: string, body?: object): Promise<TData> => (await guidedDemoAdapter({ method, url: `/agents/${url}`, headers, data: body && JSON.stringify(body) })).data as TData;

  beforeEach(() => {
    vi.spyOn(demoConfig, 'getDemoProfileKey').mockReturnValue('short-stay');
    forgetDemoAgents();
  });
  afterEach(() => vi.restoreAllMocks());

  it('are on for who rents for short stays, with an answer for each of their screens', async () => {
    expect(readGuidedFixture('/public/features', 'short-stay', day)).toMatchObject({ agentEngine: true, agentImprovement: true, agentBrowser: false, agentSpidAccess: false });
    expect(readGuidedFixture('/public/features', 'long-term', day)).toEqual({});
    for (const part of ['flows', 'runs', 'memory', 'suggestions', 'notices', 'improvements', 'webhook-targets', 'portals']) expect((await ask<unknown[]>('get', part)).length, part).toBeGreaterThan(0);
    const overview = await ask<AgentOverview>('get', 'overview');
    expect(overview.questions.map(({ question }) => question?.input?.kind ?? question?.code)).toEqual(['amount', 'priceProposal', 'istat.send_direct']);
    for (const { id } of await ask<AgentFlowSummary[]>('get', 'flows')) expect((await ask<AgentFlowDetail>('get', `flows/${id}`)).steps.length).toBeGreaterThan(0);
    for (const { id } of await ask<AgentRunSummary[]>('get', 'runs')) expect((await ask<AgentRunDetail>('get', `runs/${id}`)).steps.length).toBeGreaterThan(0);
  });

  it('carry only invented people and addresses', async () => {
    const everything = JSON.stringify(await Promise.all(['flows', 'runs', 'memory', 'suggestions', 'notices', 'improvements', 'portals', 'portals/sites'].map((part) => ask('get', part))));
    expect(everything).toContain('(TEST)');
    expect(everything.match(/[\w.-]+@[\w.-]+/g) ?? []).toEqual((everything.match(/[\w.-]+@example\.com/g) ?? []));
  });

  it('take a job from the words to the flow at work', async () => {
    const before = (await ask<AgentFlowSummary[]>('get', 'flows')).length;
    const asked = await ask<AgentRequestState>('post', 'requests', { text: 'Fai trovare la casa pronta' });
    expect(asked.status).toBe('asking');
    expect((await ask<AgentRequestState>('post', `requests/${asked.id}/answers`, { answer: 'anna', questionId: asked.question?.id })).status).toBe('proposal');
    expect((await ask<AgentRequestState>('post', `requests/${asked.id}/confirm`, { choice: 'create' })).test?.cases).toHaveLength(3);
    const done = await ask<AgentRequestState>('post', `requests/${asked.id}/confirm`, { choice: 'create', autonomy: 'ask' });
    expect(done).toMatchObject({ status: 'done', result: { kind: 'flow' } });
    expect(await ask('get', `flows/${done.result?.flowId}`)).toMatchObject({ status: 'active', autonomy: 'ask' });
    expect(await ask('get', 'flows')).toHaveLength(before + 1);
    expect(await ask('post', `requests/${asked.id}/confirm`, { choice: 'create', autonomy: 'ask' })).toEqual(done);
    expect(await ask('get', 'flows')).toHaveLength(before + 1);
  });

  it('take an answer only for the question of now, and close a request that is cancelled', async () => {
    const asked = await ask<AgentRequestState>('post', 'requests', { text: 'Fai trovare la casa pronta' });
    const answers = `requests/${asked.id}/answers`;
    for (const questionId of [undefined, 'demo-question-other']) {
      await expect(ask('post', answers, { answer: 'anna', questionId })).rejects.toMatchObject({ response: { status: 409, data: { code: 'agent_request_question_changed' } } });
    }
    expect(await ask('get', `requests/${asked.id}`)).toEqual(asked);
    expect(await ask('post', `requests/${asked.id}/confirm`, { choice: 'cancel' })).toMatchObject({ id: asked.id, status: 'done', result: null });
  });

  it('say of each job until when it can be answered and what can still be done with it', async () => {
    const jobs = await Promise.all((await ask<AgentRunSummary[]>('get', 'runs')).map(({ id }) => ask<AgentRunDetail>('get', `runs/${id}`)));
    for (const job of jobs) expect(job, job.id).toMatchObject({ deadline: expect.any(String), canCancel: job.status !== 'done', canResume: false });
    for (const { question } of jobs) if (question) expect(question.deadline).toEqual(expect.any(String));
    expect(jobs.find(({ question }) => question?.input?.kind === 'amount')?.question?.input).toMatchObject({ currency: 'EUR' });
    expect(await ask('post', 'runs/demo-run-price/take-over')).toMatchObject({ status: 'handedOver', canCancel: false, canResume: true, assignee: { isMe: true } });
    expect(await ask('post', 'runs/demo-run-price/resume')).toMatchObject({ status: 'running', canCancel: true, canResume: false, assignee: null });
    expect(await ask('post', 'runs/demo-run-price/cancel')).toMatchObject({ status: 'cancelled', canCancel: false, canResume: false });
  });

  it('start a job on the case the visitor chose', async () => {
    expect(await ask('post', 'flows/demo-flow-cleaning/run', { subjectType: 'booking', subjectId: SAMPLE_BOOKING_ID })).toMatchObject({ subject: { type: 'booking', id: SAMPLE_BOOKING_ID } });
    expect(await ask('post', 'flows/demo-flow-cleaning/run', { subjectType: 'property', subjectId: sampleVilla.id })).toMatchObject({ subject: { type: 'property', id: sampleVilla.id } });
  });

  it('take a ready flow to work without any question, and say when the same is already on', async () => {
    const ready = await ask<AgentTemplate[]>('get', 'templates');
    expect(ready.map(({ key }) => key)).toEqual(['cleanings-between-stays', 'one-more-night', 'house-guide', 'receipts-and-submissions', 'istat-month', 'pay-supplier-after-check']);
    expect(ready.find(({ key }) => key === 'istat-month')).toMatchObject({ usesAi: false, kinds: ['script', 'builtin'] });
    const started = await ask<AgentRequestState>('post', 'templates/istat-month');
    expect(started).toMatchObject({ status: 'proposal', question: null, proposal: { name: 'ISTAT del mese' } });
    expect((await ask<AgentRequestState>('post', `requests/${started.id}/confirm`, { choice: 'create' })).test?.cases).toEqual([]);
    const done = await ask<AgentRequestState>('post', `requests/${started.id}/confirm`, { choice: 'create', autonomy: 'ask' });
    expect(await ask('get', `flows/${done.result?.flowId}`)).toMatchObject({ name: 'ISTAT del mese', status: 'active', autonomy: 'ask', usesAi: false });
    expect((await ask<AgentRequestState>('post', 'templates/cleanings-between-stays')).messages.at(-1)?.text).toContain('Hai già «Pulizie tra i soggiorni», acceso');
    await expect(ask('post', 'templates/unknown')).rejects.toMatchObject({ response: { status: 404, data: { code: 'agent_template_not_found' } } });
  });

  it('keep the reason of a no in the story of the job', async () => {
    const closed = await ask<AgentRunDetail>('post', 'runs/demo-run-price/answer', { waitId: 'demo-wait-price', option: 'reject', reason: 'Troppo caro' });
    expect(closed.steps.at(-1)).toMatchObject({ title: 'Hai risposto: Rifiuta', detail: 'Che cosa non andava: Troppo caro' });
  });

  it('lead from a payment that is ready to the job where the visitor would pay', async () => {
    const activities = readGuidedFixture('/me/activities', 'short-stay', day) as TodoActivity[];
    const payment = activities.find(({ activityType }) => activityType === 'SupplierPaymentReady');
    expect(payment).toMatchObject({ action: 'PaySupplier', entityType: 'ServiceRequest' });
    const job = readGuidedFixture(`/service-requests/${payment?.entityId}`, 'short-stay', day) as ServiceRequest;
    expect(job).toMatchObject({ status: 'Completato', paymentMode: 'Manual', hostAction: { kind: 'markPaid' }, price: { finalAmountCents: 7000 } });
    // What the to-do says of the check is what the page shows: five photos and the whole list.
    expect(payment?.reason).toContain(`${job.workPhotos?.length} foto su 5, lista completa`);
    expect(job.checklist?.every(({ done }) => done)).toBe(true);
    for (const { url } of job.workPhotos!) expect(readGuidedFixture(url.replace('/api', ''), 'short-stay', day)).toMatchObject({ type: 'image/svg+xml' });
    expect((await ask<AgentRunDetail>('get', 'runs/demo-run-payment')).steps.at(-1)?.proof).toEqual([{ kind: 'payment', url: `/app/short-rent/interventions/${payment?.entityId}` }]);
  });

  it('close a job with the answer, and move to a better version and back', async () => {
    expect(await ask('post', 'runs/demo-run-price/answer', { waitId: 'demo-wait-price', option: 'approve', value: 65 })).toMatchObject({ status: 'done', question: null });
    expect((await ask<AgentOverview>('get', 'overview')).questions).toHaveLength(2);
    expect(await ask('post', 'improvements/demo-improvement/accept')).toEqual({ version: 3 });
    expect(await ask('get', 'improvements')).toMatchObject([{ id: 'demo-less-ai', saving: { before: 5400, after: 2100 } }]);
    expect(await ask('post', 'flows/demo-flow-cleaning/restore', { version: 2 })).toMatchObject({ version: 2, versions: [{ number: 3, active: false, canRestore: true }, { number: 2, active: true }, { number: 1 }] });
    expect((await ask<AgentFlowDetail>('post', 'flows/demo-flow-cleaning/restore', { version: 1 })).steps.map(({ kind }) => kind)).toEqual(['routine']);
  });

  it('open a flow to another program with a key that can be taken back, and an address to the data of the guests only with its own yes', async () => {
    const hook = 'flows/demo-flow-delivery/webhook';
    expect(await ask('get', hook)).toMatchObject({ hasKey: true });
    await ask('delete', `${hook}-key`);
    expect(await ask('get', hook)).toMatchObject({ hasKey: false, lastArrivalAt: null });
    expect(await ask('post', `${hook}-key`)).toMatchObject({ key: expect.stringContaining('TEST') });
    expect(await ask('get', hook)).toMatchObject({ hasKey: true });
    const target = await ask<AgentWebhookTarget>('post', 'webhook-targets', { host: 'https://magazzino.example.com/ordini' });
    expect(target).toMatchObject({ host: 'magazzino.example.com', confirmedAt: null, includesGuests: false });
    expect(await ask('post', `webhook-targets/${target.id}/confirm`, { includesGuests: false })).toMatchObject({ confirmedAt: expect.any(String), guestsConfirmedAt: null });
    expect(await ask('post', `webhook-targets/${target.id}/confirm`, { includesGuests: true })).toMatchObject({ includesGuests: true, guestsConfirmedAt: expect.any(String) });
    expect(await ask('post', `webhook-targets/${target.id}/secret`)).toMatchObject({ secret: expect.stringContaining('TEST') });
  });

  it('connect to an assistant only after the visitor allows it, and stop when the yes is taken back', async () => {
    expect(readGuidedFixture('/public/features', 'short-stay', day)).toMatchObject({ agentMcp: true });
    expect(await ask('get', 'mcp')).toMatchObject({ available: false, url: null, allowed: false, canManage: true, reasonCode: 'org_off' });
    expect(await ask('put', 'mcp', { allowed: true })).toMatchObject({ available: true, url: 'https://api.example.com/mcp', reasonCode: null });
    expect(await ask('get', 'mcp')).toMatchObject({ allowed: true });
    expect(await ask('put', 'mcp', { allowed: false })).toMatchObject({ available: false, url: null, reasonCode: 'org_off' });
  });

  it('keep a routine written from a model as a flow of one step, until it is deleted', async () => {
    const send = async <TData>(method: string, url: string, body?: object): Promise<TData> => (await guidedDemoAdapter({ method, url, headers, data: body && JSON.stringify(body) })).data as TData;
    const { id } = await send<Routine>('post', '/routines', { name: 'Avviso di prova (TEST)', eventType: 'CheckinOccurred', actions: [{ type: 'CreateCleaningRequest' }], testMode: true, active: true });
    const flow = (await ask<AgentFlowSummary[]>('get', 'flows')).find(({ routineId }) => routineId === id);
    expect(flow).toMatchObject({ name: 'Avviso di prova (TEST)', status: 'testing', usesAi: false, stepKinds: [{ kind: 'routine' }] });
    await send('put', `/routines/${id}/active`, { active: false });
    expect(await ask('get', `flows/${flow?.id}`)).toMatchObject({ status: 'paused' });
    await send('delete', `/routines/${id}`);
    expect((await ask<AgentFlowSummary[]>('get', 'flows')).some(({ routineId }) => routineId === id)).toBe(false);
    expect(await send<Routine[]>('get', '/routines')).toHaveLength(1);
    expect(await send<unknown[]>('get', '/routines/demo-cleaning/executions')).toHaveLength(1);
  });

  it('send the month to the region only after a yes, through the direct link and without a site or SPID', async () => {
    const job = await ask<AgentRunDetail>('get', 'runs/demo-run-istat');
    expect(job.question).toMatchObject({ code: 'istat.send_direct', input: null, options: [{ key: 'approve' }, { key: 'reject' }] });
    const inJanuary = answerDemoAgents({ method: 'get', path: '/agents/runs/demo-run-istat', params: {}, body: {} }, '2027-01-03')?.data as AgentRunDetail;
    expect(inJanuary.question?.title).toBe("Invio alla Regione l'ISTAT di dicembre 2026?");
    // The direct link is proven only for the province of Como: the tour may show it only there, and says so.
    expect(sampleVilla.city).toBe('Como');
    expect(job.steps[0].detail).toContain('in provincia di Como');
    const flow = await ask<AgentFlowDetail>('get', `flows/${job.flowId}`);
    expect(flow.asks).toEqual(['Prima di ogni invio alla Regione']);
    expect(Date.parse(job.question!.deadline!)).toBeLessThan(Date.parse(job.deadline!));
    expect([...job.steps, ...flow.steps].map(({ kind }) => kind)).not.toContain('browser');
    expect(await ask('post', 'runs/demo-run-istat/answer', { waitId: 'demo-wait-istat', option: 'approve' })).toMatchObject({ status: 'done', question: null });
    for (const part of ['flows', 'runs', 'templates', 'notices', 'suggestions', 'memory', 'improvements']) expect(JSON.stringify(await ask('get', part)), part).not.toMatch(/SPID|sito della Regione/i);
  });

  it('open the page of a site without keeping what is typed', async () => {
    const site = `portals/${ASSISTED_ID}/assisted-session`;
    expect(await ask('post', site, { width: 700, height: 900 })).toMatchObject({ state: 'open' });
    await ask('post', `${site}/input`, { kind: 'type', value: 'parola-di-prova' });
    expect(await ask('get', site)).toMatchObject({ state: 'open' });
    await ask('post', `${site}/input`, { kind: 'key', value: 'Enter' });
    expect(await ask('get', site)).toMatchObject({ state: 'signedIn' });
    await ask('post', 'portals', { portalKey: 'demo-bills', username: 'prova', password: 'parola-di-prova' });
    expect(JSON.stringify(await ask('get', 'portals'))).not.toContain('parola-di-prova');
  });

  it('answer no other profile', async () => {
    vi.mocked(demoConfig.getDemoProfileKey).mockReturnValue('long-term');
    await expect(ask('get', 'flows')).rejects.toMatchObject({ response: { status: 404 } });
    await expect(ask('post', 'requests', { text: 'x' })).rejects.toMatchObject({ response: { status: 405 } });
  });
});

describe('invitation from the public example', () => {
  const allowed = ['https://app.example.test'];
  it('opens the existing invitation handler without forwarding query parameters', () => {
    expect(invitationDestination('https://app.example.test/invito-host/example-token?utm_source=test', allowed))
      .toBe('https://app.example.test/invito-host/example-token');
  });
  it.each(['https://other.example.test/invito-host/example-token', 'https://app.example.test/signup',
    'https://app.example.test/invito-host/short', 'https://app.example.test/invito-host/some%2Fother%2Fpath'])(
    'refuses an unrelated domain, route or malformed invitation (%s)', input => {
    expect(invitationDestination(input, allowed)).toBeNull();
  });
});

it('links the open task, notification and history to the same arrival', () => {
  const booking = sampleBooking(day);
  const read = (path: string) => readGuidedFixture(path, 'short-stay', day);
  expect(read('/me/activities')).toMatchObject([{ entityId: booking.id, activityType: 'CheckInPending' }, { activityType: 'SupplierPaymentReady' }]);
  expect(read('/me/activities/count')).toEqual({ count: 1 });
  expect(read('/me/notifications')).toMatchObject({ items: [{ entityId: ACCEPTED_BOOKING_ID, readAt: null }, { entityId: booking.id, readAt: null }] });
  expect(read('/me/notifications/unread-count')).toEqual({ count: 2 });
  expect(read(`/bookings/${booking.id}/timeline`)).toMatchObject({ bookingId: booking.id,
    events: expect.arrayContaining([expect.objectContaining({ kind: 'CheckInLinkSent', state: 'Current' })]) });
});
