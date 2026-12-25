export type AgentRealtimeEvent =
  | { kind: 'run'; runId: string; flowId: string | null }
  | { kind: 'question'; runId: string }
  | { kind: 'notice'; id: string }
  | { kind: 'suggestion'; id: string };

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** Only the references are kept: the text of a question comes from the API, with the permissions of the reader. */
const PARSERS: Record<string, (payload: Record<string, unknown>) => AgentRealtimeEvent | null> = {
  agentRunChanged: ({ runId, flowId }) => {
    const id = text(runId);
    return id ? { kind: 'run', runId: id, flowId: text(flowId) } : null;
  },
  agentQuestion: ({ runId }) => {
    const id = text(runId);
    return id ? { kind: 'question', runId: id } : null;
  },
  agentNotice: ({ id }) => {
    const notice = text(id);
    return notice ? { kind: 'notice', id: notice } : null;
  },
  agentSuggestion: ({ id }) => {
    const suggestion = text(id);
    return suggestion ? { kind: 'suggestion', id: suggestion } : null;
  },
};

export const AGENT_HUB_METHODS = Object.keys(PARSERS);

export function parseAgentEvent(method: string, payload: unknown): AgentRealtimeEvent | null {
  if (!payload || typeof payload !== 'object') return null;
  return PARSERS[method]?.(payload as Record<string, unknown>) ?? null;
}
