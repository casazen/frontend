import { describe, expect, it } from 'vitest';
import { codeAsked, CODE_SITE, EMILIA_CONNECTED, EMILIA_DOWN, EMILIA_REJECTED, EMILIA_SITE, EMILIA_TESTING, EMILIA_WAITS_OFFICE, HOMES_EMILIA, HOMES_VENETO, PORTAL_SITES, runAsking, VENETO_CONNECTED, VENETO_SITE, VENETO_SPID } from '@/test/agents-portals-fixtures';
import { canEntrustSpid, clockText, credentialKindOf, dueDay, filedMonth, homesOfSite, homesToAdd, periodName, runAskingFor, secondsLeft, sitesToConnect, stageOf } from '../portals/portal-model';
import { linkOf, receiptOf, resultOf, resultsOf } from '../results/proof-model';

describe('the sites for the homes there are', () => {
  it('are found from the region of the homes', () => {
    const homes = [...HOMES_EMILIA, ...HOMES_VENETO, { id: 'x', name: 'Senza regione (TEST)', regionCode: null }];
    expect(homesOfSite(EMILIA_SITE, homes)).toEqual(HOMES_EMILIA);
    expect(homesOfSite(CODE_SITE, homes)).toHaveLength(homes.length);
  });

  it('are not offered twice, unless the office was only asked', () => {
    const sites = [EMILIA_SITE, VENETO_SITE, { ...CODE_SITE, usable: false }];
    expect(sitesToConnect(sites, HOMES_EMILIA, []).map(({ site }) => site.key)).toEqual([EMILIA_SITE.key]);
    expect(sitesToConnect(sites, HOMES_EMILIA, [EMILIA_CONNECTED])).toEqual([]);
    expect(sitesToConnect(sites, HOMES_EMILIA, [EMILIA_WAITS_OFFICE])[0].portal).toBe(EMILIA_WAITS_OFFICE);
    expect(sitesToConnect(sites, HOMES_EMILIA, [{ ...EMILIA_CONNECTED, status: 'revoked' }])).toHaveLength(1);
  });

  it('ask for the least they accept', () => {
    expect(credentialKindOf(EMILIA_SITE)).toBe('password');
    expect(credentialKindOf(CODE_SITE)).toBe('otpSms');
    expect(credentialKindOf(VENETO_SITE)).toBeNull();
  });

  it('say which homes came later', () => {
    expect(homesToAdd({ propertyIds: [HOMES_EMILIA[0].id] }, [...HOMES_EMILIA, ...HOMES_VENETO], EMILIA_SITE)).toEqual(HOMES_EMILIA.slice(1));
    expect(homesToAdd({ propertyIds: null }, HOMES_EMILIA, EMILIA_SITE)).toEqual([]);
  });
});

describe('what a connection needs now', () => {
  it.each([
    [EMILIA_CONNECTED, null, 'connected'],
    [EMILIA_TESTING, null, 'checking'],
    [EMILIA_REJECTED, null, 'password'],
    [EMILIA_DOWN, null, 'problem'],
    [EMILIA_WAITS_OFFICE, null, 'credentials'],
    [codeAsked('2026-12-26T10:00:00Z'), null, 'code'],
    [codeAsked(null, { status: 'draft', lastErrorCode: 'portal.code_expired' }), null, 'code'],
    [VENETO_CONNECTED, null, 'connected'],
    [VENETO_CONNECTED, 'portalAccess', 'access'],
    [VENETO_CONNECTED, 'portalPassword', 'access'],
    [EMILIA_CONNECTED, 'portalPassword', 'password'],
    [VENETO_SPID, 'portalCode', 'code'],
    [{ ...VENETO_SPID, status: 'blocked' as const }, null, 'spid'],
    [{ ...VENETO_CONNECTED, status: 'draft' as const }, null, 'access'],
    [{ ...EMILIA_CONNECTED, status: 'draft' as const, lastErrorCode: 'portal.captcha' }, null, 'access'],
    [{ ...EMILIA_CONNECTED, status: 'revoked' as const }, 'portalAccess', 'closed'],
  ] as const)('%#: %s', (portal, question, stage) => expect(stageOf(portal, question)).toBe(stage));

  it('finds the job that waits for it', () => {
    const run = runAsking(VENETO_CONNECTED.id);
    expect(runAskingFor([run], VENETO_CONNECTED.id)).toBe(run);
    expect(runAskingFor([run], 'other')).toBeNull();
  });

  it('leaves SPID to CasaZen only when site, provider and flag allow it', () => {
    const sites = { ...PORTAL_SITES, sites: [VENETO_SITE, EMILIA_SITE] };
    expect(canEntrustSpid(sites, VENETO_SITE.key, true)).toBe(true);
    expect(canEntrustSpid(sites, VENETO_SITE.key, false)).toBe(false);
    expect(canEntrustSpid(sites, EMILIA_SITE.key, true)).toBe(false);
    expect(canEntrustSpid({ ...sites, spidProviders: sites.spidProviders.filter(({ automatic }) => !automatic) }, VENETO_SITE.key, true)).toBe(false);
  });

  it('counts days and seconds in words', () => {
    expect(dueDay('2027-01-10T00:00:00Z', 'it')).toBe('10 gennaio');
    expect(dueDay(null, 'it')).toBeNull();
    expect(filedMonth('2027-01-10T00:00:00Z')).toBe('2026-12-01');
    expect(periodName('2026-11', 'it')).toBe('novembre');
    expect(periodName('2026', 'it')).toBe('2026');
    expect(secondsLeft('2026-12-26T10:00:00Z', Date.parse('2026-12-26T09:58:55Z'))).toBe(65);
    expect(secondsLeft('2026-12-26T10:00:00Z', Date.parse('2026-12-26T10:58:55Z'))).toBe(0);
    expect(clockText(65)).toBe('1:05');
  });
});

describe('what a step leaves behind', () => {
  const HOME = '30000000-0000-4000-8000-000000000010';
  const proof = (url: string, kind = 'link') => ({ kind, url });

  it('is told from its address', () => {
    expect(resultOf(proof('/app/short-rent/bookings?chip=all&f_property=1'))).toEqual({ kind: 'bookings', url: '/app/short-rent/bookings?chip=all&f_property=1', query: '?chip=all&f_property=1' });
    expect(resultOf(proof('/app/account/owner-close/statement?owner=o-1&period=2026-11'))).toMatchObject({ kind: 'statement', ownerId: 'o-1', period: '2026-11' });
    expect(resultOf(proof('/app/account/owner-close/statement?owner=o-1&period=novembre'))).toBeNull();
    expect(resultOf(proof('/app/short-rent/monthly-close/statement?owner=o-1&period=2026-11'))).toMatchObject({ kind: 'statement', ownerId: 'o-1' });
    expect(resultOf(proof('/app/account/owner-close/payouts?period=2026-11', 'ownerPayments'))).toMatchObject({ kind: 'payouts', ownerId: null, period: '2026-11' });
    expect(resultOf(proof('/app/account/owner-close/payouts?period=2026-11&owner=o-1', 'ownerPayments'))).toMatchObject({ kind: 'payouts', ownerId: 'o-1' });
    expect(resultOf(proof('/app/account/owner-close/payouts'))).toBeNull();
    expect(resultOf(proof('/app/short-rent/compliance'))).toMatchObject({ kind: 'compliance' });
    expect(resultOf(proof(`/app/short-rent/properties/${HOME}`))).toMatchObject({ kind: 'home', propertyId: HOME });
    expect(resultOf(proof('/app/short-rent/properties/new'))).toBeNull();
    expect(resultOf(proof('//evil.example.com/app/short-rent/compliance'))).toBeNull();
  });

  it('opens only an address that can be opened', () => {
    expect(linkOf(proof(`/app/short-rent/bookings/${HOME}`, 'booking'))).toMatchObject({ label: 'booking' });
    expect(linkOf(proof('https://foto.example.com/1.jpg', 'photo'))).toMatchObject({ label: 'photo' });
    expect(linkOf(proof('https://foto.example.com/1.pdf'))).toMatchObject({ label: 'proof' });
    expect(linkOf(proof('/app/short-rent/compliance'))).toBeNull();
    expect(linkOf(proof('javascript:alert(1)'))).toBeNull();
    expect(linkOf(proof('//evil.example.com'))).toBeNull();
    expect(linkOf(proof('/api/agents/portals/x/receipts/y.pdf', 'portalReceipt'))).toBeNull();
  });

  it.each([
    ['calendar', '/app/short-rent/bookings/calendar', 'calendar'],
    ['calendar', `/app/short-rent/bookings/calendar?propertyId=${HOME}&from=2027-02-10`, 'calendar'],
    ['campaigns', '/app/short-rent/crm/campaigns', 'campaigns'],
    ['guestGroups', '/app/short-rent/crm/segments', 'guestGroups'],
    ['approvals', '/app/short-rent/approval-queue', 'approvals'],
    ['calendar', `/app/short-rent/properties/${HOME}/pricing`, 'prices'],
    ['property', `/app/short-rent/properties/${HOME}/edit`, 'homeData'],
    ['property', `/app/short-rent/properties/${HOME}/activation`, 'homeActivation'],
    ['property', `/app/short-rent/properties/${HOME}?tab=documents`, 'homeDocuments'],
    ['payment', `/app/short-rent/interventions/${HOME}`, 'payment'],
    ['page', `/app/short-rent/interventions/${HOME}`, 'proof'],
    ['property', `/app/short-rent/properties/${HOME}?tab=ical`, 'homeChannels'],
    ['property', `/app/short-rent/properties/${HOME}?tab=cin`, 'home'],
    ['guide', `/app/short-rent/settings/house-guide?propertyId=${HOME}`, 'guide'],
  ])('a page of kind %s at %s is called by its name', (kind, url, label) => expect(linkOf(proof(url, kind))).toEqual({ url, label }));

  it('the calendar of an old job opens the calendar of today', () =>
    expect(linkOf(proof('/app/short-rent/calendar', 'calendar'))).toEqual({ url: '/app/short-rent/bookings/calendar', label: 'calendar' }));

  it('a home and its tabs are one home', () => {
    const page = `/app/short-rent/properties/${HOME}`;
    const steps = [{ proof: [proof(page, 'property'), proof(`${page}?tab=documents`, 'property')] }, { proof: [proof(page, 'property'), proof(`${page}/activation`, 'property')] }];
    expect(resultsOf(steps)).toEqual([{ kind: 'home', url: page, propertyId: HOME }]);
  });

  it('names a receipt in both the forms it can have', () => {
    const short = HOME.replaceAll('-', '');
    expect(receiptOf(proof(`${short}/ricevuta%20TEST.pdf`, 'portalReceipt'))).toEqual({ connectionId: short, fileName: 'ricevuta TEST.pdf' });
    expect(receiptOf(proof(`/api/agents/portals/${HOME}/receipts/r.pdf`, 'portalReceipt'))).toEqual({ connectionId: HOME, fileName: 'r.pdf' });
    expect(receiptOf(proof(`${short}/r.pdf`, 'link'))).toBeNull();
    expect(receiptOf(proof(`${short}/../r.pdf`, 'portalReceipt'))).toBeNull();
    expect(receiptOf(proof(`${short}/%E0%A4%A`, 'portalReceipt'))).toBeNull();
  });

  it('is shown once, the last first', () => {
    const steps = [{ proof: [proof('/app/short-rent/compliance'), proof('/app/short-rent/bookings?chip=all')] }, { proof: [proof('/app/short-rent/compliance')] }];
    expect(resultsOf(steps).map(({ kind }) => kind)).toEqual(['compliance', 'bookings']);
  });

  it('a file is known by its address, and only where the files are', () => {
    const file = (url: string) => resultOf({ kind: 'ownerReport', url });
    expect(file('/api/agents/reports/owner-payments?from=2026-11&to=2026-12&format=xlsx')).toEqual({
      kind: 'report', url: '/api/agents/reports/owner-payments?from=2026-11&to=2026-12&format=xlsx', name: 'owner-payments', search: '?from=2026-11&to=2026-12&format=xlsx', from: '2026-11', to: '2026-12', format: 'xlsx',
    });
    expect(file('/api/agents/reports/owner-payments?from=oggi&format=exe')).toMatchObject({ from: null, to: null, format: null });
    for (const url of ['https://example.com/api/agents/reports/owner-payments', '//example.com/api/agents/reports/owner-payments', '/api/agents/reports/../settings', '/api/agents/reports/owner-payments/altro', '/api/users/me']) expect(file(url)).toBeNull();
    expect(linkOf({ kind: 'ownerReport', url: '/api/agents/reports/owner-payments' })).toBeNull();
  });
});
