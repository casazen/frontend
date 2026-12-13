import { describe, expect, it } from 'vitest';
import { access, ADDONS, addonCost, baseCost, changePlan, estimate, EXAMPLE, suggestPlan, toggleAddon, withRequired } from '../site-estimate';

describe('New CasaZen contracts', () => {
  it.each([[1, 110], [9, 110], [10, 110], [49, 539], [50, 495], [149, 1475.1], [150, 1320], [399, 3511.2], [400, null]])(
    'bills the whole Agency portfolio of %i at the correct volume rate', (n, expected) => {
      expect(baseCost('agency', n!)).toBe(expected);
    },
  );

  it('only uses the 10-property minimum for the base fee', () => {
    const s = { ...EXAMPLE, properties: 3, plan: 'agency' as const, modules: withRequired(['ai', 'sdi', 'channels']) };
    expect(estimate(s).monthly).toBe(123.2);
    expect(estimate({ ...s, properties: 400 }).monthly).toBeNull();
  });

  it('rejects invalid portfolios and respects plan limits', () => {
    expect(baseCost('starter', 3)).toBe(29);
    expect(baseCost('starter', 4)).toBeNull();
    expect(baseCost('pro', 50)).toBe(79);
    expect(baseCost('pro', 51)).toBeNull();
    for (const n of [0, -1, 1.5, NaN, Infinity]) expect(baseCost('scale', n)).toBeNull();
  });

  it('matches module rights for each tier', () => {
    const included = (plan: Parameters<typeof access>[0]) => ADDONS.filter(id => access(plan, id) === 'included');
    expect(ADDONS.filter(i => access('starter', i) === 'extra')).toEqual(['fiscal', 'sdi']);
    expect(included('pro')).toEqual(['booking', 'compliance', 'operations']);
    expect(included('scale')).toEqual(['ai', ...included('pro')]);
    expect(included('agency')).toEqual(['channels', ...included('pro'), 'fiscal']);
  });

  it('never counts included modules twice and respects the SDI dependency', () => {
    const modules = toggleAddon([], 'sdi', true);
    expect(modules).toEqual(['fiscal', 'sdi']);
    expect(toggleAddon(modules, 'fiscal', false)).toEqual([]);
    expect(estimate({ ...EXAMPLE, modules: ['sdi', 'fiscal', 'booking', 'ai'] }).monthly).toBe(220);
  });

  it('uses the subscription fee plus the unit fee for channels and zero when already included', () => {
    expect(addonCost({ ...EXAMPLE, properties: 4 }, 'channels')).toBe(35);
    expect(addonCost({ ...EXAMPLE, plan: 'agency' }, 'channels')).toBe(0);
    expect(estimate({ ...EXAMPLE, properties: 2, plan: 'starter', modules: ['ai'] }).monthly).toBeNull();
    expect(estimate({ ...EXAMPLE, properties: 2, plan: 'starter', modules: ['sdi'] }).monthly).toBe(50);
    expect(estimate({ ...EXAMPLE, plan: 'pro', modules: ['ai', 'channels', 'crm', 'revenue'] }).monthly).toBe(181);
  });

  it('counts checks independently of properties and bookings, including the optional NFC fee', () => {
    const s = { ...EXAMPLE, modules: withRequired(['identification']), checks: 11 };
    expect(estimate(s).monthly).toBe(207.25);
    expect(estimate({ ...s, nfc: true }).monthly).toBe(209.45);
    expect(estimate({ ...s, checks: NaN }).monthly).toBeNull();
    expect(estimate({ ...s, checks: 0 }).monthly).toBe(199);
  });

  it('never silently converts a previously included module into a paid selection', () => {
    const s = { ...EXAMPLE, modules: withRequired(['ai', 'booking', 'revenue']) };
    expect(changePlan(s, 'pro').modules).toEqual(['revenue']);
    expect(changePlan(s, 'starter').modules).toEqual([]);
  });

  it('shows software savings and recovered time separately and allows losses', () => {
    expect(estimate(EXAMPLE)).toMatchObject({ monthly: 199, cash: 41, hours: 7.5, timeValue: 180, benefit: 221 });
    expect(estimate({ ...EXAMPLE, plan: 'pro', tools: 10 })).toMatchObject({ cash: -69, hours: 0, benefit: -69 });
    expect(estimate({ ...EXAMPLE, tools: 0, bookings: 0 }).benefit).toBe(-199);
    expect(estimate({ ...EXAMPLE, minutes: -1 }).benefit).toBeNull();
  });

  it('suggests a compatible plan using complete quotes when available', () => {
    expect(suggestPlan(2, [], false)).toBe('starter');
    expect(suggestPlan(2, ['booking'], false)).toBe('pro');
    expect(suggestPlan(5, ['ai'], false)).toBe('pro');
    expect(suggestPlan(2, ['sdi'], false)).toBe('starter');
    expect(suggestPlan(51, ['channels'], false)).toBe('scale');
    expect(suggestPlan(5, [], true)).toBe('agency');
  });
});
