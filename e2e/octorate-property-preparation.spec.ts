import { expect, test } from './test';
import { mockOnboardingPlanScreen } from './helpers/onboarding-plan-screen';
import { demoUrl } from './helpers/demo-profile';
import { expectNothingSticksOut } from './helpers/ui-checks';

test('la preparazione distingue l’accesso negato e permette di aprire solo la struttura pronta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockOnboardingPlanScreen(page);
  const prepared = [
    { propertyId: '00000000-0000-4000-8000-000000000001', propertyName: 'Casa Uno', status: 'WaitingForLicense', reason: 'AccessRefused' },
    { propertyId: '00000000-0000-4000-8000-000000000002', propertyName: 'Casa Due', status: 'WaitingForLicense', reason: 'LicensePending' },
    { propertyId: '00000000-0000-4000-8000-000000000003', propertyName: 'Casa Tre', status: 'Ready' },
  ];
  await page.route('**/api/octorate/properties', route => route.fulfill({ json: [] }));
  await page.route('**/api/octorate/connection', route => route.fulfill({ json: {
    status: 'Connected', environment: 'Test', staffPreparation: prepared,
  } }));
  await page.goto(demoUrl('/app/short-rent/integrations/channel-manager', 'short-stay'), { waitUntil: 'domcontentloaded' });
  const refused = page.getByRole('listitem').filter({ hasText: 'Casa Uno' });
  await expect(refused).toContainText('Il tuo channel manager ha rifiutato', { timeout: 20_000 });
  await expect(refused.getByRole('link')).toHaveCount(0);
  const ready = page.getByRole('listitem').filter({ hasText: 'Casa Tre' });
  await expect(ready.getByRole('link')).toHaveAttribute('href', /activation\?propertyId=00000000-0000-4000-8000-000000000003/);
  await expectNothingSticksOut(page, 'Stato preparazione Octorate');
});
