import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { demoUrl, type DemoProfile } from './helpers/demo-profile';
import { pinE2eLocale } from './helpers/locale';

/**
 * Width of the pages on a wide screen. The content of the shell is a flex column, and in a flex column a block with `mx-auto` and
 * a `max-w-*` but no `w-full` takes the width of its content: the profile was 390 px wide on a 1600 px screen. So the check is on
 * the width a page really has, not on the classes it carries. Every page uses the whole width of the shell, a guided flow and a
 * short form too (`FOCUS_COLUMN`), and spends it on columns: the sections side by side (`PAGE_COLUMNS`), the fields of a form two to
 * a row (`FIELD_COLUMNS`), the steps of a wizard in a column of their own beside the step (`WizardShell`, from `2xl`).
 * Demo mode (L2): the API is mocked, no stack.
 */
const VIEWPORT = { width: 1600, height: 900 };

async function widths(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const main = document.getElementById('main-content') as HTMLElement;
    const style = getComputedStyle(main);
    const room = main.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const root = (sel ? main.querySelector(sel) : main.firstElementChild) as HTMLElement;
    const box = root.getBoundingClientRect();
    return { room: Math.round(room), width: Math.round(box.width), left: Math.round(box.left - main.getBoundingClientRect().left - parseFloat(style.paddingLeft)) };
  }, selector);
}

async function expectStepsBesideTheStep(page: Page, pageSelector: string) {
  const steps = page.getByRole('list', { name: 'Passaggi' });
  await expect(steps).toBeVisible();
  const list = (await steps.boundingBox())!;
  const step = (await page.locator(`${pageSelector} form`).first().boundingBox())!;
  expect(list.x, 'the steps are a column on the right of the step').toBeGreaterThanOrEqual(step.x + step.width);
  expect(list.y, 'beside the step, not under it').toBeLessThan(step.y + step.height);
  expect(step.width, 'the step keeps a comfortable width').toBeGreaterThan(700);
}

async function expectStepsAboveTheStep(page: Page, pageSelector: string) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await expect
    .poll(async () => {
      const list = await page.getByRole('list', { name: 'Passaggi' }).boundingBox();
      const step = await page.locator(`${pageSelector} form`).first().boundingBox();
      return list !== null && step !== null && list.y + list.height <= step.y && list.width > step.width - 2;
    })
    .toBe(true);
}

test.describe('Page width', () => {
  test.use({ viewport: VIEWPORT });

  test.beforeEach(async ({ page }) => {
    await pinE2eLocale(page, 'it');
  });

  const fullWidthPages: { name: string; path: string; profile: DemoProfile; heading: RegExp }[] = [
    { name: 'the profile of Affitti brevi', path: '/app/short-rent/profile', profile: 'short-stay', heading: /Il mio profilo/ },
    { name: 'the profile of Affitti lunghi', path: '/app/long-rent/profile', profile: 'long-term', heading: /Il mio profilo/ },
    { name: 'the profile of the staff console', path: '/app/admin/profile', profile: 'admin', heading: /Profilo/ },
    { name: 'the form of a new lease', path: '/app/long-rent/leases/new?tipo=libero&come=casazen', profile: 'long-term', heading: /Nuovo contratto/ },
  ];

  for (const { name, path, profile, heading } of fullWidthPages) {
    test(`${name} uses the whole width of the shell`, async ({ page }) => {
      await page.goto(demoUrl(path, profile), { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();

      const { room, width, left } = await widths(page, '');
      expect(room).toBeGreaterThan(1200);
      expect(left).toBe(0);
      expect(width).toBe(room);
    });
  }

  test('the sections of the profile are side by side on a wide screen and under each other on a narrow one', async ({ page }) => {
    await page.goto(demoUrl('/app/short-rent/profile', 'short-stay'), { waitUntil: 'domcontentloaded' });
    const info = page.getByText('Informazioni profilo');
    const type = page.getByText('Tipo di operatore');
    await expect(type).toBeVisible();
    const wide = { info: (await info.boundingBox())!, type: (await type.boundingBox())! };
    expect(wide.type.x).toBeGreaterThan(wide.info.x + 400);
    expect(Math.abs(wide.type.y - wide.info.y)).toBeLessThan(40);

    await page.setViewportSize({ width: 1100, height: 900 });
    await expect.poll(async () => (await type.boundingBox())!.y).toBeGreaterThan((await info.boundingBox())!.y + 100);
  });

  test('a short form uses the whole width and starts at the left edge of its title', async ({ page }) => {
    await page.goto(demoUrl('/app/short-rent/fiscal/wizard', 'short-stay'), { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Profilo fiscale' })).toBeVisible();

    const column = await widths(page, '[data-testid="fiscal-wizard-page"]');
    expect(column.left).toBe(0);
    expect(column.width).toBe(column.room);
    const title = (await page.getByRole('heading', { level: 1, name: 'Profilo fiscale' }).boundingBox())!;
    const form = (await page.getByTestId('fiscal-wizard-form').boundingBox())!;
    expect(Math.abs(form.x - title.x)).toBeLessThan(2);
  });

  test('the wizard of a new property uses the whole width, with its steps in a column beside the step', async ({ page }) => {
    await page.goto(demoUrl('/app/short-rent/properties/create', 'short-stay'), { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Aggiungi immobile' })).toBeVisible();

    const column = await widths(page, '[data-testid="property-wizard-page"]');
    expect(column.left).toBe(0);
    expect(column.width).toBe(column.room);
    await expectStepsBesideTheStep(page, '[data-testid="property-wizard-page"]');
    await expectStepsAboveTheStep(page, '[data-testid="property-wizard-page"]');
  });

  test('the wizard of a new booking uses the whole width, with its steps above and the summary beside the step', async ({ page }) => {
    await page.goto(demoUrl('/app/short-rent/bookings/create', 'short-stay'), { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Nuova prenotazione' })).toBeVisible();

    const column = await widths(page, '[data-testid="booking-create-page"] > div:last-child');
    expect(column.left).toBe(0);
    expect(column.width).toBe(column.room);
    const steps = (await page.getByRole('list', { name: 'Passaggi' }).boundingBox())!;
    const step = (await page.locator('[data-testid="booking-create-page"] form').first().boundingBox())!;
    const summary = (await page.getByRole('heading', { name: 'Riepilogo' }).boundingBox())!;
    expect(steps.y + steps.height, 'the steps are above the step').toBeLessThanOrEqual(step.y);
    expect(summary.x, 'the summary is a column on the right of the step').toBeGreaterThanOrEqual(step.x + step.width);
    expect(step.width, 'the step keeps a comfortable width').toBeGreaterThan(700);
  });
});
