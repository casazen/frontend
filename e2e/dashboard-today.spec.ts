import { expect, test } from './test';
import { bookingId, mockArrivalJourney, property } from './helpers/arrival-journey';
import { demoUrl } from './helpers/demo-profile';
import { mockFeatureFlags, mockNewScreens, mockPlanner, NEW_SCREENS } from './helpers/stay-journey-mock';
import { addDays, todayInRome } from '../src/lib/stay-dates';

const SHOTS = process.env.E2E_SHOT_DIR;

for (const width of [1440, 390]) {
  test(`the Cruscotto is the list of today, tied to the pages where the work is done, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const today = todayInRome();
    const activity = { entityType: 'PropertyPeriod:2026-11', entityId: property.id, propertyId: property.id, reason: null, createdAt: `${today}T06:00:00Z` };
    await mockArrivalJourney(page);
    await mockNewScreens(page);
    await mockPlanner(page);
    await mockFeatureFlags(page, { ...NEW_SCREENS, dashboardQueues: true, dashboardPlanner: true, dashboardCleaningAssign: true });
    await page.route(/\/api\/me\/activities(\?|$)/, (route) => route.fulfill({ json: [
      { ...activity, id: 'TEST-A1', activityType: 'IstatDeadline', action: 'UploadIstatProof', dueAt: `${today}T21:00:00Z`, urgency: 'High' },
      { ...activity, id: 'TEST-A2', activityType: 'TouristTaxDeadline', action: 'OpenTouristTax', dueAt: `${addDays(today, 9)}T21:00:00Z`, urgency: 'Low' },
    ] }));
    await page.route(/\/api\/compliance\/archive(\?|$)/, (route) => route.fulfill({ json: { items: [], total: 0, page: 1, pageSize: 25 } }));
    await page.goto(demoUrl('/app/short-rent', 'short-stay'));

    const items = page.getByTestId('home-work-item');
    await expect(items.filter({ hasText: 'ISTAT' })).toBeVisible();
    await expect(page.getByTestId('home-work-later-toggle')).toBeVisible();
    await expect(page.getByTestId('planner-grid')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: SHOTS ? `${SHOTS}/cruscotto-${width}.png` : test.info().outputPath(`cruscotto-${width}.png`) });

    await items.filter({ hasText: 'ISTAT' }).getByRole('link', { name: /Carica la prova/ }).click();
    await expect(page).toHaveURL(/\/app\/short-rent\/alloggiati\/reports\?.*period=2026-11/);
    await expect(page.getByTestId('proof-upload-dialog')).toBeVisible();
    await expect(page.getByTestId('proof-upload-month')).toHaveValue('2026-11');
  });
}

interface Path {
  name: string;
  activity: Record<string, unknown>;
  button: RegExp;
  guide: string;
  /** What has to be on the page, and the element the hint is pinned to. */
  opens: string;
  next?: string;
  field?: string;
}

const PATHS: Path[] = [
  { name: 'a receipt to upload', activity: { activityType: 'ReceiptToRetrieve', action: 'UploadAlloggiatiProof', entityType: 'Booking', entityId: bookingId }, button: /Carica la ricevuta/, guide: 'receipt', opens: 'proof-upload-dialog', next: 'proof-upload-drop' },
  { name: 'guests to report', activity: { activityType: 'AlloggiatiDeadline', action: 'UploadAlloggiatiProof', entityType: 'Booking', entityId: bookingId, reason: 'deadline_overdue' }, button: /Comunica gli ospiti/, guide: 'alloggiati', opens: 'booking-alloggiati-card', next: 'alloggiati-edit-guests' },
  { name: 'the tourist tax of a municipality', activity: { activityType: 'MunicipalityTaxRateMissing', action: 'EnterMunicipalityTaxRate', entityType: 'Property', entityId: property.id }, button: /Inserisci l'imposta/, guide: 'taxRate', opens: 'property-tax-rate-dialog', field: 'tax-rate-rate' },
];

for (const width of [1440, 390]) {
  for (const path of PATHS) {
    test(`the Cruscotto leads by hand to ${path.name}, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const today = todayInRome();
      await mockArrivalJourney(page);
      await mockNewScreens(page);
      await mockPlanner(page);
      await mockFeatureFlags(page, { ...NEW_SCREENS, dashboardPlanner: true });
      await page.route(/\/api\/me\/activities(\?|$)/, (route) => route.fulfill({ json: [
        { id: 'TEST-G1', propertyId: property.id, reason: null, dueAt: `${today}T21:00:00Z`, urgency: 'High', createdAt: `${today}T06:00:00Z`, ...path.activity },
      ] }));
      await page.route(/\/api\/compliance\/archive(\?|$)/, (route) => route.fulfill({ json: { items: [], total: 0, page: 1, pageSize: 25 } }));
      await page.route(/\/api\/compliance\/archive\/proofs\/coverage/, (route) => route.fulfill({ json: { day: today, stays: 1, properties: [{ propertyId: property.id, propertyName: property.name, stays: 1 }] } }));
      await page.route(/\/api\/properties\/[^/]+\/completeness/, (route) => route.fulfill({ json: { propertyId: property.id, complete: 0, total: 0, sections: [] } }));
      await page.route(/\/tourist-tax-rate(\?|$)/, (route) => route.fulfill({ json: { city: 'Comune di prova', rate: null, officialRateInForce: false } }));
      await page.goto(demoUrl('/app/short-rent', 'short-stay'));

      await page.getByTestId('home-work-item').getByRole('link', { name: path.button }).click();
      await expect(page).toHaveURL(new RegExp(`guide=${path.guide}`));
      await expect(page.getByTestId('guide-banner')).toHaveAttribute('data-state', 'found');
      const place = page.getByTestId(path.opens);
      await expect(place).toBeInViewport();
      if (path.next) await expect(page.getByTestId(path.next)).toHaveAttribute('data-guide-next', '');
      if (path.field) await expect(page.locator(`#${path.field}`)).toHaveAttribute('data-guide-next', '');
      const further = page.getByTestId('guide-further');
      await expect(page.getByTestId('guide-hint').or(further).filter({ visible: true })).toBeVisible();
      if (await further.isVisible() && !path.opens.endsWith('dialog')) await further.click();
      if (path.next && !path.opens.endsWith('dialog')) await expect(page.getByTestId('guide-hint')).toBeVisible();
      await page.screenshot({ path: SHOTS ? `${SHOTS}/${path.guide}-${width}.png` : test.info().outputPath(`${path.guide}-${width}.png`) });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}
