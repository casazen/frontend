import { SETTINGS_ROOT } from '@/config/unified-navigation';

export const AGENTS_READ_PERMISSION = 'agents.read';
export const AGENTS_WRITE_PERMISSION = 'agents.write';

/** The page in the work area: the address of who does not administer the organization. */
export const AGENTS_PATH = '/app/short-rent/settings/agents';
export const AGENT_FLOW_ROUTE = `${AGENTS_PATH}/flows/:flowId`;
export const AGENT_RUN_ROUTE = `${AGENTS_PATH}/runs/:runId`;

/** Where each person connects an assistant of their own. */
export const CONNECTED_ASSISTANT_PATH = '/app/short-rent/settings/connected-assistant';
export const CONNECTED_ASSISTANT_SETTINGS_PATH = `${SETTINGS_ROOT}/integrations/assistant`;

/** The same page inside Impostazioni, for the administrators of the organization. */
export const AGENTS_SETTINGS_PATH = `${SETTINGS_ROOT}/operations/agents`;

const AGENTS_SECTION = /^\/app\/(?:settings\/operations|short-rent\/settings)\/agents(?:\/.*)?$/;

export function isAgentsSection(pathname: string): boolean {
  return AGENTS_SECTION.test(pathname);
}

export const AGENT_TABS = ['flows', 'runs', 'memory', 'suggestions', 'rules'] as const;
export type AgentTab = (typeof AGENT_TABS)[number];

export function agentsBase(pathname: string): string {
  return pathname.startsWith(`${SETTINGS_ROOT}/`) ? AGENTS_SETTINGS_PATH : AGENTS_PATH;
}

export function agentTabPath(base: string, tab: AgentTab): string {
  return tab === 'flows' ? base : `${base}?tab=${tab}`;
}

/** The site whose panel opens when the rules are reached from a notification. */
export const SITE_PARAM = 'site';

export function agentSitePath(base: string, connectionId: string): string {
  return `${agentTabPath(base, 'rules')}&${SITE_PARAM}=${encodeURIComponent(connectionId)}`;
}

/** The request a colleague made about a flow: its panel opens when the page is reached from the notification. */
export const REQUEST_PARAM = 'request';

export function agentRequestPath(base: string, requestId: string): string {
  return `${base}?${REQUEST_PARAM}=${encodeURIComponent(requestId)}`;
}

export function agentFlowPath(base: string, id: string): string {
  return `${base}/flows/${encodeURIComponent(id)}`;
}

export function agentRunPath(base: string, id: string): string {
  return `${base}/runs/${encodeURIComponent(id)}`;
}

/** An address of the page in the work area, moved into Impostazioni with everything after it; `null` for any other address. */
export function agentsSettingsPathOf(pathname: string, search: string): string | null {
  const path = pathname.replace(/\/+$/, '');
  return path === AGENTS_PATH || path.startsWith(`${AGENTS_PATH}/`) ? `${AGENTS_SETTINGS_PATH}${path.slice(AGENTS_PATH.length)}${search}` : null;
}
