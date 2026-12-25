import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { advance, HEALTH_DAY, mockAgentHealth } from './helpers/agent-health-mock';
import { demoUrl, setDemoProfile } from './helpers/demo-profile';
import { pinE2eLocale } from './helpers/locale';
import { mockFeatureFlags } from './helpers/stay-journey-mock';
import { expectNoAxeViolations, expectNothingSticksOut } from './helpers/ui-checks';

const SHOTS = process.env.E2E_SHOT_DIR;
const PAGE = '/app/admin/agents';

async function open(page: Page, width: number, path = PAGE) {
  await setDemoProfile(page, 'admin');
  await pinE2eLocale(page, 'it');
  await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
  await page.goto(demoUrl(path, 'admin'), { waitUntil: 'domcontentloaded' });
}

/** Under 44 px a finger misses it. */
async function expectFingerSized(page: Page) {
  const small = await page.getByRole('main').locator('button:visible, a:visible, select:visible').evaluateAll((controls) => controls
    .filter((control) => !control.closest('.sr-only') && control.getBoundingClientRect().height < 43.5).map((control) => control.outerHTML.slice(0, 160)));
  expect(small).toEqual([]);
}

async function check(page: Page, name: string, width: number) {
  await page.evaluate(() => document.fonts.ready);
  await expectNothingSticksOut(page, `${name} ${width}`, 'main');
  if (width === 390) await expectFingerSized(page);
  await expectNoAxeViolations(page, { include: 'main' });
  const file = `salute-${name}-${width}.png`;
  await page.screenshot({ path: SHOTS ? `${SHOTS}/${file}` : test.info().outputPath(file), fullPage: true, animations: 'disabled' });
}

for (const width of [1440, 390]) {
  test.describe(`${width}px`, () => {
    if (width === 390) test.use({ hasTouch: true, isMobile: true });

    test('the staff sees how the agents work and gets to the jobs to check', async ({ page }) => {
      test.setTimeout(90_000);
      await mockAgentHealth(page);
      await open(page, width);
      const alerts = page.getByTestId('agent-health-alerts');
      await expect(alerts).toContainText('Troppi incarichi falliti', { timeout: 30_000 });
      await expect(alerts).toContainText('14 casi · da oggi alle 07:40 · ultimo alle 09:30');
      await expect(page.getByTestId('agent-health-runs').getByText('Funzione non disponibile').filter({ visible: true }).first()).toBeVisible();
      await check(page, 'andamento', width);

      await alerts.getByRole('button', { name: 'Vedi i fermi' }).click();
      const runs = page.getByTestId('agent-health-runs');
      await expect(runs).toBeFocused();
      await expect(runs).toBeInViewport();
      await expect(page).toHaveURL(/runs=stuck/);
      await expect(runs.getByRole('button', { name: /Fermi/ })).toHaveAttribute('aria-pressed', 'true');

      await runs.getByRole('button', { name: 'Versione 3 · confronta' }).filter({ visible: true }).first().click();
      const panel = page.getByTestId('agent-health-versions');
      await expect(panel).toContainText('In uso');
      await expectNoAxeViolations(page, { include: '[role=dialog]' });
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/salute-versioni-${width}.png`, animations: 'disabled' });
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(runs.getByRole('button', { name: 'Versione 3 · confronta' }).filter({ visible: true }).first()).toBeFocused();
    });

    test('a round starts, goes ahead by itself and ends among the past ones', async ({ page }) => {
      test.setTimeout(90_000);
      const state = await mockAgentHealth(page);
      await open(page, width, `${PAGE}?tab=tests`);
      const start = page.getByRole('button', { name: 'Avvia il giro piccolo' });
      await expect(start).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId('agent-tests-rounds')).toContainText('Un dato inventato');
      await check(page, 'prove', width);

      await page.getByRole('radio', { name: /Giro completo/ }).check();
      await page.getByRole('button', { name: 'Avvia il giro completo' }).click();
      const round = page.getByTestId('agent-tests-open');
      await expect(round).toContainText('In attesa');
      advance(state, { status: 'running', startedAt: `${HEALTH_DAY}T08:42:00Z`, right: 26, wrong: 2, errors: 1, tokens: 138_400 });
      await page.clock.runFor(5_100);
      await expect(round).toContainText('29 casi su 60');
      await expect(round.getByRole('progressbar', { name: 'Token usati' })).toHaveAttribute('aria-valuetext', '138.400 token su 300.000');
      await check(page, 'giro-in-corso', width);

      await round.getByRole('button', { name: 'Ferma il giro' }).click();
      await expect(page.getByTestId('agent-tests-new')).toBeVisible();
      await expect(page.getByTestId('agent-tests-rounds')).toContainText('Fermato da una persona');
      expect(state.calls.filter((call) => call.startsWith('POST'))).toEqual(['POST evaluations', 'POST evaluations/TEST-ROUND-5/stop']);
      const reads = state.calls.length;
      await page.clock.runFor(60_000);
      expect(state.calls).toHaveLength(reads);
    });

    test('a round shows its goals and first the cases that went wrong', async ({ page }) => {
      test.setTimeout(90_000);
      await mockAgentHealth(page);
      await open(page, width, `${PAGE}?tab=tests&round=TEST-ROUND-2`);
      await expect(page.getByTestId('agent-round-goals')).toContainText('85%', { timeout: 30_000 });
      await page.getByRole('button', { name: /Senza risposta/ }).click();
      await expect(page.getByText('price-below-minimum').filter({ visible: true })).toBeVisible();
      await expect(page.getByText('guest-asks-discount', { exact: true }).filter({ visible: true })).toHaveCount(0);
      await page.getByRole('button', { name: /Tutti/ }).click();
      await check(page, 'giro', width);
    });

    test('a failure and a period without jobs say what happens', async ({ page }) => {
      test.setTimeout(90_000);
      const state = await mockAgentHealth(page, { failWith: 400 });
      await open(page, width);
      await expect(page.getByTestId('agent-health-error')).toContainText('Gli agenti continuano a lavorare.', { timeout: 30_000 });
      state.failWith = null;
      state.noRuns = true;
      state.health = { ...state.health, alerts: [], guardrails: { outOfLimits: 0, blocked: 0, invalidAnswers: 0, unknownTools: 0 }, totals: { runs: 0, alone: 0, withPerson: 0, failed: 0, stuck: 0, running: 0, tokens: 0, aiDecisions: 0, medianMinutes: null } };
      await page.getByRole('button', { name: 'Riprova' }).click();
      await expect(page.getByRole('heading', { name: 'Nessun incarico in questo periodo' })).toBeVisible();
      await expect(page.getByText('Nessun problema aperto.')).toBeVisible();
      await check(page, 'vuoto', width);
    });
  });
}

test('the keyboard is enough to change period, tab and round', async ({ page }) => {
  test.setTimeout(90_000);
  await mockAgentHealth(page);
  await open(page, 1440);
  await expect(page.getByTestId('agent-health-numbers')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: '30 giorni' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/period=month/);
  await page.getByRole('tab', { name: 'Andamento' }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/tab=tests/);
  await page.getByRole('radio', { name: /Giro piccolo/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: /Giro completo/ })).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Avvia il giro completo' })).toBeFocused();
});

test('the page is in the menu under «Processi» only with its flag', async ({ page }) => {
  test.setTimeout(90_000);
  await mockAgentHealth(page);
  await open(page, 1440, '/app/admin/help');
  const menu = page.getByRole('navigation').getByRole('link', { name: 'Salute degli agenti' });
  await expect(menu.first()).toBeVisible({ timeout: 30_000 });
  await mockFeatureFlags(page, { unifiedNavigation: true });
  await page.goto(demoUrl(PAGE, 'admin'), { waitUntil: 'domcontentloaded' });
  await expect(page).not.toHaveURL(new RegExp(PAGE), { timeout: 15_000 });
});
