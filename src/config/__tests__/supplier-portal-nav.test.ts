import { describe, expect, it } from 'vitest';
import { getContextNav, getNavMatchEntries, type PermissionPredicate } from '../route-manifest';
import { DEFAULT_FEATURE_FLAGS } from '../feature-flags';
import { resolveActiveNavEntry } from '@/lib/nav-active';

const all: PermissionPredicate = () => true;
const off = DEFAULT_FEATURE_FLAGS;
const on = { ...DEFAULT_FEATURE_FLAGS, supplierPortalLayout: true, supplierOnlinePayments: true };

const menu = (flags: typeof off) => {
  const nav = getContextNav('supplier', all, flags);
  return {
    primary: nav.sections.flatMap((section) => section.entries.map((entry) => entry.navKey)),
    more: nav.more.map((entry) => entry.navKey),
    footer: nav.footer.map((entry) => entry.navKey),
  };
};

const active = (pathname: string, flags: typeof off) => resolveActiveNavEntry(pathname, getNavMatchEntries('supplier', all, flags))?.path;

describe('supplier portal menu (board 60)', () => {
  it('keeps the menu of today while the flag is off', () => {
    const nav = menu({ ...off, supplierOnlinePayments: true });
    expect(nav.primary[0]).toBe('nav.supplierDashboard');
    expect(nav.primary).toContain('nav.supplierInvoices');
    expect(nav.more).toContain('nav.supplierHelpIcal');
    expect(active('/app/supplier/earnings', { ...off, supplierOnlinePayments: true })).toBe('/app/supplier/settings');
  });

  it('names the home «Oggi», joins earnings and invoices and takes the iCal guide out of the menu', () => {
    const nav = menu(on);
    expect(nav.primary).toEqual([
      'nav.supplierToday',
      'nav.supplierInbox',
      'nav.supplierDisputes',
      'nav.supplierAvailability',
      'nav.supplierServices',
      'nav.supplierShowcase',
      'nav.supplierClients',
      'nav.supplierMoney',
      'nav.supplierMarketplace',
    ]);
    expect(nav.more).toEqual([]);
    expect(nav.footer).toEqual(['nav.supplierSettings']);
  });

  it('highlights the entry each page belongs to', () => {
    expect(active('/app/supplier/earnings', on)).toBe('/app/supplier/invoices');
    expect(active('/app/supplier/invoices', on)).toBe('/app/supplier/invoices');
    expect(active('/app/supplier/help/ical', on)).toBe('/app/supplier/settings');
    expect(active('/app/supplier/profile', on)).toBe('/app/supplier/settings');
    expect(active('/app/supplier/calendar', on)).toBe('/app/supplier/settings');
  });

  it('marks Impostazioni with the dot of what is still to complete', () => {
    const settings = getContextNav('supplier', all, on).footer[0];
    expect(settings.navCount).toBe('supplierSetup');
    expect(getContextNav('supplier', all, off).footer[0].navCount).toBeUndefined();
  });
});
