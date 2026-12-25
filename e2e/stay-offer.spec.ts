import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { expectNoAxeViolations, expectNothingSticksOut, untilStill } from './helpers/ui-checks';

const SHOTS = process.env.E2E_SHOT_DIR;
const OFFER_BOOKING = 'cf000000-0000-4000-8000-000000000011';
const PORTAL = `/s/${'A'.repeat(32)}`;
const TOUR = 'demoProfile=short-stay&demoTour=1';

async function shot(page: Page, name: string, width: number) {
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(0, 0);
  await untilStill(page);
  const file = `stay-offer-${name}-${width}.png`;
  await page.screenshot({ path: SHOTS ? `${SHOTS}/${file}` : test.info().outputPath(file), fullPage: !(await page.getByRole('dialog').count()), animations: 'disabled' });
}

const size = (page: Page, width: number) => page.setViewportSize({ width, height: width === 390 ? 844 : 960 });

const dayFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

interface PortalOptions { redesign: boolean; isDirect?: boolean; answer?: 'ok' | 'offline' | 'ended' }

/** The portal of one stay with an offer waiting: what the guest answers changes what the next reading says. */
async function portal(page: Page, { redesign, isDirect = true, answer = 'ok' }: PortalOptions) {
  const [arrival, departure, later] = [dayFromNow(5), dayFromNow(8), dayFromNow(9)];
  const offer = {
    id: 'offer-1', arrival, departure: later, adults: 2, children: 0, previousTotal: 540, newTotal: 720, currency: 'EUR',
    expiresAt: new Date(Date.now() + 20 * 3_600_000).toISOString(),
  };
  const closed = (status: string) => ({ id: offer.id, status, closedAt: new Date().toISOString(), checkIn: arrival, checkOut: later, total: 720, currency: 'EUR' });
  const change = { ...offer, createdAt: new Date().toISOString(), approvedAt: new Date().toISOString(), rejectedAt: null };
  let outcome: 'accepted' | 'declined' | 'withdrawn' | null = null;
  const asked: string[] = [];
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/public/features')) return route.fulfill({ json: { guestPortal: true, guestPortalRedesign: redesign, agentEngine: true } });
    if (!path.includes('/public/guest-portal/')) return route.fulfill({ status: 404, json: { status: 404 } });
    if (path.includes('/stay-change/offer/')) {
      asked.push(path.split('/').at(-1)!);
      if (answer === 'offline') return route.fulfill({ status: 503, json: { status: 503 } });
      outcome = answer === 'ended' ? 'withdrawn' : path.endsWith('/accept') ? 'accepted' : 'declined';
      return answer === 'ended' ? route.fulfill({ status: 409, json: { status: 409, code: 'guest_stay_offer_ended' } })
        : outcome === 'accepted' ? route.fulfill({ json: { applied: true, change } }) : route.fulfill({ status: 204 });
    }
    if (path.endsWith('/stay-change')) {
      return route.fulfill({ json: {
        canRequest: true, adults: 2, children: 0, latest: outcome === 'accepted' ? change : null, offer: outcome ? null : offer, lastOffer: outcome && closed(outcome),
      } });
    }
    if (path.endsWith('/stay')) {
      return route.fulfill({ json: { guide: {}, address: null, houseRules: '', arrivalTime: null, checkInAvailable: true, canEditArrival: true, bookingChannel: isDirect ? null : 'Airbnb', chatOpen: true } });
    }
    if (path.endsWith('/payments')) return route.fulfill({ json: { amount: 0, total: 540, currency: 'EUR', canPay: false } });
    if (path.endsWith('/host-extras')) return route.fulfill({ json: { offers: [], orders: [] } });
    if (/\/guest-portal\/A{32}$/.test(path)) {
      return route.fulfill({ json: {
        branding: { name: 'Villa Glicine (TEST)', logoUrl: null, primaryColor: '#1F3A3D' }, language: 'it', checkInCompleted: false, features: {}, photos: [], sections: [], nextStep: null,
        welcome: { guestFirstName: 'Greta', checkInFrom: '15:00', checkOutBy: '10:00' },
        stay: { propertyName: 'Villa Glicine (TEST)', city: 'Varenna', checkIn: arrival, checkOut: outcome === 'accepted' ? later : departure, bookingCode: 'TEST-00002', guests: 2, status: 'confirmed', isDirect, isOta: !isDirect },
      } });
    }
    return route.fulfill({ status: 404, json: { status: 404 } });
  });
  return asked;
}

for (const width of [1440, 390]) {
  for (const redesign of [true, false]) {
    const look = redesign ? 'nuovo' : 'attuale';

    test(`the guest finds the offer at once and accepts it, ${look} portal at ${width}px`, async ({ page }) => {
      await size(page, width);
      const asked = await portal(page, { redesign });
      await page.goto(`${PORTAL}?lang=it`);
      const way = redesign ? page.getByTestId('guest-checklist-offer').getByRole('link') : page.getByTestId('stay-offer-link');
      await expect(way).toBeVisible();
      await untilStill(page);
      await expectNothingSticksOut(page, 'home');
      await expectNoAxeViolations(page, { include: 'main' });
      await shot(page, `casa-${look}`, width);

      await way.click();
      const card = page.getByTestId('stay-offer');
      await expect(card.getByRole('heading', { name: 'Vuoi restare una notte in più?' })).toBeVisible();
      await expectNothingSticksOut(page, 'offer');
      await expectNoAxeViolations(page, { include: 'main' });
      for (const name of ['Accetta', 'Rifiuta']) expect((await card.getByRole('button', { name }).boundingBox())!.height, name).toBeGreaterThanOrEqual(44);
      await shot(page, `offerta-${look}`, width);

      await card.getByRole('button', { name: 'Accetta' }).click();
      const outcome = page.getByTestId('stay-offer-outcome');
      await expect(outcome.getByRole('heading', { name: 'Fatto, il soggiorno è cambiato' })).toBeFocused();
      await expect(outcome.getByRole('link', { name: 'Paga la differenza' })).toHaveAttribute('href', /page=payments/);
      await expect(page.getByText('Modifica approvata')).toHaveCount(0);
      expect(asked).toEqual(['accept']);
      await expectNoAxeViolations(page, { include: 'main' });
      await shot(page, `accettata-${look}`, width);
    });
  }

  test(`the guest declines, and reads what happened when the answer does not go through, at ${width}px`, async ({ page }) => {
    await size(page, width);
    await portal(page, { redesign: true, answer: 'offline' });
    await page.goto(`${PORTAL}?lang=it&page=details`);
    const card = page.getByTestId('stay-offer');
    await card.getByRole('button', { name: 'Accetta' }).click();
    await expect(card.getByRole('alert')).toContainText('La proposta vale ancora');
    await expectNoAxeViolations(page, { include: 'main' });
    await shot(page, 'errore', width);

    await page.unrouteAll();
    await portal(page, { redesign: true, answer: 'ended' });
    await card.getByRole('button', { name: 'Accetta' }).click();
    await expect(page.getByRole('heading', { name: 'La proposta è stata ritirata' })).toBeVisible();
    await shot(page, 'ritirata-ospite', width);

    await page.unrouteAll();
    await portal(page, { redesign: true });
    await page.reload();
    await card.getByRole('button', { name: 'Rifiuta' }).click();
    await expect(page.getByTestId('stay-offer-outcome')).toContainText('Non cambia niente');
    await shot(page, 'rifiutata', width);
  });

  test(`a stay booked elsewhere is changed there, at ${width}px`, async ({ page }) => {
    await size(page, width);
    await portal(page, { redesign: true, isDirect: false });
    await page.goto(`${PORTAL}?lang=it`);
    await expect(page.getByTestId('guest-checklist-checkin')).toBeVisible();
    await expect(page.getByTestId('guest-checklist-offer')).toHaveCount(0);
    await page.goto(`${PORTAL}?lang=it&page=details`);
    await expect(page.getByText('Per modificare o cancellare, usa il canale su cui hai prenotato.')).toBeVisible();
    await expect(page.getByTestId('stay-offer')).toHaveCount(0);
    await shot(page, 'portale-esterno', width);
  });

  test(`the host reads the offer and takes it back, at ${width}px`, async ({ page }) => {
    await size(page, width);
    await page.goto(`/app/short-rent/bookings/${OFFER_BOOKING}?tab=portal&${TOUR}`);
    const card = page.getByTestId('booking-stay-offer');
    await expect(card).toContainText('Aspetta l’ospite');
    await page.getByTestId('agent-nudge-notice').getByRole('button', { name: 'Ho capito' }).click();
    await expectNothingSticksOut(page, 'offer of the host');
    await expectNoAxeViolations(page, { include: 'main' });
    await shot(page, 'host', width);

    const withdraw = card.getByRole('button', { name: 'Ritira l’offerta' });
    await withdraw.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Ritirare l’offerta?');
    await untilStill(page);
    await expectNoAxeViolations(page, { include: '[role=dialog]' });
    await shot(page, 'conferma', width);
    await page.keyboard.press('Escape');
    await expect(withdraw).toBeFocused();
    await withdraw.click();
    await dialog.getByRole('button', { name: 'Ritira l’offerta' }).click();

    const outcome = page.getByTestId('booking-stay-offer-outcome');
    await expect(outcome).toContainText('L’offerta è stata ritirata. La prenotazione non è cambiata.');
    await expect(outcome.getByRole('heading', { name: 'Offerta all’ospite' })).toBeFocused();
    await expectNothingSticksOut(page, 'outcome for the host');
    await expectNoAxeViolations(page, { include: 'main' });
    await shot(page, 'esito-host', width);
  });

  test(`the notice of an accepted offer opens the booking already changed, at ${width}px`, async ({ page }) => {
    await size(page, width);
    await page.goto(`/app/short-rent/bookings?chip=all&${TOUR}`);
    await page.getByTestId('notification-bell').click();
    await page.getByTestId('notification-row').filter({ hasText: 'Un ospite ha accettato la tua offerta: la prenotazione è già aggiornata.' }).click();
    const outcome = page.getByTestId('booking-stay-offer-outcome');
    await expect(outcome).toContainText('L’ospite ha accettato: la prenotazione è già aggiornata.');
    await expectNoAxeViolations(page, { include: 'main' });
    await shot(page, 'accettata-host', width);
  });

  test(`the bookings found go in one file, at ${width}px`, async ({ page }) => {
    await size(page, width);
    await page.goto(`/app/short-rent/bookings?chip=all&${TOUR}`);
    await page.getByTestId('list-filters-button').click();
    const all = page.getByTestId('list-filters-panel').getByRole('button', { name: 'Esporta 3 righe (CSV)' });
    await expect(all).toBeVisible();
    await expect(page.getByRole('button', { name: /Esporta questa pagina/ })).toHaveCount(0);
    await shot(page, 'filtri', width);
    const download = page.waitForEvent('download');
    await all.click();
    expect((await download).suggestedFilename()).toMatch(/^prenotazioni-\d{4}-\d{2}-\d{2}\.csv$/);
    await expect(page.getByText('File pronto: lo trovi tra i download.')).toBeVisible();
    await expect(page.getByTestId('bookings-export-notice')).toHaveCount(0);
  });
}
