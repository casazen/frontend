import { expect, test } from './test';
import { demoUrl } from './helpers/demo-profile';
import { GRETA_ID, TOM_ID, mockMockupPlanner } from './helpers/planner-mockup-mock';

const SHOTS = process.env.E2E_SHOT_DIR;
const PLANNER = '/app/short-rent/bookings/calendar';

const shot = (name: string) => (SHOTS ? `${SHOTS}/${name}.png` : test.info().outputPath(`${name}.png`));

for (const density of ['compact', 'comfortable'] as const) {
  test(`the planner on a computer, ${density}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1320 });
    await page.addInitScript((value) => localStorage.setItem('casazen.planner.density', value), density);
    await mockMockupPlanner(page);
    await page.goto(demoUrl(PLANNER, 'short-stay'));
    await expect(page.getByRole('button', { name: /Greta Lindqvist/ }).first()).toBeVisible();
    await page.waitForTimeout(700);
    await page.screenshot({ path: shot(`planner-${density}`), fullPage: true });
  });
}

for (const width of [1440, 390]) {
  test(`the booking in the panel over the planner at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await mockMockupPlanner(page);
    await page.goto(demoUrl(`${PLANNER}?detail=booking:${GRETA_ID}`, 'short-stay'));
    await expect(page.getByTestId('planner-booking-drawer')).toBeVisible();
    await page.waitForTimeout(700);
    await page.screenshot({ path: shot(`drawer-${width}`) });
  });
}

test('the planner on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 960 });
  await mockMockupPlanner(page);
  await page.goto(demoUrl(PLANNER, 'short-stay'));
  await expect(page.getByRole('button', { name: /Greta Lindqvist/ }).first()).toBeVisible();
  await page.waitForTimeout(700);
  await page.screenshot({ path: shot('planner-390') });
});

for (const view of ['month', 'week', 'day'] as const) {
  for (const width of [1440, 390]) {
    test(`the ${view} of every unit at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 960 });
      await mockMockupPlanner(page);
      await page.goto(demoUrl(`${PLANNER}?view=${view}&from=2026-12-18`, 'short-stay'));
      await expect(page.getByTestId(/^planner-(chip|agenda-row)$/).first()).toBeVisible();
      await page.waitForTimeout(700);
      await page.screenshot({ path: shot(`${view}-${width}`), fullPage: true });
    });
  }
}

for (const width of [1440, 390]) {
  test(`the panels of the days at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await mockMockupPlanner(page);
    await page.goto(demoUrl(PLANNER, 'short-stay'));
    await expect(page.getByRole('button', { name: /Greta Lindqvist/ }).first()).toBeVisible();
    await page.getByTestId('manual-block-open').click();
    await expect(page.getByTestId('manual-block-form')).toBeVisible();
    await page.waitForTimeout(500);
    await page.screenshot({ path: shot(`block-${width}`) });
    for (const action of ['price', 'restrictions']) {
      await page.getByTestId(`day-panel-${action}`).click();
      await page.waitForTimeout(150);
      await page.screenshot({ path: shot(`${action}-${width}`) });
    }
  });

  test(`the change of several days at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await mockMockupPlanner(page);
    await page.goto(demoUrl(`${PLANNER}?panel=bulk`, 'short-stay'));
    await page.getByTestId('bulk-property').first().check();
    await page.getByTestId('bulk-wizard-next').click();
    await expect(page.getByTestId('bulk-period-step')).toBeVisible();
    await page.getByTestId('bulk-wizard-next').click();
    await page.getByTestId('bulk-rule-price-Set').click();
    await page.waitForTimeout(500);
    await expect(page.getByTestId('bulk-rule-closedToSale')).toBeVisible();
    await page.screenshot({ path: shot(`bulk-${width}`) });
    await page.getByTestId('bulk-rule-closedToSale').scrollIntoViewIfNeeded();
    await page.screenshot({ path: shot(`bulk-sale-${width}`) });
  });

  test(`the alerts of the channel manager at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await mockMockupPlanner(page, { channelAlert: true });
    await page.goto(demoUrl(PLANNER, 'short-stay'));
    await page.getByTestId('planner-alerts').click();
    await expect(page.getByTestId('planner-channel-alert')).toContainText('Pontile 5');
    await page.waitForTimeout(500);
    await page.screenshot({ path: shot(`alerts-${width}`) });
    await page.getByTestId('planner-channel-alert').click();
    await expect(page.getByTestId('calendar-change-status-toggle')).toBeFocused();
  });
}

test('the move to another unit on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 960 });
  await mockMockupPlanner(page);
  await page.goto(demoUrl(`${PLANNER}?detail=booking:${TOM_ID}`, 'short-stay'));
  await page.getByTestId('planner-drawer-more').click();
  await page.getByTestId('planner-drawer-move').click();
  await page.getByTestId('move-unit-select').selectOption({ label: 'MSA Mansarda Sarpi · libera nelle stesse date' });
  await expect(page.getByTestId('move-unit-confirm')).toHaveText('Sposta in MSA');
  await page.waitForTimeout(500);
  await page.screenshot({ path: shot('move-390') });
});
