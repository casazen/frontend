import type { Page, Route } from '@playwright/test';
import { expect, test } from './test';
import { bookingId, mockArrivalJourney, property } from './helpers/arrival-journey';
import { demoUrl } from './helpers/demo-profile';
import { mockFeatureFlags, mockNewScreens, mockPlanner, NEW_SCREENS } from './helpers/stay-journey-mock';
import { addDays, todayInRome } from '../src/lib/stay-dates';

const SHOTS = process.env.E2E_SHOT_DIR;
const FLAGS = { ...NEW_SCREENS, dashboardQueues: true, dashboardPlanner: true, dashboardCleaningAssign: true, dashboardTodayCards: true, agencyTier: true, fiscalDocumentIssuance: true };

interface Case {
  name: string;
  activity: Record<string, unknown>;
  panel: string;
  /** What the page has to be able to read, besides the usual mocks. */
  reads: [RegExp, unknown][];
  shows: RegExp;
}

const today = todayInRome();
const ownerId = 'cf000000-0000-4000-8000-0000000000a1';
const cleaning = { serviceRequestId: 's1', status: 'Accepted', supplierOrgId: 'sup1', supplierName: 'Pulito TEST' };
const documentTest = {
  ownerName: 'Renzo TEST', visible: true, downloads: 1,
  document: {
    id: 'doc1', propertyOwnerId: ownerId, propertyId: property.id, propertyName: property.name, title: 'Assicurazione TEST', expiresOn: addDays(today, 5), expiryState: 'expiring',
    versions: [{ id: 'v1', versionNumber: 1, createdAt: `${today}T06:00:00Z` }], updatedAt: `${today}T06:00:00Z`,
  },
};

const CASES: Case[] = [
  {
    name: 'pulizia', panel: 'cleaning-assign', shows: /Chi pulisce/,
    activity: { activityType: 'CleaningDue', action: 'CompleteCheckOut', entityType: 'Booking', entityId: bookingId },
    reads: [[/\/bookings\/[^/]+\/cleaning(\?|$)/, {
      bookingId, propertyId: property.id, checkOutDate: addDays(today, 3), cleaning: null, suggestedStart: `${addDays(today, 3)}T11:00:00`, durationMinutes: 120, currency: 'EUR',
      candidates: [
        { supplierOrgId: 'sup1', name: 'Pulito TEST', own: true, isDefault: false, agreedPriceCents: 6000, free: true },
        { supplierOrgId: 'sup2', name: 'Lindo TEST', own: false, isDefault: false, agreedPriceCents: null, free: false, freeFrom: `${addDays(today, 3)}T15:00:00` },
      ],
    }]],
  },
  {
    name: 'sposta-pulizia', panel: 'cleaning-move', shows: /Sposta e avvisa il fornitore/,
    activity: { activityType: 'CleaningDateChanged', action: 'ReviewServiceRequest', entityType: 'Booking', entityId: bookingId },
    reads: [[/\/bookings\/[^/]+\/cleaning\/schedule(\?|$)/, {
      bookingId, propertyId: property.id, cleaning, currentStart: `${addDays(today, 2)}T11:00:00`, suggestedStart: `${addDays(today, 3)}T10:30:00`,
      checkInDate: today, checkOutDate: addDays(today, 3), durationMinutes: 120, canMove: true, supplierFree: true,
    }]],
  },
  {
    name: 'documento-proprietario', panel: 'renew-owner-document', shows: /Salva il nuovo documento/,
    activity: { activityType: 'OwnerDocumentExpiring', action: 'RenewOwnerDocument', entityType: 'OwnerDocumentVersion', entityId: 'v1' },
    reads: [[/\/owner-collaboration\/documents(\?|$)/, [documentTest]]],
  },
  {
    name: 'soggiorno-proprietario', panel: 'owner-stay', shows: /Approva/,
    activity: { activityType: 'OwnerStayToReview', action: 'ReviewOwnerStay', entityType: 'OwnerStayRequest', entityId: 'st1' },
    reads: [[/\/owner-stays(\?|$)/, [{ ownerName: 'Ada TEST', stay: { id: 'st1', propertyOwnerId: ownerId, propertyId: property.id, propertyName: property.name, startDate: addDays(today, 20), endDate: addDays(today, 25), nights: 5, state: 'requested' } }]]],
  },
  {
    name: 'fattura', panel: 'issue-invoice', shows: /non si|modific/i,
    activity: { activityType: 'FiscalDocument', action: 'ReviewFiscalDocument', entityType: 'FiscalDocument', entityId: 'd1', reason: 'fiscal_document_to_issue' },
    reads: [[/\/fiscal\/documents\/d1(\?|$)/, {
      id: 'd1', source: 'CasaZen', kind: 'Invoice', status: 'Draft', paymentState: 'paid', sdiStatus: 'not_sent', number: null, currency: 'EUR', total: 320, taxableBase: 290.91, vatAmount: 29.09, stampDuty: 0,
      recipientName: 'Omar TEST', lines: [{ lineNumber: 1, description: 'Soggiorno TEST', quantity: 1, unitPrice: 290.91, vatRatePercent: 10, totalPrice: 290.91 }],
    }]],
  },
  {
    name: 'annuncio', panel: 'fix-listing', shows: /Toglilo per me/,
    activity: { activityType: 'PublicationError', action: 'FixListing', entityType: 'ListingChannelState', entityId: 'l1' },
    reads: [
      [/\/properties\/[^/]+\/channel-status(\?|$)/, { channels: [{ channel: 'Airbnb', status: 'ToFix', missing: [], reason: 'Nella descrizione c’è un numero di telefono.' }] }],
      [/\/properties\/[^/]+\/site-profile(\?|$)/, { translations: { en: { description: 'Bright flat near the lake, with a private garden. Call us at +39 000 000 0000.' } } }],
    ],
  },
];

async function prepare(page: Page, { activity, reads }: Case) {
  await mockArrivalJourney(page);
  await mockNewScreens(page);
  await mockPlanner(page);
  await mockFeatureFlags(page, FLAGS);
  await page.route(/\/api\/me\/activities(\?|$)/, (route) => route.fulfill({ json: [
    { id: 'TEST-P1', propertyId: property.id, reason: null, dueAt: `${today}T21:00:00Z`, urgency: 'High', createdAt: `${today}T06:00:00Z`, ...activity },
  ] }));
  for (const [url, json] of reads) await page.route(url, (route: Route) => (route.request().method() === 'GET' ? route.fulfill({ json }) : route.fallback()));
}

for (const width of [1440, 390]) {
  for (const item of CASES) {
    test(`the card opens the work: ${item.name}, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await prepare(page, item);
      await page.goto(demoUrl('/app/short-rent', 'short-stay'));
      await page.locator('[data-card="TEST-P1"], [data-card$="TEST-P1"]').first().locator('[data-panel-open]').click();
      const panel = page.getByTestId('today-panel');
      await expect(panel).toHaveAttribute('data-panel', item.panel);
      await expect(panel.getByText(item.shows).first()).toBeVisible();
      await expect(panel).not.toContainText(/panels\.|\{\{/);
      const needed = panel.locator('[data-panel-needed]');
      if (await needed.count() > 0) await expect.poll(() => needed.first().evaluate((element) => element.contains(document.activeElement))).toBe(true);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.waitForTimeout(500);
      await page.screenshot({ path: SHOTS ? `${SHOTS}/${item.name}-${width}.png` : test.info().outputPath(`${item.name}-${width}.png`) });
    });
  }
}

test('a document of the owner is renewed from the card, once', async ({ page }) => {
  const item = CASES[2];
  await prepare(page, item);
  let sent = 0;
  await page.route(/\/owner-collaboration\/documents\/doc1\/versions$/, (route) => { sent += 1; return route.fulfill({ status: 201, json: documentTest }); });
  await page.goto(demoUrl('/app/short-rent', 'short-stay'));
  await page.locator('[data-card="TEST-P1"], [data-card$="TEST-P1"]').first().locator('[data-panel-open]').click();
  const panel = page.getByTestId('today-panel');
  await panel.locator('input[type="file"]').setInputFiles({ name: 'polizza-test.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 TEST') });
  await panel.getByLabel('Scade il').fill(addDays(today, 370));
  await panel.getByTestId('panel-submit').click();
  await expect(page.getByTestId('panel-done')).toContainText('Nuovo documento salvato');
  expect(sent).toBe(1);
});
