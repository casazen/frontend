import { test, expect } from './test';
import { demoUrl } from './helpers/demo-profile';
import { completeOnboardingConsents } from './helpers/onboarding';
const plans = ['Starter', 'Pro', 'Scale', 'Agency'].map(tier => ({ tier, displayName: tier, priceMonthly: tier === 'Agency' ? 11 : 20, agencyTariff: tier === 'Agency' ? { purchasable: true, minimum: 100, minimumUnits: 10, quoteFrom: 400, bands: [{ upTo: 49, unitPrice: 11 }, { upTo: 149, unitPrice: 9.9 }, { upTo: 399, unitPrice: 8.8 }] } : null, currency: 'EUR', unitAllowance: tier === 'Scale' || tier === 'Agency' ? -1 : 3, features: ['Archivio documenti'], purchasable: true }));
test.setTimeout(120_000);
test.beforeEach(async ({ page }) => {
  await page.route('**/api/billing/plans', route => route.fulfill({ json: plans }));
  await page.route('**/api/billing/commercial-catalog', route => route.fulfill({ json: [
    { code: 'channels', context: 'short-rent', priceMonthly: 3, currency: 'EUR', purchasable: true, agencyIncluded: true, agencyPurchasable: true },
    { code: 'ai-agents', context: 'short-rent', priceMonthly: 2, currency: 'EUR', purchasable: true, agencyPurchasable: true, agencyPriceMonthly: 2 },
  ] }));
});
test('three profiles, Starter lock and per-unit agency summary on desktop and mobile', async ({ page }) => {
  await page.goto(demoUrl('/onboarding', 'onboarding'));
  await expect(page.getByTestId('commercial-signup')).toBeVisible();
  await expect(page.getByTestId(/^signup-profile-/)).toHaveCount(3);
  await page.getByTestId('previous-offer').click();
  await page.getByTestId('signup-profile-owner').click();
  await expect(page.getByRole('radio')).toHaveCount(3);
  await expect(page.getByRole('checkbox').first()).toBeDisabled();
  await page.getByRole('button', { name: /Pro/ }).click();
  await expect(page.getByRole('checkbox').first()).toBeEnabled();
  await page.getByRole('button', { name: 'Indietro', exact: true }).click();
  await page.getByTestId('signup-profile-agency').click();
  await page.locator('#signup-agency-name').fill('Demo Agency');
  await page.getByRole('spinbutton').fill('3');
  await expect(page.getByText('Sincronizzazione automatica con i portali OTA', { exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Canali e distribuzione/ })).toHaveCount(0);
  await expect(page.getByText('3 unità previste')).toBeVisible();
  await expect(page.getByText(/110,00/, { exact: false }).last()).toBeVisible();
  await page.getByRole('button', { name: 'Vai al riepilogo' }).click();
  await expect(page.getByRole('heading', { name: 'La tua configurazione' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390);
});

test('checkout request carries the chosen modules independently of the room estimate; a success URL alone never grants access', async ({ page }) => {
  let currentProfile: Record<string, unknown> = { id: 'demo|onboarding', previousOfferEligible: true, email: 'demo@example.test', firstName: 'Demo', lastName: 'User', role: 'None', rentalType: null, isActive: true, orgId: null, org: null, onboardingCompletedAt: null };
  let selection: unknown;
  let checkoutRequests = 0;
  await page.route('**/api/users/me', route => route.fulfill({ json: currentProfile }));
  await page.route('**/api/users/onboarding', async route => {
    const body = route.request().postDataJSON(); selection = body.commercialSignup;
    expect(body.rentalType).toBe('Both');
    currentProfile = { ...currentProfile, role: 'PropertyOwner', rentalType: 'Both', orgId: 'org-test', org: { id: 'org-test', name: 'Demo', slug: 'demo', planTier: 'Starter' }, onboardingCompletedAt: '2026-11-16T22:00:00Z', consentsAccepted: true, commercialSetupRequired: true, commercialSignup: selection };
    await route.fulfill({ json: { orgId: 'org-test', orgProvisioned: true, rentalType: 'Both', rolesAssigned: ['PropertyOwner', 'LongTermLandlord'], rolesSynced: true } });
  });
  await page.route('**/api/billing/subscription', route => route.fulfill({ json: { status: 'none', planTier: 'Starter', billingCountry: null, vatId: null, currentPeriodEnd: null, seats: 1 } }));
  await page.route('**/api/billing/checkout-session', async route => {
    checkoutRequests += 1;
    expect(route.request().postDataJSON()).toMatchObject({ planTier: 'Agency', billingCountry: 'IT', returnPath: '/onboarding', commercialSignup: { profile: 'agency', rentalArea: 'Both', rooms: 1, addons: ['channels'] } });
    await route.fulfill({ json: { checkoutUrl: 'https://checkout.stripe.com/c/test-commercial' } });
  });
  await page.route('https://checkout.stripe.com/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Sandbox checkout placeholder</p>' }));
  await page.goto(demoUrl('/onboarding', 'onboarding'));
  await page.getByTestId('previous-offer').click();
  await page.getByTestId('signup-profile-agency').click();
  await page.getByRole('radio', { name: 'Affitti brevi e lunghi' }).check();
  await page.locator('#signup-agency-name').fill('Demo Agency');
  await page.getByRole('spinbutton').fill('3');
  await expect(page.getByText('Sincronizzazione automatica con i portali OTA', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Vai al riepilogo' }).click();
  await page.getByRole('button', { name: 'Rivedi i documenti', exact: true }).click();
  await completeOnboardingConsents(page);
  const country = page.locator('#signup-billing-country');
  await expect(country).toHaveAttribute('required', '');
  const document = await page.evaluateHandle(() => window.document);
  await country.selectOption('IT');
  await page.getByRole('button', { name: 'Indietro', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'La tua configurazione' })).toBeVisible();
  await expect(country).toBeHidden();
  await page.getByRole('button', { name: 'Torna alla fatturazione' }).click();
  await expect(country).toHaveValue('IT');
  expect(await page.evaluate(previous => previous === window.document, document)).toBe(true);
  expect(checkoutRequests).toBe(0);
  await page.getByRole('button', { name: 'Configura la fatturazione su Stripe' }).click();
  await expect(page).toHaveURL(/checkout.stripe.com/);
  await page.goto(demoUrl('/onboarding?checkout=success', 'onboarding'), { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Stiamo verificando l’attivazione.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entra e inizia la configurazione' })).toHaveCount(0);
});

test('pause and resume agency setup on a phone without accepting legal documents or starting checkout', async ({ page }) => {
  let writes = 0;
  await page.route('**/api/users/onboarding', route => { writes++; return route.abort(); });
  await page.route('**/api/billing/checkout-session', route => { writes++; return route.abort(); });
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(demoUrl('/onboarding', 'onboarding'));
  await page.getByTestId('previous-offer').click();
  await page.getByTestId('signup-profile-agency').click();
  await page.getByRole('button', { name: 'Vai al riepilogo' }).click();
  const name = page.getByLabel('Nome dell’agenzia');
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await name.fill('Agenzia Campione');
  await page.getByRole('radio', { name: 'Affitti brevi e lunghi' }).check();
  await expect(page.getByRole('checkbox', { name: /Canali e distribuzione/ })).toHaveCount(0);
  await page.getByRole('checkbox', { name: /AI Agents/ }).check();
  await page.getByRole('button', { name: 'Vai al riepilogo' }).click();
  await page.getByRole('button', { name: 'Metti in pausa' }).click();
  await expect(page.getByRole('heading', { name: 'Configurazione in pausa' })).toBeFocused();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'La tua configurazione' })).toBeVisible();
  await expect(page.getByText('Agenzia Campione', { exact: true })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /^AI Agents$/ })).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 320);
  await page.getByRole('button', { name: 'Rivedi i documenti', exact: true }).click();
  const consents = page.getByTestId('onboarding-consents-step');
  await consents.getByRole('checkbox').first().check();
  await expect(consents.getByRole('status')).toContainText('1 su 4');
  await page.reload();
  await page.getByRole('button', { name: 'Rivedi i documenti', exact: true }).click();
  await expect(consents.getByRole('checkbox').first()).not.toBeChecked();
  await expect(consents.getByRole('status')).toContainText('0 su 4');
  expect(writes).toBe(0);
});

test('new Agency and Host estimates stay separate from payment under earlier terms', async ({ page }) => {
  let writes = 0;
  await page.route('**/api/billing/checkout-session', route => { writes++; return route.abort(); });
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto(demoUrl('/onboarding', 'onboarding'));
  await page.getByTestId('signup-profile-agency').click();
  await page.getByRole('textbox').fill('Demo Agency');
  await page.getByRole('spinbutton').fill('25');
  await page.getByRole('checkbox', { name: /AI operativa/ }).check();
  await page.getByRole('checkbox', { name: /SDI/ }).check();
  await page.getByRole('spinbutton', { name: /Ricariche/ }).fill('2');
  await page.getByRole('spinbutton', { name: /Blocchi/ }).fill('1');
  await expect(page.getByText(/394,80/)).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 320);
  await page.getByRole('button', { name: 'Indietro' }).click();
  await page.getByTestId('signup-profile-owner').click();
  await page.getByRole('spinbutton').fill('10');
  await expect(page.getByTestId('base-offer').locator('dd').last()).toContainText('48');
  expect(writes).toEqual(0);
});

for (const profile of ['owner', 'agency'] as const) {
  test(`Base 3.3 ${profile} can review extras and change the quantity before paying`, async ({ page }) => {
    const agency = profile === 'agency';
    const planTier = agency ? 'Agency' : 'Starter';
    let selection: unknown;
    let checkouts = 0;
    await page.route('**/api/users/me', route => route.fulfill({ json: {
      id: 'demo|onboarding', email: 'demo@example.test', firstName: 'Demo', lastName: 'Host',
      role: selection ? 'PropertyOwner' : 'None', rentalType: selection ? 'ShortTerm' : null,
      isActive: true, orgId: selection ? 'base-org' : null, org: selection ? { id: 'base-org', planTier } : null,
      onboardingCompletedAt: selection ? '2026-12-01T10:00:00Z' : null, consentsAccepted: !!selection,
      previousOfferEligible: false, base31Purchasable: ['host', 'extra-home', 'agency', 'ai', 'sdi'],
      workspaceSubscriptionActive: false, commercialSetupRequired: !!selection, commercialSignup: selection,
    } }));
    await page.route('**/api/users/onboarding', route => {
      selection = route.request().postDataJSON().commercialSignup;
      expect(selection).toMatchObject({ catalog: 4, profile, planTier, rooms: 3, addons: ['ai'] });
      return route.fulfill({ json: { orgId: 'base-org', orgProvisioned: true, rentalType: 'ShortTerm', rolesAssigned: ['PropertyOwner'], rolesSynced: true } });
    });
    await page.route('**/api/billing/subscription', route => route.fulfill({ json: {
      status: 'none', planTier, commercialCatalog: 4, billablePropertyCount: 0, billingCountry: null, vatId: null,
    } }));
    await page.route('**/api/billing/checkout-session', route => {
      checkouts++;
      expect(route.request().postDataJSON()).toMatchObject({
        planTier, billingCountry: 'IT', commercialSignup: { catalog: 4, profile, rooms: 4, addons: [], vatCount: 0 },
      });
      return route.fulfill({ json: { checkoutUrl: 'https://checkout.stripe.com/c/test-base' } });
    });
    await page.route('https://checkout.stripe.com/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Checkout</p>' }));
    await page.goto(demoUrl('/onboarding', 'onboarding'));
    await expect(page.getByTestId('commercial-signup')).toBeVisible();
    await expect(page.getByTestId('previous-offer')).toHaveCount(0);
    await page.getByTestId(`signup-profile-${profile}`).click();
    if (agency) await page.getByRole('textbox').fill('Demo Agency');
    await page.getByRole('spinbutton').fill('3');
    await page.getByRole('checkbox', { name: /AI operativa/ }).check();
    await page.getByRole('button', { name: 'Continua al pagamento' }).click();
    await completeOnboardingConsents(page);
    const summary = page.getByTestId('base-checkout-summary');
    await expect(summary).toContainText(agency ? '51,00' : '29,00');
    await page.getByLabel('Immobili in abbonamento').fill('4');
    await page.getByRole('checkbox', { name: /AI operativa/ }).uncheck();
    await expect(summary).toContainText(agency ? '56,00' : '24,00');
    expect(checkouts).toBe(0);
    await page.locator('#signup-billing-country').selectOption('IT');
    await page.getByRole('button', { name: 'Vai al pagamento sicuro' }).click();
    await expect(page).toHaveURL(/checkout.stripe.com/);
    expect(checkouts).toBe(1);
  });
}
