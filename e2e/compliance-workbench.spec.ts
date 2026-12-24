import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { mockComplianceWorkbench, WORKBENCH_MONTH } from './helpers/compliance-workbench-mock';
import { demoUrl } from './helpers/demo-profile';

const fitsTheScreen = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]] as const) {
  test.describe(`Compliance workbench, ${name}`, () => {
    test.use({ viewport, locale: 'it-IT' });

    test('the overview tells each property apart and leads to the refused credentials', async ({ page }) => {
      await mockComplianceWorkbench(page);
      await page.goto(demoUrl('/app/short-rent/compliance', 'short-stay'));
      await expect(page.getByTestId('istat-credentials-refused')).toContainText('Villa Ulivo TEST', { timeout: 15_000 });
      await page.getByTestId('obligations-view-ticino').click();
      const rows = page.getByTestId(/^obligations-row-/).filter({ visible: true });
      await expect(rows).toHaveCount(1);
      await expect(rows).toContainText('Casa Lugano TEST');
      await fitsTheScreen(page);
    });

    test('the ready reports leave together, after the confirmation', async ({ page }) => {
      const server = await mockComplianceWorkbench(page);
      await page.goto(demoUrl('/app/short-rent/alloggiati', 'short-stay'));
      await page.getByRole('button', { name: 'Invia le schedine (2)' }).filter({ visible: true }).click({ timeout: 15_000 });
      expect(server.sentBookings).toHaveLength(0);
      await page.getByRole('dialog').getByRole('button', { name: 'Invia le schedine' }).click();
      await expect(page.getByText('2 prenotazioni inviate.')).toBeVisible();
      expect(server.sentBookings).toHaveLength(2);
      await page.getByTestId('one-by-one-dialog').getByRole('button', { name: 'Chiudi' }).first().click();
      await expect(page.getByRole('button', { name: /^Invia le schedine/ })).toHaveCount(0);
      await fitsTheScreen(page);
    });

    test('the ready days of ROSS1000 leave from the oldest', async ({ page }) => {
      const server = await mockComplianceWorkbench(page);
      await page.goto(demoUrl(`/app/short-rent/compliance/istat?period=${WORKBENCH_MONTH}`, 'short-stay'));
      await expect(page.getByTestId('ross1000-refused')).toBeVisible({ timeout: 15_000 });
      await fitsTheScreen(page);
      await page.getByTestId('ross1000-send-ready').click();
      await expect(page.getByRole('dialog')).toContainText('1 giorno ha camere e letti proposti');
      await page.getByRole('dialog').getByRole('button', { name: 'Invia i giorni' }).click();
      await expect(page.getByText('2 giorni inviati.')).toBeVisible();
      expect(server.sentDays).toEqual([`${WORKBENCH_MONTH}-07`, `${WORKBENCH_MONTH}-08`]);
    });
  });
}
