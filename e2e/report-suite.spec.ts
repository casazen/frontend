import { expect, test } from './test';
import { mockArrivalJourney } from './helpers/arrival-journey';
import { demoUrl } from './helpers/demo-profile';
import { mockFeatureFlags, mockNewScreens, NEW_SCREENS } from './helpers/stay-journey-mock';
import { channelCostsAnswer, channelsAnswer, occupancyAnswer, overviewAnswer, revenueAnswer } from '../src/features/reports/suite/__tests__/report-suite-fixtures';

const SHOTS = process.env.E2E_SHOT_DIR;

const VIEWS = [
  { view: 'overview', path: '', tab: 'Panoramica', answer: overviewAnswer, shows: 'card-properties' },
  { view: 'revenue', path: '/revenue', tab: 'Ricavi e prezzi', answer: revenueAnswer, shows: 'card-pickup' },
  { view: 'occupancy', path: '/occupancy', tab: 'Occupazione', answer: occupancyAnswer, shows: 'card-nights' },
  { view: 'channels', path: '/channels', tab: 'Canali', answer: channelsAnswer, shows: 'card-channels' },
];

for (const width of [1440, 390]) {
  test(`Report goes through its first views and keeps the filters, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await mockArrivalJourney(page);
    await mockNewScreens(page);
    await mockFeatureFlags(page, { ...NEW_SCREENS, unifiedNavigation: true, reportsSuite: true });
    for (const { view, answer } of VIEWS) await page.route(new RegExp(`/api/reports/suite/${view}(\\?|$)`), (route) => route.fulfill({ json: answer }));
    await page.route(/\/api\/reports\/channel-costs(\?|$)/, (route) => route.fulfill({ json: channelCostsAnswer }));
    await page.goto(demoUrl('/app/short-rent/reports?compare=previous', 'short-stay'));

    for (const { view, path, tab, shows } of VIEWS) {
      const link = page.getByTestId('report-suite-views').getByRole('link', { name: tab, exact: true });
      await link.click();
      await expect(page).toHaveURL(new RegExp(`/app/short-rent/reports${path}\\?.*compare=previous`));
      await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(page.getByTestId(shows)).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ fullPage: true, path: SHOTS ? `${SHOTS}/report-${view}-${width}.png` : test.info().outputPath(`report-${view}-${width}.png`) });
    }

    await page.getByTestId('report-suite-filters-open').click();
    await expect(page.getByTestId('report-suite-filters-panel')).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: SHOTS ? `${SHOTS}/report-filters-${width}.png` : test.info().outputPath(`report-filters-${width}.png`) });
  });
}
