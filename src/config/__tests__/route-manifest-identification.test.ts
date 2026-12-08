import { describe, it, expect } from 'vitest';
import { ROUTE_MANIFEST, getNavChildren, getNavMatchEntries, getVisibleNavEntries } from '../route-manifest';

const IDENTIFICATION = '/app/short-rent/compliance/identification';
const ENTRANCE_QR = '/app/short-rent/properties/:propertyId/qr';

const entryOf = (path: string) => {
  const entry = ROUTE_MANIFEST.find((candidate) => candidate.path === path);
  if (!entry) throw new Error(`no manifest entry for ${path}`);
  return entry;
};

const qrPageSource = Object.values(
  import.meta.glob<string>('/src/pages/PropertyQrCode.tsx', { query: '?raw', import: 'default', eager: true }),
)[0];

describe('route-manifest identification and entrance QR (E03/F01/US03)', () => {
  it('registers Identificazione e accesso in the settings, for the administrators who may write the properties', () => {
    const entry = entryOf(IDENTIFICATION);

    expect(entry).toMatchObject({
      context: 'short-rent',
      requiredPermissions: ['property.write'],
      navParent: '/app/short-rent/settings',
      navKey: 'nav.identification',
      orgBillingAdmin: true,
      adminOnly: true,
    });
    expect(entry.navPlacement).toBeUndefined();
    expect(getVisibleNavEntries('short-rent', () => true).map((page) => page.path)).not.toContain(IDENTIFICATION);
    expect(getNavChildren('/app/short-rent/settings', () => true).map((page) => page.path)).toContain(IDENTIFICATION);
    expect(getNavChildren('/app/short-rent/compliance', () => true).map((page) => page.path)).not.toContain(IDENTIFICATION);
  });

  it('gives no link to who may only read the properties: setting a code is writing', () => {
    const readOnly = (_context: string, permission: string) => permission !== 'property.write';

    expect(getNavChildren('/app/short-rent/settings', readOnly).map((page) => page.path)).not.toContain(IDENTIFICATION);
  });

  it('registers the entrance QR of a property in no menu, for who may read the properties', () => {
    const entry = entryOf(ENTRANCE_QR);

    expect(entry).toMatchObject({ context: 'short-rent', requiredPermissions: ['property.read'] });
    expect(entry.navPlacement).toBeUndefined();
    expect(entry.navParent).toBeUndefined();
    expect(getNavMatchEntries('short-rent', () => true).map((page) => page.path)).not.toContain(ENTRANCE_QR);
  });

  it('opens a page that exports PropertyQrCodePage and reads the property from :propertyId', () => {
    expect(qrPageSource).toMatch(/export function PropertyQrCodePage\b/);
    expect(qrPageSource).toMatch(/useParams<\{\s*propertyId: string\s*\}>\(\)/);
    expect(entryOf(ENTRANCE_QR).path).toContain('/:propertyId/');
  });
});
