import { expect, test } from './test';
import { demoUrl, setDemoProfile } from './helpers/demo-profile';
import { pinE2eLocale } from './helpers/locale';
import { mockSupplierConsoleApi } from './helpers/supplier-console-mock';

test('supplier can export XML without a subscription and only a verified grant opens the invoice editor', async ({ page }) => {
  await setDemoProfile(page, 'supplier');
  await pinE2eLocale(page);
  await page.addInitScript(() => localStorage.setItem('casazen_cookie_consent', 'rejected'));
  await mockSupplierConsoleApi(page, { active: true });
  let active = false;
  const vat = '09876543217';
  const base = '**/api/supplier';
  await page.route(base + '/fiscal/delegation', route => route.fulfill({
    json: { addonActive: active, delegated: active, canSubmit: active },
  }));
  await page.route(base + '/fiscal/profile', route => route.fulfill({
    json: { legalName: 'Servizi Demo', vatNumber: vat, fatturaPaRegimeCode: 'RF01' },
  }));
  await page.route(base + '/fiscal/openapi', route => route.fulfill({
    json: { available: true, sandbox: true, addonActive: active, delegated: active, issuers: [
      { profileId: 'issuer-1', vat, name: 'Servizi Demo', owner: false, delegated: active, active, remaining: 49, used: 1, included: 50, extra: 0 },
    ] },
  }));
  await page.route(base + '/invoicing/documents**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/xml')) return route.fulfill({
      contentType: 'application/xml', headers: { 'Content-Disposition': 'attachment; filename="IT09876543217_B001.xml"' },
      body: '<FatturaElettronica />',
    });
    return route.fulfill({ json: path.endsWith('/free') ? [] : [
      { id: 'one', kind: 'invoice', number: 'FS/2026/01', status: 'manual', amountCents: 12200, issuedAt: '2026-12-01T10:00:00Z' },
    ] });
  });
  const url = demoUrl('/app/supplier/invoices?checkout=success', 'supplier');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url);
  const download = page.getByRole('button', { name: 'Scarica XML' });
  await expect(download).toBeVisible();
  const create = page.getByRole('button', { name: 'Nuova fattura' });
  await expect(create).toHaveCount(0);
  const file = page.waitForEvent('download');
  await download.click();
  expect((await file).suggestedFilename()).toBe('IT09876543217_B001.xml');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  active = true;
  await page.goto(url);
  await expect(create).toBeVisible();
  await create.click();
  await expect(page.getByRole('dialog').last()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('paid supplier request opens only its invoice on desktop and mobile', async ({ page }) => {
  await setDemoProfile(page, 'supplier');
  await pinE2eLocale(page);
  await page.addInitScript(() => localStorage.setItem('casazen_cookie_consent', 'rejected'));
  await mockSupplierConsoleApi(page, { active: true });
  const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
  const base = '**/api/supplier';
  await page.route(base + '/inbox/' + id, route => route.fulfill({ json: {
    id, status: 'Pagato', category: 'cleaning', urgency: 'Normal', rentalContext: 'ShortRent',
    propertyId: 'p1', propertyName: 'Casa Lago', city: 'Roma', postalCode: '00184', history: [],
    createdAt: '2026-11-20T09:00:00Z', updatedAt: '2026-11-25T09:00:00Z', scheduledFor: '2026-11-25',
    price: { amountCents: 20000, basis: 'estimated', currency: 'EUR' }, paymentMode: 'Online',
    payment: { status: 'Released', amountCents: 22000, commissionCents: 2000, netCents: 20000 },
  } }));
  await page.route(base + '/fiscal/delegation', route => route.fulfill({
    json: { addonActive: false, delegated: false, canSubmit: false },
  }));
  await page.route(base + '/invoicing/documents**', route => route.fulfill({
    json: new URL(route.request().url()).searchParams.get('requestId') === id ? [
      { id: 'one', requestId: id, kind: 'invoice', number: 'TEST-FT-01', status: 'manual', amountCents: 22000, issuedAt: '2026-11-25T10:00:00Z' },
    ] : [],
  }));
  await page.goto(demoUrl('/app/supplier/inbox/' + id, 'supplier'));
  const sidebar = page.getByRole('complementary').first();
  await expect(sidebar.getByRole('link', { name: 'Fatture', exact: true })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Impostazioni', exact: true })).toBeVisible();
  await expect(page.getByText(/TEST-FT-01/)).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.getByRole('button', { name: 'Scarica XML' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const settings = page.getByRole('link', { name: 'Impostazioni fatturazione' });
  await settings.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/supplier\/settings\?tab=fatturazione/);
});
