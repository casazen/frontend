import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { agentsApi } from '@/api/agents.api';
import { approvalQueueApi } from '@/api/approvalQueue.api';
import type { AgentRealtimeEvent } from '@/features/notifications/agent-events';
import i18n from '@/i18n/config';
import { PRICE_RUN, runDetail } from '@/test/agents-fixtures';
import type { ApprovalQueueItem } from '@/types/approval-queue.types';
import { applyAgentEvent, useAnswerAgentRun, useCancelAgentRun, useResumeAgentRun, useTakeOverAgentRun } from '../agents.queries';
import { usePendingApprovals } from '../approvalQueue';

vi.mock('@/api/agents.api', () => ({ agentsApi: { runs: { answer: vi.fn(), takeOver: vi.fn(), cancel: vi.fn(), resume: vi.fn() } } }));
vi.mock('@/api/approvalQueue.api', () => ({ approvalQueueApi: { getPending: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const api = vi.mocked(agentsApi, { deep: true });
const pending = vi.mocked(approvalQueueApi.getPending);
const ENTRY = { id: 'approval-1', itemType: 'AgentAction', itemId: PRICE_RUN.question.id, contentText: 'Marco chiede 70 € (TEST)', status: 'Pending' } as unknown as ApprovalQueueItem;

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

function useQueueAndJobs(decides: boolean) {
  return {
    queue: usePendingApprovals(decides),
    badge: usePendingApprovals(decides, true),
    answer: useAnswerAgentRun(),
    takeOver: useTakeOverAgentRun(),
    cancel: useCancelAgentRun(),
    resume: useResumeAgentRun(),
  };
}

async function open(decides = true) {
  const { client, wrapper } = setup();
  const { result } = renderHook(() => useQueueAndJobs(decides), { wrapper });
  if (decides) await waitFor(() => expect(result.current.queue.data).toEqual([ENTRY]));
  return { client, result };
}

/** Every reading that was started has ended, and what it changed has reached the screen. */
async function settled(client: QueryClient) {
  await waitFor(() => expect(client.isFetching()).toBe(0));
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
  pending.mockResolvedValueOnce([ENTRY]).mockResolvedValue([]);
  for (const write of [api.runs.answer, api.runs.takeOver, api.runs.cancel, api.runs.resume]) write.mockResolvedValue(runDetail(PRICE_RUN, { status: 'running', question: null }));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('«Da approvare» after the work on a job of the agents', () => {
  it('loses the entry of a question answered in «Agenti AI», in the list and in the number that counts it', async () => {
    const { result } = await open();
    expect(result.current.badge.data).toEqual([ENTRY]);

    await act(() => result.current.answer.mutateAsync({ id: PRICE_RUN.id, answer: { waitId: PRICE_RUN.question.id, option: 'approve', value: 70 } }));

    await waitFor(() => expect(result.current.queue.data).toEqual([]));
    expect(result.current.badge.data).toEqual([]);
    expect(pending).toHaveBeenCalledTimes(2);
  });

  it.each(['takeOver', 'cancel', 'resume'] as const)('is read again when a job is changed with «%s»', async (write) => {
    const { result } = await open();

    await act(() => result.current[write].mutateAsync(PRICE_RUN.id));

    await waitFor(() => expect(result.current.queue.data).toEqual([]));
    expect(pending).toHaveBeenCalledTimes(2);
  });

  it('is read again when the answer was refused, because the question may have gone meanwhile', async () => {
    api.runs.answer.mockRejectedValue(new Error('refused'));
    const { result } = await open();

    await act(() => result.current.answer.mutateAsync({ id: PRICE_RUN.id, answer: { waitId: PRICE_RUN.question.id, option: 'approve' } }).catch(() => undefined));

    await waitFor(() => expect(result.current.queue.data).toEqual([]));
  });

  it.each<AgentRealtimeEvent>([{ kind: 'run', runId: PRICE_RUN.id, flowId: PRICE_RUN.flowId }, { kind: 'question', runId: PRICE_RUN.id }])(
    'is read again when somebody else moves a job ($kind)', async (event) => {
      const { client, result } = await open();

      act(() => applyAgentEvent(client, event));

      await waitFor(() => expect(result.current.queue.data).toEqual([]));
      expect(result.current.badge.data).toEqual([]);
    });

  it.each<AgentRealtimeEvent>([{ kind: 'notice', id: 'notice-1' }, { kind: 'suggestion', id: 'suggestion-1' }])('is left alone by news that asks no yes ($kind)', async (event) => {
    const { client, result } = await open();

    act(() => applyAgentEvent(client, event));
    await settled(client);

    expect(result.current.queue.data).toEqual([ENTRY]);
    expect(pending).toHaveBeenCalledTimes(1);
  });

  it('is never asked for who does not decide in it', async () => {
    const { client, result } = await open(false);

    await act(() => result.current.answer.mutateAsync({ id: PRICE_RUN.id, answer: { waitId: PRICE_RUN.question.id, option: 'approve' } }));
    act(() => applyAgentEvent(client, { kind: 'run', runId: PRICE_RUN.id, flowId: null }));
    await settled(client);

    expect(pending).not.toHaveBeenCalled();
  });
});
