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
