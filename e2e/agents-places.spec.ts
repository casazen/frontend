import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { mockAgentCreation, type CreateState } from './helpers/agents-create-mock';
import { bookingId, mockArrivalJourney, property } from './helpers/arrival-journey';
import { demoUrl } from './helpers/demo-profile';
import { CLEANING_FLOW, PRICE_RUN, RUNS } from '../src/test/agents-fixtures';
import type { AgentRunSummary } from '../src/types/agents.types';
import type { MessageHubThreadDetail } from '../src/types/message-hub.types';
import type { PropertyCleaningSetup } from '../src/types/property-cleaning.types';

const SHOTS = process.env.E2E_SHOT_DIR;
const REQUEST = 'cf000000-0000-4000-8000-0000000000a1';
const HERE: AgentRunSummary = { ...PRICE_RUN, subject: { type: 'booking', id: bookingId, label: `${property.name} · 27 dicembre` } };

const CLEANING: PropertyCleaningSetup = {
  propertyId: property.id, configured: true, cleanerKind: 'Supplier', supplierOrgId: 'supplier-anna', supplierName: 'Anna (TEST)', supplierIsTrusted: true, staffUserId: null,
  priceCents: 5500, currency: 'EUR', startTime: '11:00:00', effectiveStartTime: '11:00:00', durationMinutes: 120, effectiveDurationMinutes: 120, active: true, updatedAt: null,
};
const THREAD: MessageHubThreadDetail = {
  threadKey: 'b-guest', source: 'Direct', channel: 'Direct', kind: 'Reservation', state: 'Open', propertyId: property.id, propertyName: property.name, unassigned: false,
  guestName: 'Ospite di prova', unreadCount: 0, needsReply: false, anonymized: false, booking: null, hasEarlierMessages: false,
  allowedActions: { canReply: true, contactDetailsAllowed: true, attachmentsAllowed: true, autoReplyAllowed: true, reason: null },
  messages: [
    { id: 'message-1', direction: 'Inbound', origin: 'Guest', text: 'Possiamo arrivare alle 22?', sentAt: '2026-12-26T17:02:00Z', authorKind: 'Guest', authorName: 'Ospite di prova' },
    { id: 'message-2', direction: 'Outbound', origin: 'Assistant', text: 'Sì, trovate il codice della porta nella guida della casa.', sentAt: '2026-12-26T17:04:00Z', authorKind: 'Assistant', agent: { name: 'Ospiti', runId: PRICE_RUN.id } },
  ],
};

async function shot(page: Page, name: string, width: number) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const file = `${name}-${width}.png`;
  await page.screenshot({ path: SHOTS ? `${SHOTS}/${file}` : test.info().outputPath(file), fullPage: !(await page.getByRole('dialog').count()), animations: 'disabled' });
}

const ASSISTANT_WORDS = 'Chiedi a un fornitore\nPrenotazione: Casa Navigli (TEST), 28 dicembre 2026\nFornitore: Marco (TEST)\nLo ha chiesto un assistente collegato con l’account di Anna (TEST). Se dici di sì, CasaZen lo fa una volta sola.';

async function open(page: Page, width: number, path: string, changes: Partial<CreateState> & { flags?: Record<string, boolean> } = {}) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
  await mockArrivalJourney(page);
  const state = await mockAgentCreation(page, { runs: [HERE, ...RUNS.slice(1)], ...changes });
  await page.route(`**/api/service-requests/${REQUEST}`, (route) => route.fulfill({
    json: {
      id: REQUEST, orgId: 'demo-org', propertyId: property.id, propertyName: property.name, supplierOrgId: 'supplier-anna', supplierName: 'Anna (TEST)', supplierContact: { email: 'anna@example.com' },
      category: 'cleaning', urgency: 'Normal', status: 'Richiesto', chargeToGuest: false, bookingId, agentRunId: PRICE_RUN.id,
      createdAt: '2026-12-26T08:01:00Z', updatedAt: '2026-12-26T08:01:00Z', scheduledStart: '2026-12-27T10:00:00Z',
    },
  }));
  await page.route(/\/api\/approval-queue(\?|$)/, (route) => route.fulfill({
    json: [{
      id: 'approval-1', itemType: 'AgentAction', itemId: PRICE_RUN.question.id, contentText: 'Offerta di 95 € a Ospite di prova\n\nUna notte in più · Casa Navigli (TEST)', status: 'Pending',
      originAction: 'ResumeAgentRun', originActionStatus: 'Pending', source: 'flow', situationCode: 'amount.over_limit', createdAt: '2026-12-26T08:00:00Z', expiresAt: '2026-12-27T10:00:00Z', propertyId: property.id,
    }, {
      id: 'approval-2', itemType: 'AgentAction', itemId: 'request-1', contentText: ASSISTANT_WORDS, status: 'Pending',
      originAction: 'ResumeAgentRun', originActionStatus: 'Failed', originActionError: 'tool.out_of_scope', source: 'assistant', situationCode: null, createdAt: '2026-12-26T08:10:00Z', expiresAt: '2026-12-31T17:00:00Z', propertyId: property.id,
    }],
  }));
  await page.route(`**/api/properties/${property.id}/cleaning-setup`, (route) => route.fulfill({ json: CLEANING }));
  await page.route(/\/api\/messages\/threads\/b-guest(\?|$)/, (route) => route.fulfill({ json: THREAD }));
  await page.route(/\/api\/messages\/threads\/b-guest\/read$/, (route) => route.fulfill({ json: { threadKey: THREAD.threadKey, unreadCount: 0 } }));
  await page.goto(demoUrl(path, 'short-stay'));
  return state;
}

for (const width of [1440, 390]) {
  test(`a booking shows its flows and its history names who did what, at ${width}px`, async ({ page }) => {
    await open(page, width, `/app/short-rent/bookings/${bookingId}`);
    const flows = page.getByTestId('booking-flows');
    await expect(flows).toContainText('Sta aspettando la tua risposta');
    await flows.scrollIntoViewIfNeeded();
    await shot(page, 'prenotazione-flussi', width);
    await flows.getByRole('button', { name: 'Aggiungi un flusso' }).click();
    await expect(page.getByTestId('agent-builder')).toContainText('Che lavoro vuoi affidare?');
  });

  test(`the history of a booking, at ${width}px`, async ({ page }) => {
    await open(page, width, `/app/short-rent/bookings/${bookingId}?tab=history`);
    await expect(page.getByText('Richiesta mandata ad Anna')).toBeVisible();
    await expect(page.getByText('Agente Pulizie').first()).toBeVisible();
    await shot(page, 'prenotazione-storico', width);
  });

  test(`a request to a supplier says which agent made it, at ${width}px`, async ({ page }) => {
    const state = await open(page, width, `/app/short-rent/interventions/${REQUEST}`);
    const origin = page.getByTestId('request-origin');
    await expect(origin).toContainText('Agente Pulizie');
    await origin.scrollIntoViewIfNeeded();
    await shot(page, 'richiesta-fornitore', width);
    await page.getByTestId('request-take-over').click();
    await expect.poll(() => state.calls.at(-1)?.path).toBe(`runs/${PRICE_RUN.id}/take-over`);
  });

  test(`the queue to approve names the step of the flow and the request of an assistant, at ${width}px`, async ({ page }) => {
    await open(page, width, '/app/short-rent/approval-queue', { flags: { agentMcp: true } });
    const [step, request] = [page.locator('[data-item-id=approval-1]'), page.locator('[data-item-id=approval-2]')];
    await expect(step).toContainText(CLEANING_FLOW.name);
    await expect(request).toContainText('Richiesta di un assistente');
    await expect(request).toContainText('Non puoi farlo su questa casa.');
    await shot(page, 'da-approvare', width);
    await page.getByTestId('type-filter-AssistantRequest').click();
    await expect(step).toHaveCount(0);
    await expect(request).toBeVisible();
  });

  test(`the cleaning of a home names the flow that follows it, at ${width}px`, async ({ page }) => {
    await open(page, width, `/app/short-rent/properties/${property.id}?tab=activity`);
    const note = page.getByTestId('cleaning-flow');
    await expect(note).toContainText(CLEANING_FLOW.name);
    await note.scrollIntoViewIfNeeded();
    await shot(page, 'immobile-pulizie', width);
    await expect(note.getByRole('link', { name: 'Apri il flusso' })).toHaveAttribute('href', new RegExp(CLEANING_FLOW.id));
  });

  test(`a message says which agent wrote it, and the host can answer, at ${width}px`, async ({ page }) => {
    const state = await open(page, width, '/app/short-rent/messages/b-guest');
    await expect(page.getByText('Agente Ospiti')).toBeVisible();
    await shot(page, 'messaggi', width);
    await page.getByRole('button', { name: 'Rispondi tu da qui' }).click();
    await expect.poll(() => state.calls.at(-1)?.path).toBe(`runs/${PRICE_RUN.id}/take-over`);
  });

  test(`the settings of the AI lead to Agenti AI, at ${width}px`, async ({ page }) => {
    await open(page, width, '/app/short-rent/settings/ai');
    await expect(page.getByTestId('ai-agents-entry')).toBeVisible();
    await page.getByTestId('ai-agents-entry').scrollIntoViewIfNeeded();
    await shot(page, 'impostazioni-ai', width);
  });
}

test('the search finds a flow by its name', async ({ page }) => {
  await open(page, 1440, '/app/short-rent');
  await expect(page.getByTestId('today-agents')).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('biancheria');
  await expect(page.getByRole('option', { name: /Biancheria della settimana/ })).toBeVisible();
  await shot(page, 'ricerca', 1440);
});

test('with the engine off a booking has no flows and a request no origin', async ({ page }) => {
  await open(page, 1440, `/app/short-rent/interventions/${REQUEST}`, { flags: { agentEngine: false } });
  await expect(page.getByTestId('intervention-page')).toBeVisible();
  await expect(page.getByTestId('request-origin')).toHaveCount(0);
  await page.goto(demoUrl(`/app/short-rent/bookings/${bookingId}`, 'short-stay'));
  await expect(page.getByTestId('booking-stay-overview')).toBeVisible();
  await expect(page.getByTestId('booking-flows')).toHaveCount(0);
});
