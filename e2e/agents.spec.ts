import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { mockAgents } from './helpers/agents-mock';
import { demoUrl } from './helpers/demo-profile';
import { DEMO_ORG } from './helpers/org-api-mock';
import { ARRIVAL_FLOW, CLEANING_FLOW, FLOWS, LINEN_FLOW, NO_CREDIT, ME, NOBODY_RUN, PRICE_RUN, RECEIPTS_FLOW, RUNS, SETTINGS } from '../src/test/agents-fixtures';

const SHOTS = process.env.E2E_SHOT_DIR;
const AGENTS = '/app/settings/operations/agents';
const WIDTHS = [1440, 390];
const TAKEN = RUNS.find(({ status }) => status === 'handedOver')!;

async function open(page: Page, width: number, path = '') {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
  // The first visit is told apart, in its own test: elsewhere the notice was already read.
  await page.addInitScript((key) => localStorage.setItem(key, '1'), `casazen:agents:welcome:${DEMO_ORG.id}:${ME.id}`);
  await page.goto(demoUrl(`${AGENTS}${path}`, 'short-stay'));
}

async function shot(page: Page, name: string, width: number) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const file = `${name}-${width}.png`;
  await page.screenshot({ path: SHOTS ? `${SHOTS}/${file}` : test.info().outputPath(file), fullPage: !(await page.getByRole('dialog').count()), animations: 'disabled' });
}

for (const width of WIDTHS) {
  test(`the list asks first what needs an answer, then shows the flows, at ${width}px`, async ({ page }) => {
    const state = await mockAgents(page);
    await open(page, width);
    await expect(page.getByTestId('agent-flows')).toBeVisible();
    await expect(page.getByTestId(`agent-question-${PRICE_RUN.id}`)).toContainText('Marco chiede 70 €');
    await shot(page, 'elenco', width);

    await page.getByTestId(`agent-question-open-${NOBODY_RUN.id}`).click();
    await expect(page.getByTestId('agent-person-panel')).toContainText('Non ha risposto');
    await shot(page, 'pannello-10-persona', width);
    await page.keyboard.press('Escape');

    await page.getByTestId(`agent-question-${PRICE_RUN.id}`).getByTestId('agent-answer-approve').click();
    await expect(page.getByTestId(`agent-question-${PRICE_RUN.id}`)).toHaveCount(0);
    expect(state.calls).toEqual([{ method: 'POST', path: `runs/${PRICE_RUN.id}/answer`, body: { waitId: 'wait-price', option: 'approve', value: 70 } }]);

    await page.getByTestId(`agent-flow-${RECEIPTS_FLOW.id}`).click();
    await expect(page.getByTestId('agent-builtin-panel')).toContainText('Senza AI');
    await shot(page, 'pannello-20-senza-ai', width);
  });

  test(`jobs and rules, at ${width}px`, async ({ page }) => {
    const state = await mockAgents(page);
    await open(page, width, '?tab=runs');
    await expect(page.getByTestId('agent-runs')).toBeVisible();
    await shot(page, 'incarichi', width);

    await page.getByTestId('agent-tabs').getByRole('link', { name: 'Regole' }).click();
    await expect(page.getByLabel('Spesa massima senza chiedere')).toBeVisible();
    await shot(page, 'regole', width);
    await page.getByLabel('Spesa massima senza chiedere').fill('80');
    await page.getByRole('button', { name: 'Salva' }).click();
    await expect.poll(() => state.calls.at(-1)?.body).toMatchObject({ defaultMaxAmount: 80, defaultAutonomy: 'withinLimits' });
  });

  test(`a flow that is only a routine keeps all its functions, at ${width}px`, async ({ page }) => {
    await mockAgents(page);
    await open(page, width, `/flows/${ARRIVAL_FLOW.id}`);
    await expect(page.getByTestId('agent-routine')).toContainText('Quando');
    await shot(page, 'routine', width);

    const bar = page.locator('[data-testid=agent-try]:visible');
    await bar.click();
    await page.getByLabel('Prenotazione').selectOption('booking-1');
    await page.getByTestId('agent-test-run').click();
    await expect(page.getByTestId('agent-test-panel')).toContainText('Manderebbe il messaggio');
    await shot(page, 'pannello-18-prova', width);
    await page.keyboard.press('Escape');

    await page.locator('[data-testid=agent-more]:visible').click();
    await expect(page.getByTestId('agent-actions-panel')).toContainText('Tutte le esecuzioni');
    await shot(page, 'pannello-19-routine', width);
  });

  test(`a flow with agents, its autonomy and its versions, at ${width}px`, async ({ page }) => {
    const state = await mockAgents(page);
    await open(page, width, `/flows/${CLEANING_FLOW.id}`);
    await expect(page.getByTestId('agent-flow-page')).toContainText('Come lavora');
    await shot(page, 'flusso', width);

    await page.locator('[data-testid=agent-more]:visible').click();
    await expect(page.getByTestId('agent-action-routine')).toBeVisible();
    await shot(page, 'pannello-19-altre-azioni', width);
    await page.getByTestId('agent-action-autonomy').click();
    await shot(page, 'autonomia', width);
    await page.getByRole('radio', { name: /Chiede sempre a te/ }).check();
    await page.getByRole('button', { name: 'Salva' }).click();
    await expect.poll(() => state.calls.at(-1)).toMatchObject({ method: 'PATCH', body: { autonomy: 'ask' } });

    await page.getByRole('button', { name: 'Ripristina la versione 3' }).click();
    await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: 'Ripristina' }).click();
    await expect.poll(() => state.calls.at(-1)).toMatchObject({ path: `flows/${CLEANING_FLOW.id}/restore`, body: { version: 3 } });
  });

  for (const status of ['needsAttention', 'active'] as const) test(`the actions of a flow stay on one row, ${status}, at ${width}px`, async ({ page }) => {
    await mockAgents(page, { flags: { agentBuilder: true }, flows: FLOWS.map((flow) => (flow.id === CLEANING_FLOW.id ? { ...flow, status } : flow)) });
    await open(page, width, `/flows/${CLEANING_FLOW.id}`);
    await expect(page.locator('[data-testid=agent-more]:visible')).toBeVisible();
    await expect(page.getByTestId('agent-attention')).toHaveCount(status === 'active' ? 0 : 1);
    await expect(page.locator('[data-testid=agent-run-now]:visible')).toHaveCount(width === 390 ? 0 : 1);
    const tops = await page.locator(['agent-toggle', 'agent-edit-words', 'agent-more'].map((id) => `[data-testid=${id}]:visible`).join(', ')).evaluateAll((buttons) => buttons.map((button) => Math.round(button.getBoundingClientRect().top)));
    expect(tops).toHaveLength(3);
    expect(new Set(tops).size).toBe(1);
    await shot(page, `flusso-${status}`, width);
    if (width === 390) {
      await page.locator('[data-testid=agent-more]:visible').click();
      await expect(page.getByTestId('agent-action-run')).toBeEnabled({ enabled: status === 'active' });
      await shot(page, `flusso-${status}-altre-azioni`, width);
    }
  });

  test(`a job left to a person says to whom it is left, at ${width}px`, async ({ page }) => {
    await mockAgents(page, { flows: FLOWS.map((flow) => (flow.id === TAKEN.flowId ? { ...flow, canEdit: false } : flow)), runs: RUNS.map((run) => (run.id === TAKEN.id ? { ...run, assignee: { name: 'Anna (TEST)', isMe: false } } : run)) });
    await open(page, width, `/runs/${TAKEN.id}`);
    await expect(page.getByTestId('agent-run-handed-over')).toContainText('Se ne occupa Anna (TEST)');
    await expect(page.getByTestId('agent-run-page')).toContainText('Consegnato a una persona');
    await shot(page, 'incarico-di-altri', width);
  });

  test(`the flow of another person can only be copied, at ${width}px`, async ({ page }) => {
    await mockAgents(page);
    await open(page, width, `/flows/${LINEN_FLOW.id}`);
    await expect(page.locator('[data-testid=agent-copy]:visible')).toBeVisible();
    await expect(page.getByTestId('agent-toggle')).toHaveCount(0);
    await expect(page.getByTestId('agent-more')).toHaveCount(0);
    await shot(page, 'script', width);
  });

  test(`a job is answered with another amount, at ${width}px`, async ({ page }) => {
    const state = await mockAgents(page);
    await open(page, width, `/runs/${PRICE_RUN.id}`);
    await expect(page.getByTestId('agent-run-story')).toContainText('Anna ha rifiutato');
    await shot(page, 'incarico', width);
    await page.getByTestId('agent-other-amount').click();
    await page.getByLabel('Importo in euro').fill('65');
    await shot(page, 'incarico-importo', width);
    await page.getByRole('button', { name: /Accetta 65/ }).click();
    await expect.poll(() => state.calls.at(-1)?.body).toEqual({ waitId: 'wait-price', option: 'approve', value: 65 });
    await expect(page.getByTestId('agent-other-amount')).toHaveCount(0);
  });

  test(`the first visit says that the routines moved, and a finished credit says what stops, at ${width}px`, async ({ page }) => {
    await mockAgents(page, { settings: { ...SETTINGS, credit: NO_CREDIT } });
    await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
    await page.goto(demoUrl(AGENTS, 'short-stay'));
    await expect(page.getByTestId('agent-welcome')).toContainText('Lavorano come prima');
    await shot(page, 'pannello-13-primo-accesso', width);
    await page.getByRole('button', { name: 'Ho capito' }).click();
    await page.getByTestId('agent-credit-notice').getByRole('button').click();
    await expect(page.getByTestId('agent-credit-panel')).toContainText('2 incarichi riprendono');
    await shot(page, 'pannello-11-credito', width);
    await page.reload();
    await expect(page.getByTestId('agent-flows')).toBeVisible();
    await expect(page.getByTestId('agent-welcome')).toHaveCount(0);
  });
}

test('the old address of the routines leads to the agents, and with the engine off nothing changes', async ({ page }) => {
  await mockAgents(page);
  await page.goto(demoUrl('/app/short-rent/automations', 'short-stay'));
  await expect(page.getByTestId('agents-page')).toBeVisible();
  await mockAgents(page, { flags: { agentEngine: false } });
  await page.goto(demoUrl('/app/short-rent/automations', 'short-stay'));
  await expect(page.getByTestId(`routine-card-${'00000000-0000-4000-8000-000000000702'}`)).toBeVisible();
  await expect(page.getByText('Agenti AI')).toHaveCount(0);
});
