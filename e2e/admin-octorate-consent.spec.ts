import type { Page } from '@playwright/test';
import { test, expect } from './test';
import { demoUrl, setDemoProfile } from './helpers/demo-profile';

test.setTimeout(120_000);
const applicationLoad = { timeout: 30_000 };

const preparationPath = '/app/admin/property-preparation';
const callbackPath = '/app/short-rent/integrations/octorate';
const agencyId = '10000000-0000-4000-8000-000000000001';
const agencyName = 'Agenzia del Sole';
const adminApi = '/api/admin/octorate-preparation';
const agencyConsentApi = `${adminApi}/organizations/${agencyId}/consent`;
const state = `staff.${agencyId.replaceAll('-', '')}.D1ZzTOsNVQpFrSlQbHIoCs1U6XHLPcUZN3xUlhzFcSo`;
const provider = 'https://consent.example.test';
const code = 'synthetic-authorization-code';

const properties = ['Casa del Fiume', 'Casa del Porto', 'Casa del Parco'].map((name, index) => ({
  id: `20000000-0000-4000-8000-00000000000${index + 1}`,
  batchId: '30000000-0000-4000-8000-000000000001',
  orgId: agencyId,
  organizationName: agencyName,
  canAuthorizeManagedConsent: true,
  propertyId: `40000000-0000-4000-8000-00000000000${index + 1}`,
  propertyName: name,
  accommodationId: String(91001 + index),
  status: 'WaitingForLicense',
  supplierReference: null,
  errorCode: 'octorate_auth_failed',
  updatedAt: '2026-11-20T08:15:00Z',
  lastFailedOperation: 'ReadAccommodation',
  lastUpstreamStatusCode: 403,
}));
const otherAgencyProperty = {
  ...properties[0],
  id: '20000000-0000-4000-8000-000000000004',
  batchId: '30000000-0000-4000-8000-000000000002',
  orgId: '10000000-0000-4000-8000-000000000002',
  organizationName: 'Agenzia delle Alpi',
  propertyId: '40000000-0000-4000-8000-000000000004',
  propertyName: 'Casa del Monte',
  accommodationId: '91004',
};

async function startStaffConsent(page: Page) {
  const calls: string[] = [];
  const exchanges: unknown[] = [];
  await setDemoProfile(page, 'admin');
  await page.route('**/api/public/features', route => route.fulfill({ json: { octorateConnector: true } }));
  await page.route(`**${adminApi}`, route => route.fulfill({ json: [...properties, otherAgencyProperty] }));
  await page.route(`**${adminApi}/candidates?*`, route => route.fulfill({ json: { items: [], hasMore: false } }));

  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/api/octorate/connect/') || path.startsWith(`${adminApi}/organizations/`)) {
      calls.push(`${request.method()} ${path}`);
    }
  });
  await page.route(`**${agencyConsentApi}/start`, route => {
    const url = new URL('/authorize', provider);
    url.searchParams.set('state', state);
    url.searchParams.set('redirect_uri', new URL(callbackPath, page.url()).href);
    return route.fulfill({ json: { authorizationUrl: url.href } });
  });
  await page.route(`**${agencyConsentApi}/complete`, route => {
    exchanges.push(route.request().postDataJSON());
    return route.fulfill({ json: { verifiedCount: properties.length } });
  });
  await page.route(`${provider}/authorize?*`, route => {
    const params = new URL(route.request().url()).searchParams;
    const granted = new URL(params.get('redirect_uri')!);
    granted.searchParams.set('state', params.get('state')!);
    const denied = new URL(granted);
    granted.searchParams.set('code', code);
    denied.searchParams.set('error', 'access_denied');
    return route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<a href="${granted.href}">Concedi accesso</a> <a href="${denied.href}">Annulla</a>`,
    });
  });

  await page.goto(demoUrl(preparationPath, 'admin'), { waitUntil: 'domcontentloaded' });
  const agency = page.getByRole('region', { name: new RegExp(agencyName) });
  const authorize = agency.getByRole('button', { name: 'Autorizza l’accesso alle strutture' });
  await expect(authorize).toBeVisible(applicationLoad);
  await authorize.click();
  await expect(page).toHaveURL(url => url.origin === provider && url.pathname === '/authorize');
  return { calls, exchanges };
}

test('il super admin autorizza tre strutture di una sola agenzia e torna alla preparazione', async ({ page }) => {
  const { calls, exchanges } = await startStaffConsent(page);
  await page.getByRole('link', { name: 'Concedi accesso' }).click();

  await expect(page).toHaveURL(url => url.pathname === preparationPath && !url.searchParams.has('code') && !url.searchParams.has('state'), applicationLoad);
  await expect(page.getByText(/Accesso verificato per 3 strutture/)).toBeVisible(applicationLoad);
  expect(exchanges).toEqual([{ code, state }]);
  await page.reload();
  const agency = page.getByRole('region', { name: new RegExp(agencyName) });
  await expect(agency.getByRole('button', { name: 'Autorizza l’accesso alle strutture' })).toBeVisible(applicationLoad);
  expect(calls).toEqual([`POST ${agencyConsentApi}/start`, `POST ${agencyConsentApi}/complete`]);
});

test('il super admin può annullare il consenso sul provider senza scambiare un codice', async ({ page }) => {
  const { calls, exchanges } = await startStaffConsent(page);
  await page.getByRole('link', { name: 'Annulla' }).click();

  await expect(page).toHaveURL(url => url.pathname === preparationPath && !url.searchParams.has('error') && !url.searchParams.has('state'), applicationLoad);
  await expect(page.getByText(/Autorizzazione annullata sul channel manager/)).toBeVisible(applicationLoad);
  expect(calls).toEqual([`POST ${agencyConsentApi}/start`]);
  expect(exchanges).toHaveLength(0);
});

test('il rifiuto di una struttura dopo il consenso mostra gli elementi utili all’assistenza', async ({ page }) => {
  const { calls } = await startStaffConsent(page);
  await page.route(`**${agencyConsentApi}/complete`, route => route.fulfill({
    status: 409,
    contentType: 'application/problem+json',
    body: JSON.stringify({
      code: 'octorate_managed_consent_refused',
      accommodationId: properties[1].accommodationId,
      upstreamStatus: 403,
      upstreamType: 'ApiSecurityException',
    }),
  }));
  await page.getByRole('link', { name: 'Concedi accesso' }).click();

  const problem = page.getByRole('alert').filter({ hasText: 'ApiSecurityException' });
  await expect(problem).toContainText('HTTP 403', applicationLoad);
  await expect(problem).toContainText(properties[1].accommodationId);
  expect(calls).toEqual([`POST ${agencyConsentApi}/start`, `POST ${agencyConsentApi}/complete`]);
  await expect(page.getByText(/Accesso verificato per 3 strutture/)).toHaveCount(0);
});

test('un gestore che raggiunge il ritorno staff non scambia il codice', async ({ page }) => {
  await setDemoProfile(page, 'short-stay');
  const posts: string[] = [];
  page.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/complete')) {
      posts.push(new URL(request.url()).pathname);
    }
  });
  const params = new URLSearchParams({ code, state });
  await page.goto(demoUrl(`${callbackPath}?${params}`, 'short-stay'), { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(url => !url.searchParams.has('code') && !url.searchParams.has('state'), applicationLoad);
  await expect(page.getByRole('button', { name: 'Autorizza l’accesso alle strutture' })).toHaveCount(0);
  expect(posts).toEqual([]);
});
