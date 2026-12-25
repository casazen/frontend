import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../client';
import { agentsApi } from '../agents.api';

vi.mock('../client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const client = vi.mocked(ApiClient);
const consent = { consentTextVersion: 'spid-1', isMine: true, provider: 'provider-test', username: 'utente-test', password: 'segreto-test' };

beforeEach(() => vi.clearAllMocks());

describe('agentsApi', () => {
  it('reads the flows and the runs with their filters', () => {
    void agentsApi.overview();
    void agentsApi.flows.list({ status: 'active', kind: 'agent' });
    void agentsApi.runs.list({ flowId: 'flow-1' });
    expect(client.get.mock.calls).toEqual([['/agents/overview'], ['/agents/flows', { status: 'active', kind: 'agent' }], ['/agents/runs', { flowId: 'flow-1' }]]);
  });

  it('sends each action of a flow to its own address, with the id escaped', () => {
    void agentsApi.flows.activate('a/b');
    void agentsApi.flows.pause('flow-1');
    void agentsApi.flows.restore('flow-1', 3);
    void agentsApi.flows.duplicate('flow-1');
    void agentsApi.flows.test('flow-1');
    void agentsApi.flows.test('flow-1', 'booking-1');
    void agentsApi.flows.run('flow-1', 'booking', 'booking-1');
    expect(client.post.mock.calls).toEqual([
      ['/agents/flows/a%2Fb/activate'],
      ['/agents/flows/flow-1/pause'],
      ['/agents/flows/flow-1/restore', { version: 3 }],
      ['/agents/flows/flow-1/duplicate'],
      ['/agents/flows/flow-1/test', {}, { timeout: 120_000 }],
      ['/agents/flows/flow-1/test', { subjectId: 'booking-1' }, { timeout: 120_000 }],
      ['/agents/flows/flow-1/run', { subjectType: 'booking', subjectId: 'booking-1' }],
    ]);
    void agentsApi.flows.update('flow-1', { autonomy: 'ask' });
    void agentsApi.flows.remove('flow-1');
    expect(client.patch).toHaveBeenCalledWith('/agents/flows/flow-1', { autonomy: 'ask' });
    expect(client.delete).toHaveBeenCalledWith('/agents/flows/flow-1');
  });

  it('answers, takes over, cancels and gives back a job', () => {
    void agentsApi.runs.answer('run-1', { waitId: 'wait-1', option: 'approve', value: 65 });
    void agentsApi.runs.takeOver('run-1');
    void agentsApi.runs.cancel('run-1');
    void agentsApi.runs.resume('run-1');
    expect(client.post.mock.calls).toEqual([
      ['/agents/runs/run-1/answer', { waitId: 'wait-1', option: 'approve', value: 65 }],
      ['/agents/runs/run-1/take-over'],
      ['/agents/runs/run-1/cancel'],
      ['/agents/runs/run-1/resume'],
    ]);
  });

  it('sends why it was a no', () => {
    void agentsApi.runs.answer('run-1', { waitId: 'wait-1', option: 'reject', reason: 'Troppo caro' });
    expect(client.post).toHaveBeenCalledWith('/agents/runs/run-1/answer', { waitId: 'wait-1', option: 'reject', reason: 'Troppo caro' });
  });

  it('asks for the ready flows in the language of the page, and starts one without a body', () => {
    void agentsApi.templates.list('it');
    void agentsApi.templates.start('istat-month', 'en');
    expect(client.get).toHaveBeenCalledWith('/agents/templates', undefined, { headers: { 'Accept-Language': 'it' } });
    expect(client.post).toHaveBeenCalledWith('/agents/templates/istat-month', undefined, { headers: { 'Accept-Language': 'en' } });
  });

  it('knows the addresses of what the next screens need', () => {
    void agentsApi.requests.answer('req-1', 'Marco', 'question-1');
    void agentsApi.memory.confirm('mem-1');
    void agentsApi.memory.reject('mem-1');
    void agentsApi.suggestions.accept('sug-1');
    void agentsApi.suggestions.snooze('sug-1');
    void agentsApi.suggestions.dismiss('sug-1', true);
    void agentsApi.notices.seen('note-1');
    void agentsApi.webhookTargets.create('lavanderia.example.com');
    void agentsApi.webhookTargets.confirm('target-1', false);
    void agentsApi.webhookTargets.newSecret('target-1');
    void agentsApi.portals.sendCode('portal-1', '000000');
    void agentsApi.portals.askNewCode('portal-1');
    void agentsApi.portals.page.open('portal-1', { width: 342, height: 480 });
    void agentsApi.portals.page.act('portal-1', { kind: 'pointer', x: 0.5, y: 0.25 });
    void agentsApi.portals.consentSpid('portal-1', consent);
    void agentsApi.portals.revoke('portal-1');
    expect(client.post.mock.calls).toEqual([
      ['/agents/requests/req-1/answers', { answer: 'Marco', questionId: 'question-1' }, { timeout: 120_000 }],
      ['/agents/memory/mem-1/confirm'],
      ['/agents/memory/mem-1/reject'],
      ['/agents/suggestions/sug-1/accept', undefined, { timeout: 120_000 }],
      ['/agents/suggestions/sug-1/snooze'],
      ['/agents/suggestions/sug-1/dismiss', { forever: true }],
      ['/agents/notices/note-1/seen'],
      ['/agents/webhook-targets', { host: 'lavanderia.example.com' }],
      ['/agents/webhook-targets/target-1/confirm', { includesGuests: false }],
      ['/agents/webhook-targets/target-1/secret'],
      // The site is asked on the spot: it can take longer than the other calls.
      ['/agents/portals/portal-1/code', { code: '000000' }, { timeout: 60_000 }],
      ['/agents/portals/portal-1/code', { code: null }],
      ['/agents/portals/portal-1/assisted-session', { width: 342, height: 480 }, { timeout: 60_000 }],
      ['/agents/portals/portal-1/assisted-session/input', { kind: 'pointer', x: 0.5, y: 0.25 }],
      ['/agents/portals/portal-1/spid-consent', consent],
      ['/agents/portals/portal-1/revoke'],
    ]);
  });

  it('finds a request again, sends it a file and waits while CasaZen thinks', () => {
    const file = new File(['TEST'], 'lista.pdf', { type: 'application/pdf' });
    void agentsApi.requests.get('req-1');
    void agentsApi.requests.create({ text: 'Fai trovare sempre pronta la casa agli ospiti' });
    void agentsApi.requests.confirm('req-1', { choice: 'create' });
    void agentsApi.requests.sendFile('req-1', file, 'question-1');
    expect(client.get).toHaveBeenCalledWith('/agents/requests/req-1', undefined, { timeout: 120_000 });
    expect(client.post).toHaveBeenCalledWith('/agents/requests', { text: 'Fai trovare sempre pronta la casa agli ospiti' }, { timeout: 120_000 });
    expect(client.post).toHaveBeenCalledWith('/agents/requests/req-1/confirm', { choice: 'create' }, { timeout: 120_000 });
    const [address, body] = client.post.mock.calls.at(-1)!;
    expect([address, (body as FormData).get('file'), (body as FormData).get('questionId')]).toEqual(['/agents/requests/req-1/files', file, 'question-1']);
  });

  it('reads the address of a webhook, asks for a new key and takes it back', () => {
    void agentsApi.flows.webhook('flow-1');
    void agentsApi.flows.newWebhookKey('flow-1');
    void agentsApi.flows.removeWebhookKey('flow-1');
    expect(client.get).toHaveBeenCalledWith('/agents/flows/flow-1/webhook');
    expect(client.post).toHaveBeenCalledWith('/agents/flows/flow-1/webhook-key');
    expect(client.delete).toHaveBeenCalledWith('/agents/flows/flow-1/webhook-key');
  });

  it('reads the address for an assistant and says whether the workspace allows one', () => {
    void agentsApi.assistant.get();
    void agentsApi.assistant.allow(true);
    expect(client.get).toHaveBeenCalledWith('/agents/mcp');
    expect(client.put).toHaveBeenCalledWith('/agents/mcp', { allowed: true });
  });
});
