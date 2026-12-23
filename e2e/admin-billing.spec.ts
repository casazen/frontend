import { expect, test } from './test';
import { demoUrl } from './helpers/demo-profile';
import { pinE2eLocale } from './helpers/locale';

test('staff billing opens the invoice on mobile, confirms one XML submission and checks its receipt', async ({ page }) => {
  await pinE2eLocale(page, 'it');
  await page.addInitScript(() => localStorage.setItem('casazen_cookie_consent', 'rejected'));
  await page.route('**/api/public/features', route => route.fulfill({ json: { platformFiscalAutomation: false } }));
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
  await page.getByRole('button', { name: 'Invia allo SDI con XML…' }).click();
  const confirm = page.getByRole('button', { name: 'Invia allo SDI', exact: true });
  await expect(confirm).toBeDisabled();
  await page.getByLabel('File XML FatturaPA').setInputFiles({
    name: 'test.xml', mimeType: 'application/xml', buffer: Buffer.from('<Invoice />'),
  });
  await expect(confirm).toBeDisabled();
  await page.getByRole('checkbox', { name: /Ho verificato il documento/ }).check();
  await confirm.click();
  await page.getByRole('button', { name: 'Verifica esito SDI' }).click();
  await expect(page.getByText('Il provider conferma la consegna della fattura.')).toBeVisible();
  expect(submits).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1440, height: 900 });
  const table = page.getByRole('table');
  await expect(table).toBeVisible();
  await expect(table.getByText('Inviata al provider')).toBeVisible();
});

test('staff sees the next action on mobile and checks an uncertain Openapi result without submitting again', async ({ page }) => {
  await pinE2eLocale(page, 'it');
  await page.addInitScript(() => localStorage.setItem('casazen_cookie_consent', 'rejected'));
  await page.route('**/api/public/features', route => route.fulfill({ json: { platformFiscalAutomation: true, sdiSubmission: true } }));
  const uncertainId = 'c2dc9602-2921-43f5-a116-ce9bb5a198c9';
  const common = {
    orgId: 'workspace-1', orgName: 'Studio Rossi Srl', totalAmount: 61, amountExVat: 50, vatAmount: 11,
    currency: 'eur', createdAt: '2026-07-14T00:00:00Z', sdiTransmissionId: null,
  };
  const items = [
    { ...common, id: 'legacy', automationKind: null, stripeInvoiceNumber: 'TEST-001', sdiStatus: 'manual_required' },
    { ...common, id: 'tax', automationKind: null, stripeInvoiceNumber: 'TEST-002', sdiStatus: 'manual_required', taxReviewReason: 'not_collecting' },
    { ...common, id: uncertainId, automationKind: 'manual', fiscalNumber: 'TEST/2026/01', sdiStatus: 'failed', approvedSandbox: true, dispatchState: 'uncertain', hasDraft: true },
  ];
  const operations: string[] = [];
  await page.route('**/api/admin/platform-issuance/**', (route) => {
    if (route.request().method() === 'POST') {
      operations.push(new URL(route.request().url()).pathname);
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: { sandbox: true, channelReady: false, issuerReady: false, settings: { enabled: false } } });
  });
  await page.route('**/api/admin/platform-invoices?*', route => route.fulfill({ json: { items, totalCount: items.length, page: 1, pageSize: 20 } }));
  await page.route('**/api/admin/platform-fiscal/' + uncertainId, route => route.fulfill({
    json: {
      invoice: { ...items[2], number: 'TEST/2026/01', kind: 'manual', party: common.orgName, status: 'failed', net: 50, vat: 11, total: 61 },
      attempts: [], movements: [], assignedToMe: false,
    },
  }));
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(demoUrl('/app/admin/billing', 'admin'));
  await expect(page.getByRole('button', { name: 'Nuova fattura' })).toBeVisible();
  await expect(page.locator('a[href="/app/admin/settings/invoicing"]').first()).toHaveAttribute('href', '/app/admin/settings/invoicing');
  await page.getByRole('button', { name: 'TEST-001' }).click();
  await expect(page.getByRole('dialog', { name: 'TEST-001' }).getByRole('button', { name: 'Prepara fattura' })).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.getByRole('button', { name: 'TEST/2026/01' }).click();
  const panel = page.getByRole('dialog', { name: 'TEST/2026/01' });
  await panel.getByRole('button', { name: 'Cerca invio su Openapi' }).click();
  await expect(panel.getByText(/Controllo completato/)).toBeVisible();
  await expect(panel.getByRole('button', { name: /Riprova|Ripeti simulazione/ })).toHaveCount(0);
  expect(operations).toEqual(['/api/admin/platform-issuance/' + uncertainId + '/refresh']);
});
