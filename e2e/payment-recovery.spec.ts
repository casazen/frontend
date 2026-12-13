import { test, expect } from './test';
import { demoUrl } from './helpers/demo-profile';

const id = '00000000-0000-4000-8000-000000000101';
const bookingId = '00000000-0000-4000-8000-000000000102';
const createdAt = '2026-12-09T10:17:00Z';

for (const width of [1440, 375]) {
  test(`recovery actions confirm the amount, recipient and saved card at ${width}px`, async ({ page }) => {
    await page.route('**/api/public/features', route => route.fulfill({ json: { paymentRecovery: true } }));
    await page.setViewportSize({ width, height: 900 });
    let reminderCount = 0;
    let chargeCount = 0;
    let status = 'Pending';
    let lastReminderQueuedAt: string | null = null;
    const url = `**/api/payments/${id}`;
    await page.route(url, route => route.fulfill({ json: {
      id, bookingId, createdAt, updatedAt: lastReminderQueuedAt ?? createdAt, lastReminderQueuedAt,
      status, method: width === 375 ? 'CashOnArrival' : 'CreditCard', amount: 202, currency: 'EUR', stripePaymentIntentId: width === 375 ? null : 'pi_test',
      description: width === 375 ? 'Direct checkout - payment on site' : 'Payment link of a host booking', refundedAmount: 0,
    } }));
    await page.route(url + '/recovery', route => route.fulfill({ json: {
      currency: 'EUR', reminder: width === 375 ? 'offline' : 'link', recipient: 'ospite@example.test', card: { brand: 'visa', last4: '4242', reference: 'test-card' },
      cardCheckFailed: false, lastReminderQueuedAt,
    } }));
    await page.route(url + '/recovery/reminder', route => {
      expect(route.request().postDataJSON()).toMatchObject({ amount: 202, currency: 'EUR', lastReminderQueuedAt: null, recipient: 'ospite@example.test' });
      reminderCount++;
      lastReminderQueuedAt = '2026-12-11T11:00:00Z';
      return route.fulfill({ json: { outcome: 'queued' } });
    });
    await page.route(url + '/recovery/charge', route => {
      expect(route.request().postDataJSON()).toMatchObject({ amount: 202, currency: 'EUR', cardReference: 'test-card' });
      chargeCount++;
      status = 'Processing';
      return route.fulfill({ json: { outcome: 'processing' } });
    });

    await page.goto(demoUrl(`/app/short-rent/payments/${id}`, 'short-stay'));
    const charge = page.getByRole('button', { name: 'Incassa da carta' });
    await expect(charge).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await charge.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('4242');
    await expect(dialog).toContainText(/202,00\s*€/);
    await dialog.getByRole('button', { name: 'Annulla' }).click();
    expect(chargeCount).toBe(0);
    await page.getByRole('button', { name: 'Invia sollecito' }).click();
    await expect(dialog).toContainText('ospite@example.test');
    expect(reminderCount).toBe(0);
    await dialog.getByRole('button', { name: 'Invia sollecito' }).click();
    await expect(page.getByText('Ultimo sollecito messo in coda')).toBeVisible();
    expect(reminderCount).toBe(1);
    await charge.click();
    await dialog.getByRole('button', { name: /Addebita 202,00/ }).click();
    await expect(charge).toHaveCount(0);
    expect(chargeCount).toBe(1);
  });
}
