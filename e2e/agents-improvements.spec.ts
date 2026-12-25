import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { mockAgentCreation } from './helpers/agents-create-mock';
import { demoUrl } from './helpers/demo-profile';
import { DEMO_ORG } from './helpers/org-api-mock';
import { expectNoAxeViolations } from './helpers/ui-checks';
import { CLEANING_FLOW, ME, OVERVIEW } from '../src/test/agents-fixtures';
import { IMPROVEMENT, NEW_VERSION, STOPPED, WENT_BACK } from '../src/test/agents-create-fixtures';
import { COMPUTED_PRICES, runProposingPrices } from '../src/test/agents-portals-fixtures';
import type { AgentRunSummary } from '../src/types/agents.types';

const SHOTS = process.env.E2E_SHOT_DIR;
const AGENTS = '/app/settings/operations/agents';
const FLOW = `${AGENTS}/flows/${CLEANING_FLOW.id}`;

async function open(page: Page, width: number, path = AGENTS) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
  await page.addInitScript((key) => localStorage.setItem(key, '1'), `casazen:agents:welcome:${DEMO_ORG.id}:${ME.id}`);
  await page.goto(demoUrl(path, 'short-stay'));
}

async function shot(page: Page, name: string, width: number) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const file = `${name}-${width}.png`;
  await page.screenshot({ path: SHOTS ? `${SHOTS}/${file}` : test.info().outputPath(file), fullPage: !(await page.getByRole('dialog').count()), animations: 'disabled' });
}

const asking = (run: AgentRunSummary) => ({ runs: [run], overview: { ...OVERVIEW, questions: [run] } });

for (const width of [1440, 390]) {
  test(`a better version is compared, used and left again, at ${width}px`, async ({ page }) => {
    const state = await mockAgentCreation(page, { improvements: [IMPROVEMENT], suggestions: [] });
    await open(page, width, FLOW);
    await page.getByTestId('agent-flow-improvement').getByRole('button', { name: 'Vedi' }).click();
    const panel = page.getByTestId('agent-improvement-panel');
    await expect(panel).toContainText('14 casi giusti su 20');
    await expect(panel).toContainText('18 casi giusti su 20');
    await shot(page, 'pannello-6-miglioramento', width);
    await page.getByTestId('agent-improvement-cases').click();
    await expect(panel).toContainText('La domenica contatta prima Marco');
    await expectNoAxeViolations(page, { include: '[role=dialog]' });
    await shot(page, 'pannello-6-casi', width);

    await page.getByTestId('agent-improvement-accept').click();
    await expect(page.getByTestId('agent-improvement-done')).toContainText('versione 3');
    await shot(page, 'pannello-6-in-uso', width);
    await page.getByTestId('agent-back-to').click();
    await page.getByRole('dialog', { name: 'Ripristinare la versione 2?' }).getByRole('button', { name: 'Torna alla versione 2' }).click();
    await expect(page.getByTestId('agent-improvement-done')).toHaveCount(0);
    expect(state.calls).toEqual([
      { method: 'POST', path: `improvements/${IMPROVEMENT.id}/accept`, body: null },
      { method: 'POST', path: `flows/${CLEANING_FLOW.id}/restore`, body: { version: 2 } },
    ]);
  });

  test(`a better version can wait, from the page of its flow, at ${width}px`, async ({ page }) => {
    const state = await mockAgentCreation(page, { improvements: [IMPROVEMENT] });
    await open(page, width, FLOW);
    const bar = page.getByTestId('agent-flow-improvement');
    await expect(bar).toContainText(IMPROVEMENT.text);
    await shot(page, 'flusso-miglioramento', width);
    await bar.getByRole('button', { name: 'Vedi' }).click();
    await page.getByTestId('agent-improvement-dismiss').click();
    await expect(bar).toHaveCount(0);
    expect(state.calls).toEqual([{ method: 'POST', path: `improvements/${IMPROVEMENT.id}/dismiss`, body: null }]);
  });

  for (const [name, notice, says, answer] of [
    ['a new version that can do more waits for a yes', NEW_VERSION, 'Può scrivere anche al fornitore di riserva', 'agent-notice-use'],
    ['a flow that went back says why', WENT_BACK, 'Ho rimesso la versione 3', null],
    ['a flow that stopped says what to do', STOPPED, 'Un passaggio non esiste più', null],
  ] as const) {
    test(`${name}, at ${width}px`, async ({ page }) => {
      const state = await mockAgentCreation(page, { notices: [notice], suggestions: [] });
      await open(page, width, '/app/short-rent');
      const nudge = page.getByTestId('agent-nudge-notice');
      await expect(nudge).toBeVisible();
      await shot(page, `avviso-${notice.status}-${notice.fromVersion}-${notice.toVersion}`, width);
      await nudge.getByRole('button').first().click();
      const panel = page.getByRole('dialog');
      await expect(panel).toContainText(says);
      await expectNoAxeViolations(page, { include: '[role=dialog]' });
      await shot(page, `pannello-${notice.status}-${notice.fromVersion}-${notice.toVersion}`, width);
      if (!answer) return;
      await panel.getByTestId(answer).click();
      await expect(panel).toHaveCount(0);
      expect(state.calls.map(({ path }) => path)).toContain(`flows/${CLEANING_FLOW.id}/restore`);
    });
  }

  test(`the prices an agent worked out are read before the yes, at ${width}px`, async ({ page }) => {
    const run = runProposingPrices({ kind: 'priceProposal', value: COMPUTED_PRICES });
    const state = await mockAgentCreation(page, { ...asking(run), suggestions: [] });
    await open(page, width);
    const question = page.getByTestId(`agent-question-${run.id}`);
    await expect(question.getByTestId('agent-answer-approve')).toHaveCount(0);
    await question.getByTestId(`agent-question-open-${run.id}`).click();
    const prices = page.getByTestId('agent-price-proposal');
    await expect(prices).toContainText(COMPUTED_PRICES.houses[0].name);
    await expect(prices).toContainText(/140/);
    await expectNoAxeViolations(page, { include: 'main' });
    await shot(page, 'incarico-prezzi-calcolati', width);
    await page.getByTestId('agent-answer-approve').click();
    await expect.poll(() => state.calls.at(-1)).toMatchObject({ path: `runs/${run.id}/answer`, body: { option: 'approve' } });
  });

  test(`a question that wants words is answered in the job, at ${width}px`, async ({ page }) => {
    const run = runProposingPrices({ kind: 'text' });
    const state = await mockAgentCreation(page, { ...asking(run), suggestions: [] });
    await open(page, width, `${AGENTS}/runs/${run.id}`);
    const words = page.getByTestId('agent-answer-words');
    await words.getByRole('textbox').fill('Le chiavi sono nella cassetta (TEST)');
    await shot(page, 'incarico-parole', width);
    await words.getByRole('button').first().click();
    await expect.poll(() => state.calls.at(-1)).toMatchObject({ path: `runs/${run.id}/answer`, body: { value: 'Le chiavi sono nella cassetta (TEST)' } });
  });
}

test('with the improvements off nothing speaks of them', async ({ page }) => {
  await mockAgentCreation(page, { flags: { agentImprovement: false }, improvements: [IMPROVEMENT] });
  await open(page, 1440, FLOW);
  await expect(page.getByTestId('agent-flow-page')).toBeVisible();
  await expect(page.getByTestId('agent-flow-improvement')).toHaveCount(0);
});
