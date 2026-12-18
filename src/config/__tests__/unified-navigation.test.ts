import { describe, expect, it } from 'vitest';
import { getFooterNavEntries, getMaxPrimaryNavEntries, getNavChildren, getPrimaryNavEntries, MAX_PRIMARY_NAV_ENTRIES } from '../route-manifest';
import { MAX_UNIFIED_PRIMARY_NAV_ENTRIES, SETTINGS_ROOT } from '../unified-navigation';

const allowAll = () => true;
const unified = { unifiedNavigation: true, agencyTier: true, guestExtraRequestInbox: true, crmMarketing: true };

describe('unified navigation', () => {
  it('keeps today\'s menu while the flag is off', () => {
    expect(getMaxPrimaryNavEntries({})).toBe(MAX_PRIMARY_NAV_ENTRIES);
    const paths = getPrimaryNavEntries('short-rent', allowAll, { agencyTier: true }).map((entry) => entry.path);
    expect(paths).not.toContain('/app/short-rent/reports');
    expect(getFooterNavEntries('short-rent', allowAll, {}).map((entry) => entry.path)).not.toContain(SETTINGS_ROOT);
  });

  it('shows the 13 entries in four groups, in the order of the day', () => {
    expect(getMaxPrimaryNavEntries(unified)).toBe(MAX_UNIFIED_PRIMARY_NAV_ENTRIES);
    const primary = getPrimaryNavEntries('short-rent', allowAll, { ...unified, checkinQueue: true });
    expect(primary.length).toBeLessThanOrEqual(13);
    const groups = primary.map((entry) => entry.navGroup);
    expect([...new Set(groups)]).toEqual(['everyday', 'stays', 'propertiesServices', 'administration']);
    expect(primary.slice(0, 4).map((entry) => entry.path)).toEqual([
      '/app/short-rent',
      '/app/short-rent/bookings/calendar',
      '/app/short-rent/bookings',
      '/app/short-rent/messages',
    ]);
    expect(primary.find((entry) => entry.path === '/app/short-rent/bookings/calendar')?.navKey).toBe('nav.planner');
    const paths = primary.map((entry) => entry.path);
    expect(paths).toContain('/app/account/owners');
    expect(paths).toContain('/app/short-rent/reports');
    expect(paths.indexOf('/app/short-rent/guest-requests')).toBeGreaterThan(paths.indexOf('/app/short-rent/messages'));
  });

  it('puts Impostazioni in the footer of every rental area and of the administration', () => {
    for (const context of ['short-rent', 'account'] as const) {
      expect(getFooterNavEntries(context, allowAll, unified).map((entry) => entry.path)).toContain(SETTINGS_ROOT);
    }
  });

  it('hangs the marketplace from Interventi e fornitori', () => {
    expect(getNavChildren('/app/short-rent/interventions', allowAll, unified).map((entry) => entry.path)).toContain('/app/short-rent/marketplace');
  });
});
