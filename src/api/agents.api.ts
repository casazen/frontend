import { ApiClient } from './client';
import { fileApi } from './file.api';
import type {
  AgentAssistantLink,
  AgentFlowDetail,
  AgentFlowFilters,
  AgentFlowSummary,
  AgentImprovement,
  AgentIncomingWebhook,
  AgentIncomingWebhookKey,
  AgentMemoryFilters,
  AgentMemoryInput,
  AgentMemoryItem,
  AgentNotice,
  AgentOrgSettings,
  AgentOverview,
  AgentPortal,
  AgentPortalAccess,
  AgentPortalGesture,
  AgentPortalInput,
  AgentPortalLetter,
  AgentPortalPage,
  AgentPortalSites,
  AgentRequestConfirm,
  AgentRequestInput,
  AgentRequestState,
  AgentRunAnswer,
  AgentRunDetail,
  AgentRunFilters,
  AgentRunSummary,
  AgentSettings,
  AgentSpidConsentInput,
  AgentSuggestion,
  AgentTemplate,
  AgentTestResult,
  AgentWebhookSecret,
  AgentWebhookTarget,
  CreateAgentFlow,
  CreateAgentFlowVersion,
  UpdateAgentFlow,
} from '@/types/agents.types';

const ROOT = '/agents';
/** CasaZen thinks before it answers a request: longer than a page takes to load. */
const THINKING = { timeout: 120_000 };
/** A site answers at its own pace: CasaZen is on its pages while the call lasts. */
const ON_THE_SITE = { timeout: 60_000 };
const at = (part: string, id: string, action?: string) => `${ROOT}/${part}/${encodeURIComponent(id)}${action ? `/${action}` : ''}`;

export const agentsApi = {
  overview: () => ApiClient.get<AgentOverview>(`${ROOT}/overview`),

  flows: {
    list: (filters?: AgentFlowFilters) => ApiClient.get<AgentFlowSummary[]>(`${ROOT}/flows`, filters),
    get: (id: string) => ApiClient.get<AgentFlowDetail>(at('flows', id)),
    create: (flow: CreateAgentFlow) => ApiClient.post<AgentFlowDetail>(`${ROOT}/flows`, flow),
    update: (id: string, changes: UpdateAgentFlow) => ApiClient.patch<AgentFlowDetail>(at('flows', id), changes),
    remove: (id: string) => ApiClient.delete<void>(at('flows', id)),
    addVersion: (id: string, version: CreateAgentFlowVersion) => ApiClient.post<AgentFlowDetail>(at('flows', id, 'versions'), version),
    activate: (id: string) => ApiClient.post<AgentFlowDetail>(at('flows', id, 'activate')),
    pause: (id: string) => ApiClient.post<AgentFlowDetail>(at('flows', id, 'pause')),
    restore: (id: string, version: number) => ApiClient.post<AgentFlowDetail>(at('flows', id, 'restore'), { version }),
    duplicate: (id: string) => ApiClient.post<AgentFlowDetail>(at('flows', id, 'duplicate')),
    test: (id: string, subjectId?: string) => ApiClient.post<AgentTestResult>(at('flows', id, 'test'), subjectId ? { subjectId } : {}, THINKING),
    webhook: (id: string) => ApiClient.get<AgentIncomingWebhook>(at('flows', id, 'webhook')),
    newWebhookKey: (id: string) => ApiClient.post<AgentIncomingWebhookKey>(at('flows', id, 'webhook-key')),
    removeWebhookKey: (id: string) => ApiClient.delete<void>(at('flows', id, 'webhook-key')),
    run: (id: string, subjectType: string, subjectId: string) => ApiClient.post<AgentRunSummary>(at('flows', id, 'run'), { subjectType, subjectId }),
  },

  runs: {
    list: (filters?: AgentRunFilters) => ApiClient.get<AgentRunSummary[]>(`${ROOT}/runs`, filters),
    get: (id: string) => ApiClient.get<AgentRunDetail>(at('runs', id)),
    answer: (id: string, answer: AgentRunAnswer) => ApiClient.post<AgentRunDetail>(at('runs', id, 'answer'), answer),
    takeOver: (id: string) => ApiClient.post<AgentRunDetail>(at('runs', id, 'take-over')),
    cancel: (id: string) => ApiClient.post<AgentRunDetail>(at('runs', id, 'cancel')),
    resume: (id: string) => ApiClient.post<AgentRunDetail>(at('runs', id, 'resume')),
  },

  /** The file a job prepared: its address is the one the job left, built again at every download and never opened as a link, which would carry no session. */
  report: ({ name, search }: { name: string; search: string }, language: string) =>
    fileApi.get(`${ROOT}/reports/${encodeURIComponent(name)}${search}`, undefined, { 'Accept-Language': language }),

  settings: {
    get: () => ApiClient.get<AgentSettings>(`${ROOT}/settings`),
    save: (settings: AgentOrgSettings) => ApiClient.put<AgentSettings>(`${ROOT}/settings`, settings),
  },

  assistant: {
    get: () => ApiClient.get<AgentAssistantLink>(`${ROOT}/mcp`),
    allow: (allowed: boolean) => ApiClient.put<AgentAssistantLink>(`${ROOT}/mcp`, { allowed }),
  },

  /** The names and the first words of the conversation come back in the language of the page. */
  templates: {
    list: (language: string) => ApiClient.get<AgentTemplate[]>(`${ROOT}/templates`, undefined, { headers: { 'Accept-Language': language } }),
    start: (key: string, language: string) => ApiClient.post<AgentRequestState>(at('templates', key), undefined, { headers: { 'Accept-Language': language } }),
  },

  requests: {
    get: (id: string) => ApiClient.get<AgentRequestState>(at('requests', id), undefined, THINKING),
    create: (request: AgentRequestInput) => ApiClient.post<AgentRequestState>(`${ROOT}/requests`, request, THINKING),
    sendFile: (id: string, file: File, questionId?: string) => {
      const body = new FormData();
      body.append('file', file);
      if (questionId) body.append('questionId', questionId);
      return ApiClient.post<AgentRequestState>(at('requests', id, 'files'), body, { ...THINKING, headers: { 'Content-Type': 'multipart/form-data' } });
    },
    answer: (id: string, answer: string, questionId?: string) => ApiClient.post<AgentRequestState>(at('requests', id, 'answers'), { answer, questionId }, THINKING),
    confirm: (id: string, confirm: AgentRequestConfirm) => ApiClient.post<AgentRequestState>(at('requests', id, 'confirm'), confirm, THINKING),
  },

  memory: {
    list: (filters?: AgentMemoryFilters) => ApiClient.get<AgentMemoryItem[]>(`${ROOT}/memory`, filters),
    create: (item: AgentMemoryInput) => ApiClient.post<AgentMemoryItem>(`${ROOT}/memory`, item),
    update: (id: string, changes: Partial<AgentMemoryInput>) => ApiClient.patch<AgentMemoryItem>(at('memory', id), changes),
    remove: (id: string) => ApiClient.delete<void>(at('memory', id)),
    confirm: (id: string) => ApiClient.post<AgentMemoryItem>(at('memory', id, 'confirm')),
    reject: (id: string) => ApiClient.post<void>(at('memory', id, 'reject')),
  },

  suggestions: {
    list: () => ApiClient.get<AgentSuggestion[]>(`${ROOT}/suggestions`),
    accept: (id: string) => ApiClient.post<AgentRequestState>(at('suggestions', id, 'accept'), undefined, THINKING),
    snooze: (id: string) => ApiClient.post<void>(at('suggestions', id, 'snooze')),
    dismiss: (id: string, forever: boolean) => ApiClient.post<void>(at('suggestions', id, 'dismiss'), { forever }),
  },

  notices: {
    list: () => ApiClient.get<AgentNotice[]>(`${ROOT}/notices`),
    seen: (id: string) => ApiClient.post<void>(at('notices', id, 'seen')),
  },

  improvements: {
    list: () => ApiClient.get<AgentImprovement[]>(`${ROOT}/improvements`),
    accept: (id: string) => ApiClient.post<{ version: number }>(at('improvements', id, 'accept')),
    dismiss: (id: string) => ApiClient.post<void>(at('improvements', id, 'dismiss')),
  },

  webhookTargets: {
    list: () => ApiClient.get<AgentWebhookTarget[]>(`${ROOT}/webhook-targets`),
    /** The whole address: its path is kept with the secret, and only the host comes back. */
    create: (address: string) => ApiClient.post<AgentWebhookTarget>(`${ROOT}/webhook-targets`, { host: address }),
    confirm: (id: string, includesGuests: boolean) => ApiClient.post<AgentWebhookTarget>(at('webhook-targets', id, 'confirm'), { includesGuests }),
    newSecret: (id: string) => ApiClient.post<AgentWebhookSecret>(at('webhook-targets', id, 'secret')),
    remove: (id: string) => ApiClient.delete<void>(at('webhook-targets', id)),
  },

  portals: {
    list: () => ApiClient.get<AgentPortal[]>(`${ROOT}/portals`),
    sites: () => ApiClient.get<AgentPortalSites>(`${ROOT}/portals/sites`),
    get: (id: string) => ApiClient.get<AgentPortal>(at('portals', id)),
    accesses: (id: string) => ApiClient.get<AgentPortalAccess[]>(at('portals', id, 'accesses')),
    receipt: (id: string, fileName: string) => ApiClient.getBlob(at('portals', id, `receipts/${encodeURIComponent(fileName)}`)),
    create: (portal: AgentPortalInput) => ApiClient.post<AgentPortal>(`${ROOT}/portals`, portal),
    update: (id: string, changes: AgentPortalInput) => ApiClient.patch<AgentPortal>(at('portals', id), changes),
    remove: (id: string) => ApiClient.delete<void>(at('portals', id)),
    test: (id: string) => ApiClient.post<AgentPortal>(at('portals', id, 'test')),
    sendCode: (id: string, code: string) => ApiClient.post<AgentPortal>(at('portals', id, 'code'), { code }, ON_THE_SITE),
    askNewCode: (id: string) => ApiClient.post<AgentPortal>(at('portals', id, 'code'), { code: null }),
    revoke: (id: string) => ApiClient.post<AgentPortal>(at('portals', id, 'revoke')),
    letter: (portalKey: string, propertyIds: string[], send: boolean) => ApiClient.post<AgentPortalLetter>(`${ROOT}/portals/credential-request`, { portalKey, propertyIds, send }),
    consentSpid: (id: string, consent: AgentSpidConsentInput) => ApiClient.post<AgentPortal>(at('portals', id, 'spid-consent'), consent),
    stopSpid: (id: string) => ApiClient.delete<AgentPortal>(at('portals', id, 'spid-consent')),
    page: {
      open: (id: string, size: { width: number; height: number }) => ApiClient.post<AgentPortalPage>(at('portals', id, 'assisted-session'), size, ON_THE_SITE),
      state: (id: string) => ApiClient.get<AgentPortalPage>(at('portals', id, 'assisted-session')),
      picture: (id: string) => ApiClient.getBlob(at('portals', id, 'assisted-session/frame')),
      act: (id: string, gesture: AgentPortalGesture) => ApiClient.post<void>(at('portals', id, 'assisted-session/input'), gesture),
      close: (id: string) => ApiClient.delete<void>(at('portals', id, 'assisted-session')),
    },
  },
};
