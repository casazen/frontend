import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { expectNoAxeViolations, expectNothingSticksOut, untilStill } from './helpers/ui-checks';

const SHOTS = process.env.E2E_SHOT_DIR;
const AGENTS = '/app/short-rent/settings/agents';

/** The guided tour answers by itself, without a server: the same addresses a visitor opens from the public site. */
async function open(page: Page, width: number, path: string) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}demoProfile=short-stay&demoTour=1`);
}

async function shot(page: Page, name: string, width: number) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const file = `demo-${name}-${width}.png`;
  await page.screenshot({ path: SHOTS ? `${SHOTS}/${file}` : test.info().outputPath(file), fullPage: !(await page.getByRole('dialog').count()), animations: 'disabled' });
}

async function welcomeRead(page: Page) {
  const welcome = page.getByTestId('agent-welcome');
  await expect(page.getByTestId('agents-page')).toBeVisible();
  if (await welcome.isVisible()) await welcome.getByRole('button', { name: 'Ho capito' }).click();
}

for (const width of [1440, 390]) {
  test(`every screen of the agents has its examples, can be read and fits, at ${width}px`, async ({ page }) => {
    test.setTimeout(120_000);
    const screens = [
      ['flussi', '', 'agent-flows'], ['incarichi', '?tab=runs', 'agent-runs'], ['memoria', '?tab=memory', 'agent-memory'], ['suggerimenti', '?tab=suggestions', 'agent-suggestions'], ['regole', '?tab=rules', 'agent-rules'],
      ['flusso', '/flows/demo-flow-cleaning', 'agent-flow-page'], ['incarico', '/runs/demo-run-price', 'agent-run-page'], ['incarico-prezzi', '/runs/demo-run-prices', 'agent-price-proposal'], ['incarico-prenotazioni', '/runs/demo-run-done', 'agent-result-bookings'], ['incarico-spid', '/runs/demo-run-istat', 'agent-run-page'],
    ] as const;
    for (const [name, path, testId] of screens) {
      await open(page, width, `${AGENTS}${path}`);
      if (name === 'flussi') await welcomeRead(page);
      await expect(page.getByTestId(testId), name).toBeVisible();
      await expectNothingSticksOut(page, name);
      await expectNoAxeViolations(page, { include: 'main' });
      await shot(page, name, width);
    }
  });

  test(`an administrator allows an assistant and connects it one step at a time, at ${width}px`, async ({ page }) => {
    await open(page, width, '/app/short-rent/settings/connected-assistant');
    const checked = async (name: string) => {
      await page.mouse.move(0, 0);
      await untilStill(page);
      await expectNothingSticksOut(page, name);
      await expectNoAxeViolations(page, { include: await page.getByRole('dialog').count() ? '[role=dialog]' : 'main' });
      await shot(page, `assistente-${name}`, width);
    };
    const allow = page.getByRole('switch', { name: 'Permetti di collegare Claude o ChatGPT' });
    await expect(allow).not.toBeChecked();
    await expect(page.getByTestId('assistant-steps')).toHaveCount(0);
    await expect(page.getByText('qui non si salva niente')).toBeVisible();
    await expect(page.locator('main').getByText('senza aprire CasaZen')).toBeVisible();
    await checked('spento');
    await allow.click();
    await expect(page.getByRole('dialog')).toContainText('nomi degli ospiti');
    await checked('conferma');
    await page.getByRole('button', { name: 'Permetti', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(allow).toBeChecked();
    await checked('scegli');

    const next = page.getByTestId('assistant-next');
    for (const assistant of ['ChatGPT', 'Claude']) {
      await page.getByRole('radio', { name: assistant }).check();
      await next.click();
      await expect(page.getByTestId('assistant-address')).toHaveValue('https://api.example.com/mcp');
      await checked(`copia-${assistant.toLowerCase()}`);
      await next.click();
      await checked(`accedi-${assistant.toLowerCase()}`);
      await next.click();
      await expect(page.getByTestId('assistant-finished')).toContainText('Chi arriva domani?');
      if (assistant === 'ChatGPT') await page.getByRole('button', { name: 'Rivedi i passi' }).click();
    }
    await checked('finito');
    await allow.click();
    await expect(allow).not.toBeChecked();
    await expect(page.getByTestId('assistant-finished')).toHaveCount(0);
  });

  test(`the tour takes a job from the words to the flow at work, at ${width}px`, async ({ page }) => {
    await open(page, width, AGENTS);
    await welcomeRead(page);
    await page.locator('[data-testid=agent-new]:visible').first().click();
    await page.getByTestId('agent-builder-write').click();
    await page.getByLabel('Che lavoro vuoi affidare?').fill('Fai trovare sempre pronta la casa');
    const next = page.getByTestId('agent-builder-continue');
    await next.click();
    const panel = page.getByTestId('agent-builder');
    await panel.getByText('Anna (TEST), poi Marco (TEST)', { exact: true }).click();
    await next.click();
    await expect(panel).toContainText('Controlla le foto');
    // «Prova» comes up where «Continua» was just pressed: the colours are read at rest, not under the pointer.
    await page.mouse.move(0, 0);
    await untilStill(page);
    await expectNoAxeViolations(page, { include: '[role=dialog]' });
    await shot(page, 'passi', width);

    await page.getByTestId('agent-builder-try').click();
    await expect(panel).toContainText('Che cosa avrebbe fatto');
    await next.click();
    await expect(panel.getByRole('radio')).toHaveCount(3);
    await page.getByTestId('agent-builder-activate').click();
    await expect(panel).toContainText('è attivo');
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(page.getByTestId('agent-flows')).toContainText('Casa pronta per gli ospiti');
  });

  test(`the notice in the corner leaves room to the rest of the tour, at ${width}px`, async ({ page }) => {
    await open(page, width, '/app/short-rent?today=arrivals');
    const nudge = page.locator('[data-testid^=agent-nudge]');
    await expect(nudge).toBeVisible();
    await shot(page, 'cruscotto', width);
    await nudge.getByRole('button').last().click();
    await expectNothingSticksOut(page, 'cruscotto');
  });
}

test('the panels work with the keyboard alone, and the focus goes back where it was', async ({ page }) => {
  await open(page, 1440, `${AGENTS}/flows/demo-flow-cleaning`);
  const see = page.getByTestId('agent-flow-improvement').getByRole('button', { name: 'Vedi' });
  await see.focus();
  await page.keyboard.press('Enter');
  const panel = page.getByRole('dialog');
  await expect(panel).toBeVisible();
  for (let step = 0; step < 8; step += 1) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role=dialog]')))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(see).toBeFocused();

  await open(page, 1440, AGENTS);
  await welcomeRead(page);
  const tabs = page.getByTestId('agent-tabs').getByRole('link');
  await tabs.first().focus();
  await page.keyboard.press('Tab');
  await expect(tabs.nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('agent-runs')).toBeVisible();
});
