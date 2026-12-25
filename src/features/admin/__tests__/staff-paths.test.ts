import { describe, expect, it } from 'vitest';
import { DEFAULT_FEATURE_FLAGS, withoutAgents } from '@/config/feature-flags';
import { STAFF_PATHS, staffAccess, staffSteps, type StaffPath } from '@/config/staff-paths';

describe('Staff navigation', () => {
  it('covers the six staff workflows, with a separate server check for the AI playground', () => {
    const groups = Object.keys(STAFF_PATHS) as StaffPath[];
    const links = groups.flatMap(group => staffSteps(group, () => true));
    expect(groups).toHaveLength(6);
    expect(new Set(links.map(step => step.href)).size).toBe(27);
    expect(links.some(step => step.href.endsWith('/playground'))).toBe(false);
  });

  it('does not expose management, disabled, or blocked routes', () => {
    const flags = { ...DEFAULT_FEATURE_FLAGS, octorateOnboarding: false, sdiSubmission: false };
    const allowed = staffAccess((_, key) => key === 'admin.users.read', flags, () => true);
    expect(staffSteps('support', allowed).map(step => step.href)).toEqual(['/app/admin/users']);
    expect(allowed('/app/admin/workspaces?q=x')).toBe(false);
    expect(allowed('/app/short-rent')).toBe(false);
    const blocked = staffAccess(() => true, flags, route => !route.endsWith('/users'));
    expect(blocked('/app/admin/users')).toBe(false);
    expect(blocked('/app/admin/settings/e-invoicing-service')).toBe(false);
  });

  it('opens the health of the agents with its own flag, also when the engine is off', () => {
    const open = (flags: Partial<typeof DEFAULT_FEATURE_FLAGS>, permission = 'admin.jobs.read') =>
      staffAccess((_, key) => key === permission, { ...DEFAULT_FEATURE_FLAGS, ...flags }, () => true)('/app/admin/agents');
    expect(open({})).toBe(false);
    expect(open({ agentObservability: true, agentEngine: false })).toBe(true);
    expect(open({ agentObservability: true }, 'admin.users.read')).toBe(false);
    expect(withoutAgents({ ...DEFAULT_FEATURE_FLAGS, agentObservability: true }).agentObservability).toBe(true);
  });
});
