import { expect, test } from './test';
import { mockArrivalJourney, property } from './helpers/arrival-journey';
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
