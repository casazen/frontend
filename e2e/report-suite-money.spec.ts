import { expect, test } from './test';
import { mockArrivalJourney } from './helpers/arrival-journey';
import { demoUrl } from './helpers/demo-profile';
import { mockFeatureFlags, mockNewScreens, NEW_SCREENS } from './helpers/stay-journey-mock';
import {
  collectionsAnswer, emailSettings, filesAnswer, guestsAnswer, marginsAnswer, operationsAnswer, ownersAnswer,
} from '../src/features/reports/suite/__tests__/report-suite-money-fixtures';

const SHOTS = process.env.E2E_SHOT_DIR;

const VIEWS = [
  { view: 'margins', tab: 'Costi e margini', answer: marginsAnswer, shows: 'margins-by-property' },
  { view: 'collections', tab: 'Incassi', answer: collectionsAnswer, shows: 'collections-balances' },
  { view: 'guests', tab: 'Ospiti', answer: guestsAnswer, shows: 'guests-categories' },
  { view: 'operations', tab: 'Operatività', answer: operationsAnswer, shows: 'operations-filings' },
  { view: 'owners', tab: 'Proprietari', answer: ownersAnswer, shows: 'owners-table' },
  { view: 'files', tab: 'Fisco e file', answer: filesAnswer, shows: 'files-list' },
];

for (const width of [1440, 390]) {
  test(`Report shows margins, collections, guests, work, owners and files, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await mockArrivalJourney(page);
    await mockNewScreens(page);
    await mockFeatureFlags(page, { ...NEW_SCREENS, unifiedNavigation: true, reportsSuite: true, taxReportingExports: true });
    for (const { view, answer } of VIEWS) await page.route(new RegExp(`/api/reports/suite/${view}(\\?|$)`), (route) => route.fulfill({ json: answer }));
    let settings = emailSettings;
    await page.route(/\/api\/reports\/suite\/email$/, (route) => {
      if (route.request().method() === 'PUT') settings = { ...settings, ...route.request().postDataJSON(), enabled: true, nextSendOn: '2027-01-01' };
      return route.fulfill({ json: settings });
    });
    await page.goto(demoUrl('/app/short-rent/reports/margins', 'short-stay'));

    for (const { view, tab, shows } of VIEWS) {
      const link = page.getByTestId('report-suite-views').getByRole('link', { name: tab, exact: true });
      await link.click();
      await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(page.getByTestId(shows)).toBeVisible();
      if (view === 'files') await expect(page.getByTestId('report-email-enable')).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ fullPage: true, path: SHOTS ? `${SHOTS}/report-${view}-${width}.png` : test.info().outputPath(`report-${view}-${width}.png`) });
    }

    await page.getByTestId('report-email-enable').click();
    await expect(page.getByTestId('report-email-next')).toHaveText('Prossimo invio: 1 gennaio 2027');
  });
}
