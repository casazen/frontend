import { expect, test } from './test';
import { demoUrl } from './helpers/demo-profile';
import { pinE2eLocale } from './helpers/locale';

test('staff billing opens the invoice on mobile, confirms one XML submission and checks its receipt', async ({ page }) => {
  await pinE2eLocale(page, 'it');
  await page.addInitScript(() => localStorage.setItem('casazen_cookie_consent', 'rejected'));
  const api = '**/api/admin/platform-invoices';
  const invoice = {
    automationKind: null, fiscalNumber: null, fiscalDate: null, commissionAmount: null,
    id: 'invoice-1', orgId: 'workspace-1', orgName: 'Studio Rossi Srl',
    stripeInvoiceId: 'in_1', stripeInvoiceNumber: 'CZ-001', currency: 'eur',
    totalAmount: 61, amountExVat: 50, vatAmount: 11, vatTreatment: 'taxed', vatRatePercent: 22,
    vatId: 'IT12345678901', customerCountry: 'IT', taxCountry: 'IT', ossApplied: false,
    sdiStatus: 'manual_required', createdAt: '2026-07-14T00:00:00Z',
  };
  let submits = 0;
  await page.route(api + '?*', (route) => route.fulfill({
    json: { items: [invoice], totalCount: 1, page: 1, pageSize: 20 },
  }));
  await page.route(api + '/sdi-config', (route) => route.fulfill({ json: { configured: true, providerName: 'Test' } }));
  await page.route(api + '/invoice-1/sdi-submit', (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({ xml: '<Invoice />' });
    submits++;
    Object.assign(invoice, { sdiStatus: 'submitted', sdiTransmissionId: 'tx-123' });
    return route.fulfill({ json: invoice });
  });
  await page.route(api + '/invoice-1/sdi-status', (route) => route.fulfill({ json: { status: 'delivered', errorCode: null } }));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(demoUrl('/app/admin/billing', 'admin'));
  await page.getByRole('button', { name: 'CZ-001' }).click();
  await page.getByRole('button', { name: 'Invia allo SdI' }).click();
  const confirm = page.getByRole('button', { name: 'Conferma invio' });
  await expect(confirm).toBeDisabled();
  await page.getByLabel('File XML FatturaPA').setInputFiles({
    name: 'test.xml', mimeType: 'application/xml', buffer: Buffer.from('<Invoice />'),
  });
  await expect(confirm).toBeDisabled();
  await page.getByRole('checkbox', { name: /Ho verificato il documento/ }).check();
  await confirm.click();
  await page.getByRole('button', { name: 'Verifica esito SdI' }).click();
  await expect(page.getByText('Il provider conferma la consegna della fattura.')).toBeVisible();
  expect(submits).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1440, height: 900 });
  const table = page.getByRole('table');
  await expect(table).toBeVisible();
  await expect(table.getByText('Inviata al provider')).toBeVisible();
});
