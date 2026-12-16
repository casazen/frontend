import { test, expect } from './test';
import { mockAdminWorkspaces, workspace } from './helpers/admin-workspace-mock';
import { demoUrl } from './helpers/demo-profile';
import { completeOnboardingFromRentalChoice } from './helpers/onboarding';
import { mockPropertiesApi } from './helpers/properties-api-mock';
import {
  mockBillingPlans,
  mockBillingSubscription,
  mockCurrentUserWithOrg,
  mockEntitlement,
  mockPlansCatalog,
} from './helpers/org-api-mock';

const PLAN_SETTINGS_URL = '/app/short-rent/settings/plan';
const ONBOARDING_URL = '/onboarding';
const ADMIN_USERS_URL = '/app/admin/users';

const PLAN_TIERS = ['Starter', 'Pro', 'Scale'] as const;

test.describe('Plan management (#202 extension)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await mockPlansCatalog(page);
  });

  test('onboarding completes payment and opens the first property', async ({ page }) => {
    await page.goto(demoUrl(ONBOARDING_URL, 'onboarding'));

    await completeOnboardingFromRentalChoice(page, 0);
    await expect(page).toHaveURL(/\/app\/short-rent\/properties\/create\?first=1/);
  });

  test('a current Scale contract shows the 3.6 rates without legacy checkout', async ({ page }) => {
    await mockCurrentUserWithOrg(page, { planTier: 'Scale', previousOfferEligible: true });
    await mockEntitlement(page, { planTier: 'Scale', properties: 1 });
    await mockBillingPlans(page);
    await mockBillingSubscription(page, { planTier: 'Scale', status: 'active' });
    await page.goto(demoUrl(PLAN_SETTINGS_URL, 'short-stay'));
    const offer = page.locator('details').filter({ hasText: 'Piani e prezzi · 3.6' });
    await expect(offer).toBeVisible();
    await expect(offer).toContainText('€ 12 per il primo immobile, poi € 4');
    await expect(offer).toContainText('€ 14 al mese per appartamento attivo');
    await expect(page.getByTestId('account-billing-compare')).toHaveCount(0);
    await expect(page.getByTestId('plan-card-Scale')).toHaveCount(0);
  });

  // PL-12: a paid plan is bought through Stripe Checkout, never switched for free (FD-18).
  for (const tier of PLAN_TIERS) {
    test(`owner starts the Stripe checkout of ${tier} from the plan page`, async ({ page }) => {
      await mockCurrentUserWithOrg(page, { name: 'Acme Stays', planTier: 'Starter', previousOfferEligible: true });
      await mockEntitlement(page, { planTier: 'Starter', maxProperties: 3, properties: 1 });
      await mockBillingPlans(page);
      await mockBillingSubscription(page, { status: 'none' });

      let checkoutRequest: { planTier?: string; billingCountry?: string } | null = null;
      await page.route('**/api/billing/checkout-session', async (route) => {
        checkoutRequest = route.request().postDataJSON() as { planTier?: string; billingCountry?: string };
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_e2e' }),
        });
      });
      await page.route('https://checkout.stripe.com/**', (route) =>
        route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Stripe Checkout</p>' }),
      );

      await page.goto(demoUrl(PLAN_SETTINGS_URL, 'short-stay'));

      await expect(page.getByTestId('account-billing-properties')).toBeVisible();
      await page.getByTestId('account-billing-compare').locator(':scope > summary').click();
      const card = page.getByTestId(`plan-card-${tier}`);

      await card.getByRole('button', { name: 'Scegli piano' }).click();
      const dialog = page.getByTestId('checkout-dialog');
      await dialog.getByLabel('Paese').selectOption('IT');
      await dialog.getByRole('button', { name: 'Procedi al pagamento' }).click();

      await expect(page).toHaveURL(/checkout\.stripe\.com/);
      expect(checkoutRequest).toMatchObject({ planTier: tier, billingCountry: 'IT' });
    });
  }

  test('org badge links to plan settings page', async ({ page }) => {
    await mockCurrentUserWithOrg(page, { name: 'Acme Stays', planTier: 'Pro' });
    await mockPropertiesApi(page);

    await page.goto(demoUrl('/app/short-rent/properties', 'short-stay'));
    await page.getByTestId('org-badge').click();
    await expect(page).toHaveURL(/\/settings\/plan/);
  });

  test('staff opens the user’s primary workspace and confirms only an allowed plan change', async ({ page }) => {
    await mockAdminWorkspaces(page);
    const user = {
      id: 'auth0|target-user', firstName: 'Mario', lastName: 'Rossi', role: 'PropertyOwner',
      email: workspace.contactEmail, isActive: true, createdAt: workspace.createdAt,
      orgId: workspace.id, orgName: workspace.name, planTier: workspace.effectiveTier,
    };
    await page.route(/\/api\/users(\?.*)?$/, (route) =>
      route.fulfill({ json: { items: [user], totalCount: 1, page: 1, pageSize: 20 } }),
    );

    const changes: string[] = [];
    await page.route(`**/api/admin/orgs/${workspace.id}/plan`, async (route) => {
      expect(route.request().method()).toBe('PATCH');
      changes.push(route.request().postDataJSON().planTier);
      await route.fulfill({ json: { orgId: workspace.id, planTier: workspace.effectiveTier } });
    });

    await page.goto(demoUrl(ADMIN_USERS_URL, 'admin'));
    await page.getByRole('link', { name: workspace.name }).click();
    await expect(page.getByTestId('admin-workspaces').getByRole('searchbox')).toHaveValue(workspace.id);
    await page.getByRole('button', { name: 'Gestisci', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Pro', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Scale', { exact: true })).toBeVisible();
    const confirm = dialog.getByRole('button', { name: 'Conferma cambio piano' });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole('combobox').selectOption('Starter');
    expect(changes).toEqual([]);
    await confirm.click();
    await expect(dialog).toBeHidden();
    expect(changes).toEqual(['Starter']);
  });

  test('staff cannot change plans managed by Stripe', async ({ page }) => {
    await mockAdminWorkspaces(page, [{
      ...workspace, paidTier: 'Pro', managedByStripe: true, subscriptionStatus: 'Active', availablePlanTiers: [],
    }]);
    await page.goto(demoUrl('/app/admin/workspaces', 'admin'));
    await page.getByRole('button', { name: 'Gestisci', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(/Stripe gestisce/)).toBeVisible();
    await expect(dialog.getByRole('combobox')).toHaveCount(0);
    await expect(dialog.getByRole('link', { name: 'Vedi utenti' })).toHaveAttribute('href', `/app/admin/users?orgId=${workspace.id}`);
  });

  test('Starter plan limit blocks property create (regression AC12)', async ({ page }) => {
    await mockCurrentUserWithOrg(page, { name: 'Acme Stays', planTier: 'Starter' });
    await mockEntitlement(page, {
      planTier: 'Starter',
      maxProperties: 3,
      properties: 3,
      canAddProperty: false,
    });

    await page.goto(demoUrl('/app/short-rent/properties/create', 'short-stay'));

    await expect(page.getByTestId('plan-limit-alert')).toBeVisible();
    await expect(page.getByTestId('plan-limit-alert')).toContainText('Hai raggiunto il limite del tuo piano');
    await expect(page.getByRole('link', { name: 'Passa a un piano superiore' })).toHaveAttribute(
      'href',
      PLAN_SETTINGS_URL,
    );
  });
});
