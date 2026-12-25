import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { announceSuggestion, mockAgentCreation } from './helpers/agents-create-mock';
import { demoUrl } from './helpers/demo-profile';
import { DEMO_ORG } from './helpers/org-api-mock';
import { CLEANING_FLOW, LINEN_FLOW, ME } from '../src/test/agents-fixtures';
import { ASKED_BY_COLLEAGUE, INLINE, PASSED, POPUP, TOASTER, UPDATED, WAITS_CREDIT } from '../src/test/agents-create-fixtures';

const SHOTS = process.env.E2E_SHOT_DIR;
const AGENTS = '/app/settings/operations/agents';
const HOME = '/app/short-rent';
const WIDTHS = [1440, 390];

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

const handOver = (page: Page) => page.locator('[data-testid=agent-new]:visible').first();
const next = (page: Page) => page.getByTestId('agent-builder-continue');

async function say(page: Page, text: string) {
  await handOver(page).click();
  await page.getByTestId('agent-builder-write').click();
  await page.getByLabel('Che lavoro vuoi affidare?').fill(text);
  await next(page).click();
}

for (const width of WIDTHS) {
  test(`a job is handed over from the words to the trial, and can be left halfway, at ${width}px`, async ({ page }) => {
    const state = await mockAgentCreation(page);
    await open(page, width);
    await handOver(page).click();
    const panel = page.getByTestId('agent-builder');
    await expect(panel).toContainText('Scrivi con parole tue');
    await shot(page, 'pannello-12-inizio', width);
    await page.keyboard.press('Escape');

    await say(page, 'Fai trovare sempre pronta la casa agli ospiti');
    await expect(panel).toContainText('Chi contatto per prima?');
    await panel.getByText('Anna, poi Marco', { exact: true }).click();
    await shot(page, 'pannello-1-richiesta', width);

    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await handOver(page).click();
    await expect(panel).toContainText('Chi contatto per prima?');
    await panel.getByText('Anna, poi Marco', { exact: true }).click();
    await next(page).click();
    await expect(panel).toContainText('Avviso di ritardo');
    await shot(page, 'pannello-2-passi', width);

    await page.getByTestId('agent-builder-try').click();
    await expect(panel).toContainText('Che cosa avrebbe fatto');
    await shot(page, 'pannello-3-prova', width);
    await next(page).click();
    await expect(panel.getByRole('radio')).toHaveCount(3);
    await shot(page, 'pannello-4-attiva', width);
    await page.getByTestId('agent-builder-activate').click();
    await expect(panel).toContainText('è attivo');
    await shot(page, 'pannello-fine', width);
    expect(state.calls.map(({ path, body }) => [path, body])).toEqual([
      ['requests', { text: 'Fai trovare sempre pronta la casa agli ospiti' }],
      ['requests/request-1/answers', { answer: 'anna', questionId: 'question-who' }],
      ['requests/request-1/confirm', { choice: 'create' }],
      ['requests/request-1/confirm', { choice: 'create', autonomy: 'withinLimits' }],
    ]);
  });

  test(`a match, a conflict and what cannot be done are said before anything is written, at ${width}px`, async ({ page }) => {
    await mockAgentCreation(page);
    await open(page, width);
    const panel = page.getByTestId('agent-builder');
    for (const [words, seen, name] of [
      ['La domenica chiama prima Marco', 'Il resto non cambia.', 'pannello-5-corrispondenza'],
      ['Apri la porta quando arriva il tecnico', 'Manda il codice a mano', 'pannello-8-manca'],
      ['Rispondi agli ospiti la sera', 'Il flusso nuovo', 'pannello-9-conflitto'],
      ['Fai pulire le case dopo ogni partenza', 'Pulizie tra i soggiorni', 'pannello-6-gia-fatto'],
    ]) {
      await say(page, words);
      await expect(panel).toContainText(seen);
      await shot(page, name, width);
      await panel.getByRole('button', { name: name === 'pannello-5-corrispondenza' ? 'Crea separato' : name === 'pannello-6-gia-fatto' ? 'Avvia ora' : 'Annulla' }).click();
      if (name === 'pannello-5-corrispondenza') {
        await expect(panel).toContainText('Che cosa avrebbe fatto');
        await page.keyboard.press('Escape');
        await handOver(page).click();
        await panel.getByRole('button', { name: 'Ricomincia da capo' }).click();
      }
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
  });

  test(`a flow is changed, extended and started from another program, at ${width}px`, async ({ page }) => {
    await mockAgentCreation(page, { flows: [{ ...CLEANING_FLOW, trigger: { kind: 'webhook', label: 'Da un altro programma' } }, LINEN_FLOW] });
    await open(page, width, `${AGENTS}/flows/${CLEANING_FLOW.id}`);
    await page.getByRole('button', { name: 'Aggiungi un passo' }).click();
    const panel = page.getByTestId('agent-builder');
    await expect(panel).toContainText('Che cosa deve succedere in più?');
    await shot(page, 'pannello-17-passo', width);
    await page.keyboard.press('Escape');

    await page.locator('[data-testid=agent-more]:visible').click();
    await page.getByRole('button', { name: 'Fai partire da un altro programma' }).click();
    await expect(page.getByTestId('agent-webhook-in').getByLabel('Indirizzo')).toHaveValue(/^https:\/\/api\.example\.com/);
    await page.getByRole('button', { name: 'Nuova chiave' }).click();
    await page.getByRole('dialog', { name: 'Creare una nuova chiave?' }).getByRole('button', { name: 'Nuova chiave' }).click();
    await expect(page.getByTestId('agent-webhook-key')).toHaveValue(/^TEST-chiave/);
    await shot(page, 'pannello-23-webhook', width);
    await page.getByRole('button', { name: 'Rimuovi la chiave' }).click();
    await page.getByRole('dialog', { name: 'Rimuovere la chiave?' }).getByRole('button', { name: 'Rimuovi la chiave' }).click();
    await expect(page.getByTestId('agent-webhook-in')).toContainText('Crea una chiave: senza, il flusso non accetta richieste.');
  });

  test(`an address gets the data of the guests only with its own yes, at ${width}px`, async ({ page }) => {
    const state = await mockAgentCreation(page);
    await open(page, width, `${AGENTS}?tab=rules`);
    const list = page.getByTestId('agent-webhook-targets');
    await expect(list).toContainText('I dati degli ospiti non escono da CasaZen');
    await shot(page, 'regole-webhook', width);
    await list.getByRole('button', { name: 'Vedi lavanderia.example.com' }).click();
    const panel = page.getByTestId('agent-webhook-target');
    await panel.getByTestId('agent-webhook-new-secret').click();
    await page.getByRole('dialog', { name: 'Creare un nuovo segreto?' }).getByRole('button', { name: 'Nuovo segreto' }).click();
    await expect(page.getByTestId('agent-webhook-secret')).toHaveValue(/^TEST-segreto/);
    await panel.getByRole('checkbox', { name: 'Manda anche i dati degli ospiti' }).check();
    await shot(page, 'pannello-indirizzo-webhook', width);
    await panel.getByRole('button', { name: 'Salva' }).click();
    await expect(list).toContainText('Con i dati degli ospiti');
    expect(state.calls.map(({ path, body }) => [path, body])).toEqual([['webhook-targets/target-1/secret', null], ['webhook-targets/target-1/confirm', { includesGuests: true }]]);
  });

  test(`the memory asks before it learns and says where each thing comes from, at ${width}px`, async ({ page }) => {
    const state = await mockAgentCreation(page);
    await open(page, width, `${AGENTS}?tab=memory`);
    await expect(page.getByTestId('agent-memory')).toContainText('Marco non lavora il lunedì');
    await shot(page, 'memoria', width);
    await page.getByTestId('agent-memory-memory-marco').getByRole('button', { name: 'Ricorda' }).click();
    await expect.poll(() => state.calls.at(-1)?.path).toBe('memory/memory-marco/confirm');
    await page.locator('[data-testid=agent-memory-add]:visible').click();
    await page.getByLabel('Che cosa ricordare').fill('Il giovedì passa il giardiniere');
    await shot(page, 'memoria-aggiungi', width);
    await page.getByTestId('agent-memory-save').click();
    await expect(page.getByTestId('agent-memory')).toContainText('Il giovedì passa il giardiniere');
  });

  test(`a colleague asks to change a flow, and its owner decides, at ${width}px`, async ({ page }) => {
    const state = await mockAgentCreation(page, { request: ASKED_BY_COLLEAGUE });
    await open(page, width, `${AGENTS}?request=${ASKED_BY_COLLEAGUE.id}`);
    const panel = page.getByTestId('agent-builder');
    await expect(panel).toContainText('Vuoi che prepari la modifica?');
    await expect(page).not.toHaveURL(/request=/);
    await shot(page, 'pannello-richiesta-collega', width);
    await panel.getByText('Sì, preparala').click();
    await next(page).click();
    await expect(panel).toContainText('Avviso di ritardo');
    expect(state.calls.map(({ path, body }) => [path, body])).toEqual([[`requests/${ASKED_BY_COLLEAGUE.id}/answers`, { answer: 'yes', questionId: 'question-colleague' }]]);
  });

  test(`a habit becomes a suggestion, one at a time, at ${width}px`, async ({ page }) => {
    const state = await mockAgentCreation(page);
    await open(page, width, `${AGENTS}?tab=suggestions`);
    await expect(page.getByTestId('agent-suggestions')).toContainText('Scrivi spesso a chi arriva tardi');
    await shot(page, 'suggerimenti', width);

    await page.goto(demoUrl(HOME, 'short-stay'));
    await expect(page.getByTestId('today-agents')).toBeVisible();
    await shot(page, 'cruscotto', width);
    await announceSuggestion(page, TOASTER.id);
    await expect(page.getByTestId('agent-nudge-toaster')).toBeVisible();
    await shot(page, 'toaster', width);
    await page.getByTestId('agent-nudge-toaster').getByRole('button', { name: 'Vedi' }).click();
    await expect(page.getByTestId('agent-suggestion-panel')).toContainText('Non propormelo più');
    await shot(page, 'pannello-7-suggerimento', width);
    await page.getByTestId('agent-suggestion-try').click();
    await expect(page.getByTestId('agent-builder')).toContainText('Avviso di ritardo');
    expect(state.calls.map(({ path }) => path)).toEqual(['suggestions/suggestion-late/accept']);
  });

  for (const [suggestion, name] of [[POPUP, 'popup-chiaro'], [INLINE, 'popup-nel-lavoro']] as const) {
    test(`${name}, at ${width}px`, async ({ page }) => {
      const state = await mockAgentCreation(page, { suggestions: [suggestion] });
      await open(page, width, HOME);
      await expect(page.getByTestId('today-agents')).toBeVisible();
      await announceSuggestion(page, suggestion.id);
      await expect(page.getByTestId(suggestion.kind === 'inline' ? 'agent-nudge-inline' : 'agent-nudge-popup')).toBeVisible();
      await shot(page, name, width);
      await page.getByRole('button', { name: suggestion.kind === 'inline' ? 'Solo questa volta' : 'Non propormelo più' }).click();
      await expect(page.getByRole('button', { name: 'Sì, da ora' })).toHaveCount(0);
      await expect.poll(() => state.suggestions[0].status).toBe(suggestion.kind === 'inline' ? 'snoozed' : 'dismissed');
      await expect(page.getByText('Va bene. Te lo riproponiamo tra 30 giorni.')).toHaveCount(suggestion.kind === 'inline' ? 1 : 0);
    });
  }

  test(`an updated flow says what can be done now, at ${width}px`, async ({ page }) => {
    const state = await mockAgentCreation(page, { notices: [UPDATED] });
    await open(page, width, HOME);
    await expect(page.getByTestId('agent-nudge-notice')).toContainText('è stato aggiornato');
    await shot(page, 'toaster-aggiornato', width);
    await page.getByRole('button', { name: 'Che cosa cambia' }).click();
    await expect(page.getByTestId('agent-notice-panel')).toContainText('Torna alla versione 3');
    await shot(page, 'pannello-22-aggiornato', width);
    await page.getByTestId('agent-notice-panel').getByRole('button', { name: 'Ho capito' }).click();
    await expect.poll(() => state.calls.at(-1)?.path).toBe(`notices/${UPDATED.id}/seen`);
    await expect(page.getByTestId('agent-nudge-notice')).toHaveCount(0);
  });

  for (const [notices, testId, name, says] of [
    [[WAITS_CREDIT], 'agent-notice-panel', 'pannello-25-credito', 'Il credito AI è finito.'], [PASSED, 'agent-handed-over-panel', 'pannello-26-passati', '2 flussi di Anna (TEST) ora sono tuoi'],
  ] as const) {
    test(`${name}, at ${width}px`, async ({ page }) => {
      await mockAgentCreation(page, { notices: [...notices] });
      await open(page, width, HOME);
      await page.getByTestId('agent-nudge-notice').getByRole('button', { name: 'Vedi' }).click();
      await expect(page.getByTestId(testId)).toContainText(says);
      await shot(page, name, width);
    });
  }

  test(`«Chiedi a CasaZen» takes a job in words and shows the same steps, at ${width}px`, async ({ page }) => {
    await mockAgentCreation(page);
    await open(page, width, HOME);
    await expect(page.getByTestId('today-agents')).toBeVisible();
    await page.locator('[data-testid=ask-casazen]:visible').first().click();
    await expect(page.getByTestId('ask-hand-over')).toBeVisible();
    await shot(page, 'chiedi', width);
    await page.getByTestId('ask-hand-over-words').click();
    await page.getByTestId('agent-builder-write').click();
    await page.getByLabel('Che lavoro vuoi affidare?').fill('Prepara la lista della biancheria ogni venerdì');
    await next(page).click();
    await expect(page.getByTestId('ask-builder')).toContainText('Chi contatto per prima?');
    await shot(page, 'chiedi-domanda', width);
    await page.getByTestId('ask-builder').getByText('Anna, poi Marco', { exact: true }).click();
    await next(page).click();
    await expect(page.getByTestId('ask-builder')).toContainText('A ogni partenza trovo chi pulisce');
    await shot(page, 'chiedi-passi', width);
    await page.getByTestId('ask-builder').getByRole('button', { name: 'Vedi il flusso' }).click();
    await expect(page.getByTestId('agent-builder')).toContainText('Avviso di ritardo');
  });
}

test('without the builder, the memory and the suggestions nothing offers to hand over a job', async ({ page }) => {
  await mockAgentCreation(page, { flags: { agentBuilder: false, agentMemory: false, automationSuggestions: false } });
  await open(page, 1440);
  await expect(page.getByTestId('agent-flows')).toBeVisible();
  await expect(page.getByTestId('agent-new')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Memoria' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Suggerimenti' })).toHaveCount(0);
});

test('with the engine off the home and the settings stay as they are', async ({ page }) => {
  await mockAgentCreation(page, { flags: { agentEngine: false }, notices: [UPDATED] });
  await open(page, 1440, HOME);
  await expect(page.getByTestId('ask-casazen').first()).toBeVisible();
  await expect(page.getByTestId('today-agents')).toHaveCount(0);
  await expect(page.getByTestId('agent-nudge-notice')).toHaveCount(0);
});
