import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { inMinutes, mockAgentPortals } from './helpers/agents-portals-mock';
import { demoUrl } from './helpers/demo-profile';
import { DEMO_ORG } from './helpers/org-api-mock';
import { ME } from '../src/test/agents-fixtures';
import {
  codeAsked, EMILIA_CONNECTED, EMILIA_REJECTED, EMILIA_SITE, EMILIA_WAITS_OFFICE, PORTAL_SITES, runAsking, runProposingPrices, specialistRun, VENETO_CONNECTED, VENETO_SITE,
} from '../src/test/agents-portals-fixtures';

const SHOTS = process.env.E2E_SHOT_DIR;
const AGENTS = '/app/settings/operations/agents';
const RULES = `${AGENTS}?tab=rules`;
const SECRET = 'segreto-TEST-42';
const VENETO = { sites: { ...PORTAL_SITES, sites: [VENETO_SITE] }, portals: [VENETO_CONNECTED], questions: [runAsking(VENETO_CONNECTED.id)] };

async function open(page: Page, width: number, path: string) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
  await page.addInitScript((key) => localStorage.setItem(key, '1'), `casazen:agents:welcome:${DEMO_ORG.id}:${ME.id}`);
  await page.goto(demoUrl(path, 'short-stay'));
}

async function shot(page: Page, name: string, width: number) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  const dialog = page.getByRole('dialog');
  const inside = await dialog.count();
  if (inside) {
    expect(await dialog.first().evaluate((panel) => [panel, ...panel.querySelectorAll('*')].filter((element) => element.scrollWidth > element.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(element).overflowX)).length)).toBe(0);
    const small = await dialog.first().locator('button:visible, a:visible, input:visible:not([type=checkbox]):not([type=radio]), select:visible').evaluateAll((controls) => controls
      .filter((control) => !control.closest('.sr-only') && control.getBoundingClientRect().height < 43.5).map((control) => control.outerHTML.slice(0, 160)));
    expect(small).toEqual([]);
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const file = `${name}-${width}.png`;
  await page.screenshot({ path: SHOTS ? `${SHOTS}/${file}` : test.info().outputPath(file), fullPage: !inside, animations: 'disabled' });
}

const panelOf = (page: Page) => page.getByTestId('agent-portal');

for (const width of [1440, 390]) {
  test(`a site is connected with one question, then watched and stopped, at ${width}px`, async ({ page }) => {
    const state = await mockAgentPortals(page);
    await open(page, width, RULES);
    await page.getByTestId('agent-sites-connect').click();
    const panel = panelOf(page);
    await expect(panel).toContainText('Le tue 4 case sono in Emilia-Romagna.');
    await shot(page, 'pannello-27', width);

    await panel.getByRole('button', { name: "Non ce l'ho" }).click();
    await expect(panel).toContainText('Ufficio regionale (TEST)');
    await shot(page, 'pannello-28', width);
    await panel.getByRole('button', { name: 'Invia la richiesta' }).click();
    await expect(panel).toContainText('Richiesta inviata');
    await panel.getByRole('button', { name: 'Ho capito' }).click();

    await page.getByTestId('agent-sites-connect').click();
    await panel.getByLabel('Nome utente').fill('gestionale-test');
    await panel.getByLabel('Password').fill(SECRET);
    state.then[EMILIA_CONNECTED.id] = EMILIA_CONNECTED;
    await panel.getByRole('button', { name: 'Collega' }).click();
    await expect(page.getByRole('heading', { name: 'Collegamento riuscito' }).locator('span')).toBeFocused();
    await shot(page, 'pannello-29', width);
    expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href]) + document.body.innerHTML)).not.toContain(SECRET);
    await page.keyboard.press('Escape');

    await expect(page.getByTestId('agent-sites')).toContainText('Collegato');
    await shot(page, 'siti-collegati', width);
    await page.getByRole('button', { name: `Vedi ${EMILIA_SITE.name}` }).click();
    await expect(panel).toContainText('Letti gli invii di novembre');
    await shot(page, 'sito-dettagli', width);
    await page.getByTestId('agent-portal-stop').click();
    await page.getByRole('dialog', { name: /Smettere di usare/ }).getByRole('button', { name: 'Smetti' }).click();
    await expect(panel).toContainText('Questo collegamento è chiuso');
    expect(state.calls.filter(({ path }) => path === 'portals/credential-request').map(({ body }) => (body as { send: boolean }).send)).toEqual([false, true]);
    expect(state.calls.filter(({ path }) => path.startsWith('portals')).map(({ method, path }) => `${method} ${path}`)).toEqual([
      'POST portals/credential-request', 'POST portals/credential-request', 'POST portals', `POST portals/${EMILIA_CONNECTED.id}/revoke`,
    ]);
  });

  test(`the code of a site is written from the notification, in time or again, at ${width}px`, async ({ page }) => {
    const portal = codeAsked(inMinutes(4.5));
    const state = await mockAgentPortals(page, { portals: [portal] });
    await open(page, width, `${RULES}&site=${portal.id}`);
    const panel = panelOf(page);
    await expect(panel).toContainText('Ancora 4:30');
    await shot(page, 'pannello-30', width);
    state.portals = [codeAsked(inMinutes(-1))];
    await expect(panel).toContainText('Il codice è scaduto', { timeout: 15_000 });
    await shot(page, 'pannello-30-scaduto', width);
    await panel.getByRole('button', { name: 'Mandami un altro codice' }).click();
    state.portals = [codeAsked(inMinutes(5))];
    await panel.getByLabel('Codice').fill('918273');
    await panel.getByRole('button', { name: 'Continua' }).click();
    await expect(panel).toContainText('Collegamento riuscito');
    expect(state.calls.at(-1)).toMatchObject({ path: `portals/${portal.id}/code`, body: { code: '918273' } });
  });

  test(`an access only the person can do goes from the Cruscotto to the receipts, at ${width}px`, async ({ page }) => {
    await mockAgentPortals(page, VENETO);
    await open(page, width, '/app/short-rent');
    await page.getByRole('button', { name: 'Rispondi' }).first().click();
    const panel = panelOf(page);
    await expect(panel).toContainText('Ho preparato gli invii di dicembre');
    await expect(panel).toContainText('10 gennaio');
    await shot(page, 'pannello-31', width);
    await panel.getByRole('button', { name: 'Entra con SPID' }).click();
    const picture = page.getByTestId('agent-portal-picture');
    await expect(picture).toBeVisible();
    await expect(panel).toContainText('accesso.example.com');
    await expect(panel.getByLabel('Che cosa vuoi scrivere')).toBeInViewport({ ratio: 1 });
    await shot(page, 'pagina-del-sito', width);
    await picture.click({ position: { x: 100, y: 80 } });
    await panel.getByLabel('Che cosa vuoi scrivere').fill(SECRET);
    await panel.getByRole('button', { name: 'Scrivi nel sito' }).click();
    await expect(panel.getByLabel('Che cosa vuoi scrivere')).toHaveValue('');
    await panel.getByRole('button', { name: 'Invio', exact: true }).click();
    await expect(panel).toContainText('Dicembre è a posto', { timeout: 15_000 });
    await shot(page, 'pannello-33', width);
    await panel.getByRole('link', { name: 'Vedi le ricevute' }).click();
    await expect(page.getByRole('button', { name: 'Scarica la ricevuta' })).toBeVisible();
    await shot(page, 'incarico-ricevuta', width);
  });

  test(`SPID is left to CasaZen only with a yes, and a refused password is written again, at ${width}px`, async ({ page }) => {
    const state = await mockAgentPortals(page, VENETO);
    await open(page, width, AGENTS);
    await page.getByTestId('agent-answer-enter').click();
    const panel = panelOf(page);
    await panel.getByRole('button', { name: 'Pensaci tu anche per SPID' }).click();
    await expect(panel).toContainText('SPID è personale.');
    await panel.getByLabel('Nome utente SPID').fill('utente-test');
    await panel.getByLabel('Password SPID').fill(SECRET);
    await expect(panel.getByRole('button', { name: 'Autorizza' })).toBeDisabled();
    await shot(page, 'pannello-32', width);
    await panel.getByRole('button', { name: 'Preferisco entrare io' }).click();
    await expect(panel).toContainText('Manca solo il tuo accesso');
    await page.keyboard.press('Escape');

    state.sites = PORTAL_SITES;
    state.portals = [EMILIA_REJECTED];
    await page.goto(demoUrl(`${RULES}&site=${EMILIA_REJECTED.id}`, 'short-stay'));
    await expect(panel).toContainText("Mi sono fermato per non bloccare l'accesso.");
    await shot(page, 'pannello-34', width);
    state.then[EMILIA_REJECTED.id] = EMILIA_CONNECTED;
    await panel.getByLabel('Nuova password').fill(SECRET);
    await panel.getByRole('button', { name: 'Riprendi' }).click();
    await expect(panel).toContainText('Collegamento riuscito');
  });

  test(`what the specialists did is shown in the job, and the prices before the yes, at ${width}px`, async ({ page }) => {
    const prices = runProposingPrices();
    await mockAgentPortals(page, { questions: [prices], run: specialistRun('bookings', 'compliance') });
    await open(page, width, `${AGENTS}/runs/run-results`);
    await expect(page.getByTestId('agent-result-bookings')).toContainText('1 prenotazione');
    await expect(page.getByTestId('agent-result-compliance')).toBeVisible();
    await shot(page, 'risultati', width);
    await page.goto(demoUrl(`${AGENTS}/runs/${prices.id}`, 'short-stay'));
    await expect(page.getByTestId('agent-price-proposal')).toContainText('Un canale non accetta prezzi sotto 100 € (TEST).');
    await shot(page, 'prezzi', width);
  });

  test(`with the sites off there is no trace of them, at ${width}px`, async ({ page }) => {
    await mockAgentPortals(page, { ...VENETO, portals: [EMILIA_WAITS_OFFICE], flags: { agentBrowser: false, agentSpidAccess: false } });
    await open(page, width, RULES);
    await expect(page.getByTestId('agent-rules')).toBeVisible();
    await expect(page.getByTestId('agent-sites')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/Siti collegati|SPID/);
  });
}
