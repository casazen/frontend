import { expect, test } from './test';
import { bookingId, mockArrivalJourney, property } from './helpers/arrival-journey';
import { demoUrl } from './helpers/demo-profile';
import { mockFeatureFlags, mockNewScreens, mockPlanner, NEW_SCREENS } from './helpers/stay-journey-mock';
import { todayInRome } from '../src/lib/stay-dates';

const SHOTS = process.env.E2E_SHOT_DIR;
const off = { enabled: false, mode: 'Automatic', daysBefore: 3, condition: 'AllChecks', propertyIds: [], ownerIds: [], available: true };
const past = { propertyName: property.name, arrival: '2026-12-14', departure: '2026-12-16', amount: null, currency: null, rating: null };

for (const width of [1440, 390]) {
  test(`the balances are handed over from the list, tried on past stays and started, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const shot = async (name: string) => {
      await page.waitForTimeout(500);
      await page.screenshot({ path: SHOTS ? `${SHOTS}/${name}-${width}.png` : test.info().outputPath(`${name}-${width}.png`) });
    };
    const today = todayInRome();
    let saved = off;
    let order: string[] | null = null;
    await mockArrivalJourney(page);
    await mockNewScreens(page);
    await mockPlanner(page);
    await mockFeatureFlags(page, { ...NEW_SCREENS, dashboardQueues: true, dashboardPlanner: true, dashboardCleaningAssign: true, dashboardTodayCards: true, routines: true, messageAssistant: true, assistantAutoSend: true });
    await page.route(/\/api\/me\/activities(\?|$)/, (route) => route.fulfill({ json: [
      { id: 'TEST-H1', activityType: 'CheckInPending', action: 'OpenCheckIn', entityType: 'Booking', entityId: bookingId, propertyId: property.id, reason: null, createdAt: `${today}T06:00:00Z`, urgency: 'High', dueAt: `${today}T21:00:00Z` },
      { id: 'TEST-H2', activityType: 'IstatDeadline', action: 'UploadIstatProof', entityType: 'PropertyPeriod:2026-11', entityId: property.id, propertyId: property.id, reason: null, createdAt: `${today}T06:00:00Z`, urgency: 'High', dueAt: `${today}T21:00:00Z` },
    ] }));
    await page.route(/\/api\/routines(\/|\?|$)/, (route) => route.fulfill({ json: [] }));
    await page.route(/\/api\/dashboard\/work-log(\?|$)/, (route) => route.fulfill({ json: { today: { people: 3, casaZen: 2 }, lastMonth: [{ kind: 'Cleaning', count: 11 }, { kind: 'Balance', count: 9 }, { kind: 'Reply', count: 1 }] } }));
    await page.route(/\/api\/me\/today-order(\?|$)/, (route) => {
      if (route.request().method() === 'PUT') order = route.request().postDataJSON().order;
      return route.fulfill({ json: { order } });
    });
    await page.route(/\/api\/host-automations(\/|\?|$)/, (route) => {
      const url = route.request().url();
      if (url.endsWith('/proposals') || url.endsWith('/following') || url.endsWith('/history')) return route.fulfill({ json: [] });
      if (url.endsWith('/preview')) return route.fulfill({ json: [
        { ...past, subjectId: 'a', subject: 'Ospite Test Uno', would: true, code: 'would_send', on: '2026-12-11', amount: 240, currency: 'EUR' },
        { ...past, subjectId: 'b', subject: 'Ospite Test Due', would: false, code: 'already_paid', on: null },
        { ...past, subjectId: 'c', subject: 'Ospite Test Tre', would: false, code: 'no_email', on: null },
      ] });
      if (route.request().method() === 'PUT') {
        saved = { ...saved, ...route.request().postDataJSON() };
        return route.fulfill({ json: { kind: 'Balances', ...saved } });
      }
      return route.fulfill({ json: [{ kind: 'Balances', ...saved }, ...['GuestDocuments', 'OwnerDocuments', 'BookingRequests'].map((kind) => ({ kind, ...off }))] });
    });
    await page.goto(demoUrl('/app/short-rent', 'short-stay'));

    await expect(page.getByTestId('today-progress')).toContainText('fatte oggi');
    await shot('barra');

    await page.getByTestId('home-order').click();
    await page.getByRole('button', { name: 'Sposta su: Soldi' }).click();
    await expect.poll(() => order).toEqual(['answers', 'money', 'homes', 'rest']);
    await shot('ordine-utente');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Automatizza', exact: true }).first().click();
    await expect(page.getByText('11 volte nell’ultimo mese')).toBeVisible();
    await shot('elenco');
    await page.getByTestId('automation-pick-balances').click();
    await expect(page.getByTestId('automation-flow')).toBeVisible();
    await shot('saldi-1');
    await page.getByTestId('automation-next').click();
    await expect(page.getByText('Non avrebbe scritto: aveva già pagato')).toBeVisible();
    await shot('saldi-2');
    await page.getByTestId('automation-next').click();
    await shot('saldi-3');
    await page.getByTestId('automation-activate').click();
    await expect(page.getByText('Da ora ci pensa CasaZen')).toBeVisible();
    await shot('saldi-4');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    await page.goto(demoUrl('/app/short-rent/automations', 'short-stay'));
    await expect(page.getByTestId('host-automation-balances')).toContainText('Attiva');
    await shot('automazioni');
    await page.getByTestId('host-automation-balances').click();
    await expect(page.getByTestId('automation-off')).toBeVisible();
    await shot('spegni');
    await page.getByTestId('automation-off').click();
    await expect(page.getByText('Automazione spenta')).toBeVisible();

    await page.goto(demoUrl('/app/settings', 'short-stay'));
    await page.getByTestId('settings-work-order').click();
    await expect(page.getByTestId('work-order')).toBeVisible();
    await shot('preferenze');
  });
}
