import { PDFDocument } from 'pdf-lib';
import { type Page } from '@playwright/test';
import { test, expect } from './test';

const ownerId = 'aaaaaaaa-aaaa-4000-8000-000000000001';
const version = 'bbbbbbbb-bbbb-4000-8000-000000000002';
const payoutId = 'cccccccc-cccc-4000-8000-000000000003';
const slip = { payoutId, number: 2028, paidOn: '2026-11-18', currency: 'CHF', netAmount: 241.38 };
const statement = {
  statementId: version,
  agencyId: 'agency',
  agencyName: 'Agenzia Lago Demo',
  year: 2026,
  month: 10,
  version: 1,
  publishedAt: '2026-11-18T09:00:00Z',
  hasPdf: true,
  superseded: false,
  payoutSlips: [slip],
  totals: {
    gross: 602.92,
    channelFees: -91.9,
    withholding: 0,
    commission: -129.64,
    charges: -140,
    corrections: 0,
    net: 241.38,
    payments: 0,
    openingBalance: 0,
    closingBalance: 241.38,
  },
};
const invoice = {
  invoiceId: 'invoice',
  agencyId: 'agency',
  agencyName: 'Agenzia Lago Demo',
  number: '000007508',
  issueDate: '2026-11-18',
  kind: 'Invoice',
  total: 361.54,
  currency: 'CHF',
  periodYear: 2026,
  periodMonth: 10,
  statementId: version,
  creditedInFull: false,
};

async function pdfFixture(page: Page, path: string) {
  const doc = await PDFDocument.create();
  for (const text of ['Prima pagina', 'Seconda pagina']) doc.addPage().drawText(text, { x: 60, y: 700, size: 32 });
  const body = Buffer.from(await doc.save());
  await page.route(path, (route) => route.fulfill({ contentType: 'application/pdf', body }));
}

test('the owner filters the documents and pages through the protected payout PDF on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/owner-portal/**', (route) => {
    const tail = new URL(route.request().url()).pathname.split('/').pop();
    return route.fulfill({ json: tail === 'statements' ? [statement] : tail === 'invoices' ? [invoice] : [] });
  });
  await pdfFixture(page, '**/api/owner-portal/statements/*/payouts/*/pdf*');
  await page.goto('/portale-proprietari/contabilita');
  await page.getByRole('button', { name: 'Fatture', exact: true }).click();
  await expect(page.getByTestId('owner-pm-invoice')).toBeVisible();
  await expect(page.getByTestId('owner-statement')).toHaveCount(0);
  await page.getByRole('button', { name: 'Rendiconti e distinte' }).click();
  await page.getByRole('button', { name: 'Anteprima di Distinta n. 2028' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('img', { name: 'Pagina 1 di 2' })).toBeVisible();
  await expect
    .poll(() =>
      dialog.locator('canvas').evaluate((canvas) => {
        const context = canvas.getContext('2d');
        if (!context || canvas.width <= 300) return false;
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        for (let offset = 0; offset < pixels.length; offset += 16) {
          if (pixels[offset + 3] === 255 && pixels[offset] < 80) return true;
        }
        return false;
      }),
    )
    .toBe(true);
  await dialog.getByRole('button', { name: 'Pagina successiva' }).click();
  await expect(dialog.getByRole('img', { name: 'Pagina 2 di 2' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Pagina successiva' })).toBeDisabled();
  const downloading = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Scarica il PDF' }).click();
  expect((await downloading).suggestedFilename()).toBe('distinta-2028.pdf');
});

test('the agency searches numbered slips by payment month on the invoice register', async ({ page }) => {
  await page.route('**/api/public/features', (route) =>
    route.fulfill({ json: { agencyTier: true, ownerInvoicing: true, ownerSettlementRules: true } }),
  );
  await page.route('**/api/orgs/me/entitlement', (route) => route.fulfill({ json: { isAgency: true, planTier: 'Agency' } }));
  await page.route('**/api/owners', (route) => route.fulfill({ json: [{ id: ownerId, firstName: 'Nora', lastName: 'Riva' }] }));
  await page.route(
    (url) => url.pathname === '/api/owner-invoices',
    (route) => route.fulfill({ json: [] }),
  );
  await page.route('**/api/owner-accounting/payouts*', (route) =>
    route.fulfill({
      json: [
        { ...slip, id: payoutId, ownerId, statementVersionId: version, slipNumber: 2028, status: 'Confirmed' },
        { ...slip, id: 'reversed', ownerId, statementVersionId: version, slipNumber: 2027, status: 'Reversed' },
        { ...slip, id: 'october', paidOn: '2026-10-18', ownerId, statementVersionId: version, slipNumber: 1999, status: 'Confirmed' },
        { ...slip, id: 'legacy', ownerId, statementVersionId: version, slipNumber: null, status: 'Confirmed' },
      ],
    }),
  );
  await page.goto('/e2e/fixtures/owner-document-desk.html?view=slips&period=2026-11');
  await expect(page.getByTestId('agency-document-slip')).toHaveCount(1);
  await expect(page.getByTestId('agency-document-slip')).toContainText('Nora Riva');
  await expect(page.getByTestId('agency-document-slip')).toContainText('241,38');
  const filtered = page.waitForRequest((request) => new URL(request.url()).searchParams.get('ownerId') === ownerId);
  await page.getByTestId('owner-invoices-filters-button').click();
  await page.getByTestId('owner-invoices-filter-owner').selectOption(ownerId);
  await filtered;
  await page.getByRole('button', { name: 'Fatture', exact: true }).click();
  await expect(page.getByTestId('owner-invoices-empty')).toBeVisible();
  await expect(page.getByTestId('agency-document-slip')).toHaveCount(0);
});
