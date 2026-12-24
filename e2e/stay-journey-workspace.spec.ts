import { expect, test } from './test';
import { bookingId, guestName, mockArrivalJourney } from './helpers/arrival-journey';
import { demoUrl } from './helpers/demo-profile';
import { mockNewScreens, mockPlanner } from './helpers/stay-journey-mock';

const SHOTS = process.env.E2E_SHOT_DIR;

async function shot(page: import('@playwright/test').Page, name: string) {
  await page.screenshot({ path: SHOTS ? `${SHOTS}/${name}.png` : test.info().outputPath(`${name}.png`), fullPage: true });
}

async function noSideScroll(page: import('@playwright/test').Page, width: number) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
}

for (const width of [1440, 390]) {
  test(`booking workspace: two-row header and stay path at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockArrivalJourney(page);
    await mockNewScreens(page);
    await page.goto(demoUrl(`/app/short-rent/bookings/${bookingId}`, 'short-stay'));

    const header = page.getByTestId('booking-workspace-header');
    await expect(header.getByText(guestName, { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: guestName })).toHaveCount(1);
    await expect(page.getByTestId('booking-workspace-money')).toContainText('180');
    await expect(page.getByTestId('booking-workspace-sentence')).toContainText('Casa del porto');
    await expect(page.getByTestId('stay-step-checkin')).toHaveAttribute('aria-label', /Check-in online/);
    await expect(page.getByTestId('stay-path-pending')).toBeVisible();
    await noSideScroll(page, width);
    await shot(page, `booking-workspace-${width}`);

    await page.getByTestId('stay-step-checkin').click();
    await expect(page).toHaveURL(/step=checkin/);
    await expect(page.getByTestId('stay-task-panel')).toBeVisible();
  });

  test(`check-in queue at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockArrivalJourney(page);
    await mockNewScreens(page);
    await page.goto(demoUrl('/app/short-rent/check-ins', 'short-stay'));

    const card = page.getByTestId('checkin-queue-card');
    await expect(card).toContainText('Verifica dell\'identità');
    await expect(card).toContainText('Arrivo bloccato');
    await expect(card.getByTestId('checkin-queue-reason')).toContainText('DOCUMENTO DI TEST');
    await expect(page.getByTestId('checkin-queue-filter-toVerify')).toHaveAttribute('aria-pressed', 'true');
    await noSideScroll(page, width);
    await shot(page, `checkin-queue-${width}`);

    await card.getByTestId('checkin-queue-open').click();
    await expect(page).toHaveURL(/task=identity&booking=/);
    await expect(page.getByTestId('stay-task-panel')).toHaveAttribute('data-task', 'identity');
  });
}

test('Da fare opens the task panel, not the booking, and J and K move between tasks', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockArrivalJourney(page);
  await mockNewScreens(page);
  await page.goto(demoUrl('/app/short-rent/activities', 'short-stay'));

  const rows = page.getByTestId('stay-todo-row');
  await expect(rows).toHaveCount(2);
  await shot(page, 'todo-1440');
  await rows.first().getByTestId('stay-todo-action').click();
  await expect(page).toHaveURL(/task=payment&booking=/);
  const panel = page.getByTestId('stay-task-panel');
  await expect(panel.getByTestId('stay-task-position')).toHaveText(/1 di 2/);
  await expect.poll(async () => { const box = await panel.boundingBox(); return box ? Math.round(box.x + box.width) : 0; }).toBeLessThanOrEqual(1440);
  await expect(panel.getByTestId('stay-task-next')).toBeInViewport({ ratio: 1 });
  await shot(page, 'task-panel-1440');

  await page.keyboard.press('k');
  await expect(page).toHaveURL(/task=checkin&booking=/);
  await expect(panel.getByTestId('stay-task-position')).toHaveText(/2 di 2/);
  await page.keyboard.press('j');
  await expect(page).toHaveURL(/task=payment&booking=/);
  await expect(panel.getByTestId('stay-task-open-booking')).toHaveAttribute('href', new RegExp(`/bookings/${bookingId}\\?step=payment`));
});

test('Settings hub opens, stays out of the short-rent sidebar, and an old settings address lands on its new page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockArrivalJourney(page);
  await mockNewScreens(page);
  await page.goto(demoUrl('/app/settings', 'short-stay'));
  await expect(page.getByTestId('settings-hub')).toBeVisible();
  await shot(page, 'settings-hub-1440');

  await page.goto(demoUrl('/app/short-rent', 'short-stay'));
  await expect(page.getByRole('link', { name: 'Planner' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Impostazioni', exact: true })).toHaveCount(0);

  await page.goto(demoUrl('/app/short-rent/settings/payments', 'short-stay'));
  await expect(page).toHaveURL(/\/app\/settings\/payments\/online/);
});

test('Planner: groups, short codes, half-day bars and the quick filters', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockArrivalJourney(page);
  await mockNewScreens(page);
  await mockPlanner(page);
  await page.goto(demoUrl('/app/short-rent/bookings/calendar?view=timeline&zoom=14', 'short-stay'));

  await expect(page.getByRole('heading', { level: 1, name: 'Planner' })).toBeVisible();
  await expect(page.getByTestId('planner-group-TEST-G1')).toContainText('Mare');
  await expect(page.getByTestId('planner-bar-lock')).toBeVisible();
  await expect(page.getByTestId('planner-quick-arrivals')).toHaveAccessibleName(/^Arrivi oggi\b.*1/);
  await shot(page, 'planner-1440');

  await page.getByTestId('planner-quick-arrivals').click();
  await expect(page).toHaveURL(/quick=arrivals/);
  await page.getByTestId('planner-group-TEST-G2').click();
  await expect(page.getByTestId('planner-group-TEST-G2')).toHaveAttribute('aria-expanded', 'false');
});
