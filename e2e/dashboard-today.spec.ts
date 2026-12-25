import { expect, test } from './test';
import { bookingId, mockArrivalJourney, property } from './helpers/arrival-journey';
import { demoUrl } from './helpers/demo-profile';
import { mockFeatureFlags, mockNewScreens, mockPlanner, NEW_SCREENS } from './helpers/stay-journey-mock';
import { addDays, todayInRome } from '../src/lib/stay-dates';

const SHOTS = process.env.E2E_SHOT_DIR;

for (const width of [1440, 390]) {
  test(`the Cruscotto is the list of today, tied to the pages where the work is done, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const today = todayInRome();
    const activity = { entityType: 'PropertyPeriod:2026-11', entityId: property.id, propertyId: property.id, reason: null, createdAt: `${today}T06:00:00Z` };
    await mockArrivalJourney(page);
    await mockNewScreens(page);
    await mockPlanner(page);
    await mockFeatureFlags(page, { ...NEW_SCREENS, dashboardQueues: true, dashboardPlanner: true, dashboardCleaningAssign: true });
    await page.route(/\/api\/me\/activities(\?|$)/, (route) => route.fulfill({ json: [
      { ...activity, id: 'TEST-A1', activityType: 'IstatDeadline', action: 'UploadIstatProof', dueAt: `${today}T21:00:00Z`, urgency: 'High' },
      { ...activity, id: 'TEST-A2', activityType: 'TouristTaxDeadline', action: 'OpenTouristTax', dueAt: `${addDays(today, 9)}T21:00:00Z`, urgency: 'Low' },
    ] }));
    await page.route(/\/api\/compliance\/archive(\?|$)/, (route) => route.fulfill({ json: { items: [], total: 0, page: 1, pageSize: 25 } }));
    await page.goto(demoUrl('/app/short-rent', 'short-stay'));

    const items = page.getByTestId('home-work-item');
    await expect(items.filter({ hasText: 'ISTAT' })).toBeVisible();
    await expect(page.getByTestId('home-work-later-toggle')).toBeVisible();
    await expect(page.getByTestId('planner-grid')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: SHOTS ? `${SHOTS}/cruscotto-${width}.png` : test.info().outputPath(`cruscotto-${width}.png`) });

    await items.filter({ hasText: 'ISTAT' }).getByRole('link', { name: /Carica la prova/ }).click();
    await expect(page).toHaveURL(/\/app\/short-rent\/compliance\/istat\?.*period=2026-11/);
    await expect(page.getByTestId('proof-upload-dialog')).toBeVisible();
    await expect(page.getByTestId('proof-upload-month')).toHaveValue('2026-11');
  });
}

for (const width of [1440, 390]) {
  test(`the Cruscotto shows the work of today as cards and hands it over, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const shot = (name: string) => page.screenshot({ fullPage: name === 'schede', path: SHOTS ? `${SHOTS}/${name}-${width}.png` : test.info().outputPath(`${name}-${width}.png`) });
    const today = todayInRome();
    const activity = { entityType: 'PropertyPeriod:2026-11', entityId: property.id, propertyId: property.id, reason: null, createdAt: `${today}T06:00:00Z`, urgency: 'High', dueAt: `${today}T21:00:00Z` };
    await mockArrivalJourney(page);
    await mockNewScreens(page);
    await mockPlanner(page);
    await mockFeatureFlags(page, { ...NEW_SCREENS, dashboardQueues: true, dashboardPlanner: true, dashboardCleaningAssign: true, dashboardTodayCards: true, routines: true, messageAssistant: true, assistantAutoSend: true });
    await page.route(/\/api\/me\/activities(\?|$)/, (route) => route.fulfill({ json: [
      { ...activity, id: 'TEST-C1', activityType: 'IstatDeadline', action: 'UploadIstatProof' },
      { ...activity, id: 'TEST-C2', activityType: 'CleaningDue', action: 'CompleteCheckOut', entityType: 'Booking', entityId: bookingId },
      { ...activity, id: 'TEST-C3', activityType: 'FiscalDocument', action: 'ReviewFiscalDocument' },
      { ...activity, id: 'TEST-C4', activityType: 'TouristTaxDeadline', action: 'OpenTouristTax', dueAt: `${addDays(today, 9)}T21:00:00Z`, urgency: 'Low' },
    ] }));
    await page.route(/\/api\/routines(\?|$)/, (route) => route.fulfill({ json: [] }));
    await page.goto(demoUrl('/app/short-rent', 'short-stay'));

    const cards = page.getByTestId('home-work-item');
    await expect(cards.filter({ hasText: 'ISTAT' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: /Oggi hai/ })).toBeVisible();
    await expect(cards.first()).toHaveAttribute('data-first', 'true');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.waitForTimeout(700);
    await shot('schede');

    await page.getByTestId('home-order').click();
    await expect(page.getByTestId('work-order')).toBeVisible();
    await page.waitForTimeout(400);
    await shot('ordine');
    await page.keyboard.press('Escape');

    await page.getByTestId('card-automate').first().click();
    await expect(page.getByTestId('automation-flow')).toBeVisible();
    await page.waitForTimeout(400);
    await shot('automatizza');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: /Chiedi a CasaZen/ }).first().click();
    await expect(page.getByTestId('ask-hand-over')).toBeVisible();
    await page.waitForTimeout(400);
    await shot('chiedi');
    await page.getByTestId('ask-automate-cleaning').click();
    await expect(page.getByTestId('automation-flow')).toBeVisible();
  });
}

for (const width of [1440, 390]) {
  test(`a routine is asked for in the words of the host, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const shot = async (name: string) => { await page.waitForTimeout(400); await page.screenshot({ path: SHOTS ? `${SHOTS}/${name}-${width}.png` : test.info().outputPath(`${name}-${width}.png`) }); };
    await mockArrivalJourney(page);
    await mockNewScreens(page);
    await mockPlanner(page);
    await mockFeatureFlags(page, { ...NEW_SCREENS, dashboardPlanner: true, dashboardTodayCards: true, routines: true, routineProposals: true, messageAssistant: true, assistantAutoSend: true });
    await page.route(/\/api\/me\/activities(\?|$)/, (route) => route.fulfill({ json: [] }));
    await page.route(/\/api\/routines(\?|$)/, (route) => route.fulfill({ json: [] }));
    const none = { message: null, reason: null, options: [], routine: null, recurring: [] };
    await page.route(/\/api\/routines\/proposals$/, (route) => {
      const { turns } = route.request().postDataJSON() as { turns: { text: string }[] };
      const said = turns.at(-1)?.text ?? '';
      return route.fulfill({ json: said.startsWith('Paga')
        ? { ...none, outcome: 'Impossible', reason: 'SupplierPayment', message: 'Una routine non può pagare i fornitori.', options: ['Avvisa il team quando un fornitore finisce un lavoro'] }
        : said.startsWith('Se un ospite') ? { ...none, outcome: 'Proposal', routine: {
          name: 'Una notte in più (TEST)', summary: 'Quando un ospite chiede una notte in più e accetta il prezzo, allungo il soggiorno e gli scrivo.', eventType: 'StayChangeRequested', days: null, hours: null,
          propertyId: null, propertyName: null, channels: [], minNights: null, maxNights: null, minGuests: null, maxGuests: null, notCovered: null, checkInLinkDays: null,
          actions: [{ type: 'ApplyStayChange', kinds: ['Extend'], maxExtraNights: 1, maxPriceDrop: 0 }],
        } }
        : said.startsWith('Se un fornitore') ? { ...none, outcome: 'Proposal', routine: {
          name: 'Fornitore da sostituire (TEST)', summary: 'Quando un fornitore rifiuta un lavoro, avviso il team e aggiungo l’attività di trovarne un altro.', eventType: 'SupplierJobDeclined', days: null, hours: null,
          propertyId: null, propertyName: null, channels: [], minNights: null, maxNights: null, minGuests: null, maxGuests: null, notCovered: 'La scelta del nuovo fornitore resta a te.', checkInLinkDays: null,
          actions: [{ type: 'NotifyTeam' }, { type: 'CreateActivity', text: 'Trova un altro fornitore (TEST)', dueInDays: 0 }],
        } }
        : said.startsWith('Ho troppe')
          ? { ...none, outcome: 'Recurring', recurring: [{ activityType: 'CleaningDue', count: 14, automation: 'Cleaning' }, { activityType: 'AlloggiatiDeadline', count: 6, automation: 'Alloggiati' }, { activityType: 'BookingOverlap', count: 2, automation: null }] }
          : { ...none, outcome: 'Proposal', routine: {
            name: 'Link del portale (TEST)', summary: 'Quando una prenotazione è confermata, mando all’ospite il link del portale ospiti.', eventType: 'BookingConfirmed', days: null, hours: null,
            propertyId: null, propertyName: null, channels: [], minNights: null, maxNights: null, minGuests: null, maxGuests: null, notCovered: null, checkInLinkDays: null,
            actions: [{ type: 'MessageToGuest', body: 'Ciao {{guest_name}}, grazie per aver prenotato {{property_name}}! Qui trovi tutto per il tuo soggiorno: {{guest_portal_link}}', language: 'it' }],
          } } });
    });
    await page.goto(demoUrl('/app/short-rent', 'short-stay'));

    await page.getByRole('button', { name: /Chiedi a CasaZen/ }).first().click();
    await page.getByLabel('La tua domanda').fill('Invia il link per il portale ospiti automaticamente dopo la conferma della prenotazione');
    await page.getByRole('button', { name: 'Chiedi', exact: true }).click();
    await expect(page.getByTestId('routine-proposal')).toBeVisible();
    await expect(page.getByTestId('automation-next')).toBeEnabled();
    await shot('routine-proposta');

    const reply = async (text: string) => { await page.getByTestId('automation-reply').fill(text); await page.keyboard.press('Enter'); };
    await reply('Paga i fornitori quando finiscono');
    await expect(page.getByTestId('automation-limit')).toBeVisible();
    await expect(page.getByTestId('automation-next')).toHaveCount(0);
    await shot('routine-non-si-puo');
    await reply('Se un ospite vuole aggiungere una notte, controlla se è libera, mandagli il prezzo e quando accetta allunga il soggiorno');
    await expect(page.getByTestId('stay-change-case')).toBeVisible();
    await expect(page.getByTestId('automation-next')).toBeEnabled();
    await shot('routine-caso-intero');
    await reply('Se un fornitore rifiuta un lavoro, avvisa il team e aggiungi l’attività di trovarne un altro');
    await expect(page.getByTestId('routine-proposal').getByText('Il fornitore rifiuta un lavoro')).toBeVisible();
    await expect(page.getByTestId('automation-next')).toBeEnabled();
    await shot('routine-fornitore');
    await reply('Ho troppe attività da fare');
    await expect(page.getByTestId('automation-recurring')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await shot('routine-ricorrenti');
  });
}

interface Path {
  name: string;
  activity: Record<string, unknown>;
  button: RegExp;
  guide: string;
  /** What has to be on the page, and the element the hint is pinned to. */
  opens: string;
  next?: string;
  field?: string;
  /** The person decides what to do there: nothing is pinned. */
  decides?: true;
}

const PATHS: Path[] = [
  { name: 'a receipt to upload', activity: { activityType: 'ReceiptToRetrieve', action: 'UploadAlloggiatiProof', entityType: 'Booking', entityId: bookingId }, button: /Carica la ricevuta/, guide: 'receipt', opens: 'proof-upload-dialog', next: 'proof-upload-drop' },
  { name: 'guests to report', activity: { activityType: 'AlloggiatiDeadline', action: 'UploadAlloggiatiProof', entityType: 'Booking', entityId: bookingId, reason: 'deadline_overdue' }, button: /Comunica gli ospiti/, guide: 'alloggiati', opens: 'booking-alloggiati-card', next: 'alloggiati-edit-guests' },
  { name: 'the tourist tax of a municipality', activity: { activityType: 'MunicipalityTaxRateMissing', action: 'EnterMunicipalityTaxRate', entityType: 'Property', entityId: property.id }, button: /Inserisci l'imposta/, guide: 'taxRate', opens: 'property-tax-rate-dialog', field: 'tax-rate-rate' },
  { name: 'a receipt that does not add up', activity: { activityType: 'ReceiptToCheck', action: 'ReviewBooking', entityType: 'Booking', entityId: bookingId, reason: 'I numeri non coincidono: la ricevuta Alloggiati dice 1 schedina, CasaZen ne aspettava 2.' }, button: /Controlla la ricevuta/, guide: 'receiptCheck', opens: 'booking-alloggiati-card', decides: true },
  { name: 'an ISTAT month to check', activity: { activityType: 'IstatToCheck', action: 'CheckIstat', entityType: 'PropertyPeriod:2026-11', entityId: property.id, reason: 'La regione ha accettato solo una parte dei dati ISTAT di novembre 2026.' }, button: /Controlla il mese/, guide: 'istatCheck', opens: 'istat-month', decides: true },
];

for (const width of [1440, 390]) {
  for (const path of PATHS) {
    test(`the Cruscotto leads by hand to ${path.name}, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const today = todayInRome();
      await mockArrivalJourney(page);
      await mockNewScreens(page);
      await mockPlanner(page);
      await mockFeatureFlags(page, { ...NEW_SCREENS, dashboardPlanner: true });
      await page.route(/\/api\/me\/activities(\?|$)/, (route) => route.fulfill({ json: [
        { id: 'TEST-G1', propertyId: property.id, reason: null, dueAt: `${today}T21:00:00Z`, urgency: 'High', createdAt: `${today}T06:00:00Z`, ...path.activity },
      ] }));
      await page.route(/\/api\/compliance\/archive(\?|$)/, (route) => route.fulfill({ json: { items: [], total: 0, page: 1, pageSize: 25 } }));
      await page.route(/\/api\/compliance\/archive\/proofs\/coverage/, (route) => route.fulfill({ json: { day: today, stays: 1, properties: [{ propertyId: property.id, propertyName: property.name, stays: 1 }] } }));
      await page.route(/\/api\/properties\/[^/]+\/completeness/, (route) => route.fulfill({ json: { propertyId: property.id, complete: 0, total: 0, sections: [] } }));
      await page.route(/\/tourist-tax-rate(\?|$)/, (route) => route.fulfill({ json: { city: 'Comune di prova', rate: null, officialRateInForce: false } }));
      await page.goto(demoUrl('/app/short-rent', 'short-stay'));

      await page.getByTestId('home-work-item').getByRole('link', { name: path.button }).click();
      await expect(page).toHaveURL(new RegExp(`guide=${path.guide}`));
      await expect(page.getByTestId('guide-banner')).toHaveAttribute('data-state', 'found');
      const place = page.getByTestId(path.opens);
      await expect(place).toBeInViewport();
      if (path.next) await expect(page.getByTestId(path.next)).toHaveAttribute('data-guide-next', '');
      if (path.field) await expect(page.locator(`#${path.field}`)).toHaveAttribute('data-guide-next', '');
      const further = page.getByTestId('guide-further');
      if (!path.decides) await expect(page.getByTestId('guide-hint').or(further).filter({ visible: true })).toBeVisible();
      if (await further.isVisible() && !path.opens.endsWith('dialog')) await further.click();
      if (path.next && !path.opens.endsWith('dialog')) await expect(page.getByTestId('guide-hint')).toBeVisible();
      await page.screenshot({ path: SHOTS ? `${SHOTS}/${path.guide}-${width}.png` : test.info().outputPath(`${path.guide}-${width}.png`) });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}
