import { createHash, createHmac, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { accessToken, loadStack } from './stack';

async function acceptConsents(page: Page): Promise<void> {
  const consents = page.getByTestId('onboarding-consents-step');
  await expect(consents).toBeVisible({ timeout: 30_000 });
  const checks = consents.getByRole('checkbox');
  await expect(checks.first()).toBeVisible({ timeout: 30_000 });
  for (const checkbox of await checks.all()) await checkbox.check();
  await expect(page.getByTestId('onboarding-consents-continue')).toBeEnabled({ timeout: 10_000 });
}

/**
 * The saved profile can trigger an application redirect before payment is shown. A successful POST is not a
 * navigation barrier: wait for the billing UI instead of competing with the app using page.goto('/onboarding').
 */
export async function provisionLegacyCommercialSignup(page: Page, profile: 'owner' | 'long-rent'): Promise<void> {
  await page.getByRole('button', { name: 'Scegli' }).nth(profile === 'long-rent' ? 1 : 0).click();
  await acceptConsents(page);
  const provisioned = page.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/api/users/onboarding'));
  await page.getByTestId('onboarding-consents-continue').click();
  expect((await provisioned).ok()).toBeTruthy();
  await expect(page.locator('#signup-billing-country')).toBeVisible({ timeout: 30_000 });
}

export async function completeCommercialSignup(
  page: Page, profile: 'owner' | 'long-rent', { guestIdentification = false } = {},
): Promise<void> {
  const legacyHeading = page.getByRole('heading', { name: /Da dove vuoi iniziare/i });
  const profileCard = page.getByTestId('signup-profile-owner');
  await expect(legacyHeading.or(profileCard)).toBeVisible({ timeout: 30_000 });
  const legacy = await legacyHeading.isVisible();
  let includedIdentification = false;
  if (legacy) {
    await provisionLegacyCommercialSignup(page, profile);
  } else {
    await page.getByTestId('previous-offer').click();
    await profileCard.click();
    if (profile === 'long-rent') await page.locator('input[name="rental-area"][value="LongTerm"]').check();
    await page.getByRole('button', { name: /^Pro\b/ }).click();
    if (profile === 'owner') {
      for (const name of ['Prenotazioni dirette', 'Adempimenti automatici', 'Interventi e fornitori']) {
        await expect(page.getByText(name, { exact: true })).toBeVisible();
      }
    }
    if (guestIdentification) {
      const extra = page.getByRole('checkbox', { name: /Identificazione ospiti/i });
      const native = page.getByRole('listitem').filter({ hasText: /^Check-in e identificazione ospiti, anche NFC, senza costi per verifica$/i });
      await expect(native.or(extra)).toBeVisible();
      includedIdentification = await native.isVisible();
      if (includedIdentification) await expect(extra).toHaveCount(0);
      else await extra.check();
    }
    await page.getByRole('button', { name: 'Vai al riepilogo' }).click();
    await page.getByRole('button', { name: 'Rivedi i documenti', exact: true }).click();
    await acceptConsents(page);
    await page.getByTestId('onboarding-consents-continue').click();
  }
  await expect(page.locator('#signup-billing-country')).toBeVisible({ timeout: 30_000 });
  const stack = loadStack();
  const token = await accessToken(page);
  const headers = { Authorization: `Bearer ${token}` };
  const response = await page.request.get(`${stack.apiUrl}/users/me`, { headers });
  expect(response.ok()).toBeTruthy();
  const me = await response.json() as { orgId: string; commercialSignup: { profile: string; planTier: string; rooms: number; agencyName: string | null; addons: string[]; rentalArea?: string } };
  const s = me.commercialSignup;
  const fingerprint = createHash('sha256').update(JSON.stringify({ Profile: s.profile, PlanTier: s.planTier, Rooms: s.rooms, AgencyName: s.agencyName ?? null, Addons: s.addons, RentalArea: s.rentalArea })).digest('hex').toUpperCase();
  const item = (price: string) => ({ id: `si_${randomUUID()}`, object: 'subscription_item', quantity: 1, price: { id: price, object: 'price' } });
  const prices = [s.planTier === 'Starter' ? 'price_e2e_starter' : 'price_e2e_pro'];
  if (guestIdentification) {
    expect(s.addons).toContain('identification');
    const billing = await page.request.get(`${stack.apiUrl}/billing/subscription`, { headers });
    expect(billing.ok()).toBeTruthy();
    const { commercialCatalog } = await billing.json() as { commercialCatalog: number };
    expect(includedIdentification).toBe(commercialCatalog >= 3);
    if (!includedIdentification) prices.push('price_e2e_identification');
  }
  const subscription = {
    id: `sub_gj_${randomUUID()}`, object: 'subscription', status: 'active', customer: `cus_${randomUUID()}`,
    metadata: { orgId: me.orgId, commercialConfiguration: fingerprint },
    items: { object: 'list', data: prices.map(item), has_more: false },
  };
  const snapshots = resolve(process.cwd(), 'e2e/.stack/subscriptions');
  await mkdir(snapshots, { recursive: true });
  await writeFile(resolve(snapshots, subscription.id + '.json'), JSON.stringify(subscription), { flag: 'wx' });
  const body = JSON.stringify({
    id: `evt_${randomUUID()}`, object: 'event', api_version: '2025-12-15.clover', request: null,
    created: Math.floor(Date.now() / 1000), livemode: false, pending_webhooks: 1,
    type: 'customer.subscription.created', data: { object: subscription },
  });
  const timestamp = Math.floor(Date.now() / 1000);
  const secret = process.env.STRIPE_TEST_WEBHOOK_SECRET || 'whsec_e2e_commercial_signup_secret';
  const signature = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  const webhook = await page.request.post(`${new URL(stack.apiUrl).origin}/webhooks/stripe`, { data: body, headers: { 'content-type': 'application/json', 'stripe-signature': `t=${timestamp},v1=${signature}` } });
  expect(webhook.status()).toBe(200);
  await expect.poll(async () => {
    const result = await page.request.get(`${stack.apiUrl}/users/me`, { headers });
    if (!result.ok()) return false;
    const profile = await result.json() as { commercialSetupRequired: boolean; workspaceSubscriptionActive: boolean; commercialEnabledAddons: string[] };
    return profile.workspaceSubscriptionActive && !profile.commercialSetupRequired
      && (!guestIdentification || profile.commercialEnabledAddons.includes('identification'));
  }, { timeout: 60_000 }).toBe(true);
  if (legacy) {
    await page.goto(profile === 'long-rent' ? '/app/long-rent/properties/new?first=1' : '/app/short-rent/properties/create?first=1');
    return;
  }
  await page.goto('/onboarding?checkout=success');
  const enter = page.getByRole('button', { name: 'Entra e inizia la configurazione' });
  await expect(enter).toBeVisible({ timeout: 30_000 });
  await enter.click();
}
