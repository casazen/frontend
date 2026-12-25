import { describe, expect, it } from 'vitest';
import { AGENT_FLOW_ROUTE, AGENT_RUN_ROUTE, AGENTS_PATH, CONNECTED_ASSISTANT_PATH, agentsBase, agentsSettingsPathOf, isAgentsSection } from '@/features/agents/agents-paths';
import { DEFAULT_FEATURE_FLAGS, parseFeatureFlags, type FeatureFlagKey } from '../feature-flags';
import { getManifestEntry, isEntryAvailable, isEntryReplaced, type RouteManifestEntry } from '../route-manifest';

const DEPENDENT: FeatureFlagKey[] = [
  'agentBuilder', 'agentScripts', 'agentWebhooks', 'agentFlowUpdates', 'agentMemory', 'agentImprovement', 'automationSuggestions', 'agentMcp', 'agentBrowser', 'agentSpidAccess',
];
const everything = Object.fromEntries(DEPENDENT.map((key) => [key, true]));
const entry = (path: string) => getManifestEntry(path) as RouteManifestEntry;

describe('the flags of the agents', () => {
  it('are off by default and count only when they are exactly true', () => {
    for (const key of ['agentEngine', ...DEPENDENT] as FeatureFlagKey[]) {
      expect(DEFAULT_FEATURE_FLAGS[key], key).toBe(false);
      expect(parseFeatureFlags({ agentEngine: true, [key]: 'true' })[key], key).toBe(false);
      expect(parseFeatureFlags({ agentEngine: true, [key]: true })[key], key).toBe(true);
    }
  });

  it('do not count without the engine, which leaves the routines as they are', () => {
    const flags = parseFeatureFlags({ ...everything, routines: true });
    expect(DEPENDENT.filter((key) => flags[key])).toEqual([]);
    expect(flags.routines).toBe(true);
  });
});

describe('the pages of the agents', () => {
  it('take the place of the routines only with the engine on', () => {
    const allowed = () => true;
    const routines = entry('/app/short-rent/automations');
    const agents = entry(AGENTS_PATH);
    expect(isEntryAvailable(routines, allowed, { routines: true })).toBe(true);
    expect(isEntryAvailable(agents, allowed, { routines: true })).toBe(false);
    expect(isEntryReplaced(routines, { routines: true, agentEngine: true })).toBe(true);
    expect(isEntryAvailable(routines, allowed, { routines: true, agentEngine: true })).toBe(false);
    expect(isEntryAvailable(agents, allowed, { routines: true, agentEngine: true })).toBe(true);
    expect([agents.navParent, agents.navOrder, agents.settingsGroup]).toEqual([routines.navParent, routines.navOrder, routines.settingsGroup]);
  });

  it.each([AGENTS_PATH, AGENT_FLOW_ROUTE, AGENT_RUN_ROUTE])('%s is for who may read the agents', (path) => {
    const flags = { agentEngine: true };
    expect(isEntryAvailable(entry(path), (_context, permission) => permission === 'agents.read', flags)).toBe(true);
    expect(isEntryAvailable(entry(path), (_context, permission) => permission === 'property.write', flags)).toBe(false);
  });

  it('let who may read the agents connect an assistant, only where assistants are on', () => {
    const page = entry(CONNECTED_ASSISTANT_PATH);
    const reader = (_context: string, permission: string) => permission === 'agents.read';
    expect(isEntryAvailable(page, reader, { agentEngine: true })).toBe(false);
    expect(isEntryAvailable(page, reader, { agentEngine: true, agentMcp: true })).toBe(true);
    expect(isEntryAvailable(page, () => false, { agentEngine: true, agentMcp: true })).toBe(false);
    expect(isAgentsSection(CONNECTED_ASSISTANT_PATH)).toBe(false);
  });

  it('are the same page in the work area and in Impostazioni', () => {
    expect(isAgentsSection('/app/settings/operations/agents/flows/flow-1')).toBe(true);
    expect(isAgentsSection('/app/short-rent/settings/agents')).toBe(true);
    expect(isAgentsSection('/app/short-rent/settings/agents-old')).toBe(false);
    expect(agentsBase('/app/settings/operations/agents/runs/run-1')).toBe('/app/settings/operations/agents');
    expect(agentsBase('/app/short-rent/settings/agents/runs/run-1')).toBe(AGENTS_PATH);
    expect(agentsSettingsPathOf('/app/short-rent/settings/agents/', '?tab=rules')).toBe('/app/settings/operations/agents?tab=rules');
    expect(agentsSettingsPathOf('/app/short-rent/settings/agentsx', '')).toBeNull();
  });
});
