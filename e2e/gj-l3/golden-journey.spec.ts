import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  accessToken,
  createStripeTestConnectedAccount,
  linkConnectedAccount,
  loadStack,
  loginAs,
  oracleFor,
  romeDay,
  sql,
  waitForMail,
  linkIn,
  type Oracle,
  type StackEnv,
} from './stack';
import { activateProperty, completeHostOnboarding, createProperty, PROPERTY } from './host-steps';
import { registerAndActivateSupplier } from './supplier-steps';
import { guestBooksStay, guestCompletesCheckIn, guestConfirmsEmail, type PaymentMode } from './guest-steps';

/**
 * Golden Journey L3 from the UI (FN-03, audit A6-04, A6-23, A6-24, A3-23).
 *
 * Four DISTINCT browser contexts against an ephemeral stack (real backend, throw-away PostgreSQL, mock IdP and mail,
 * see e2e/stack/): host, supplier (phone viewport: F1-F2) and anonymous guest.
 * Every action goes through the UI; the API is only an oracle for assertions (read-only, on behalf of the actor).
 * Dates are relative to today in Europe/Rome; accounts, slugs and emails are unique per run (no reuse, no cleanup).
 *
 * Two payment variants of the same journey:
 *  - "pay at the property" (D5): always runs; the host accepts the request.
 *  - Stripe test card: needs the CI secrets (STRIPE_TEST_*); without them it is SKIPPED with an explicit reason
 *    (and the workflow prints a warning), never silently passed.
 */

const SUPPLIER_PHONE_VIEWPORT = { width: 375, height: 812 };
const NIGHTS = 2;
const NIGHTLY_RATE = PROPERTY.nightlyRate;

const step = <T>(title: string, body: () => Promise<T>): Promise<T> => {
  console.log(`[gj-l3] ${new Date().toISOString()} ${title}`);
  return test.step(title, body);
};

type Actors = { admin: Page; host: Page; supplier: Page; guest: Page };

async function newActors(browser: Browser, errors5xx: string[]): Promise<{ actors: Actors; contexts: BrowserContext[] }> {
  const base = { ignoreHTTPSErrors: true, locale: 'it-IT', timezoneId: 'Europe/Rome' };
  const contexts = [
    await browser.newContext(base),
    await browser.newContext(base),
    await browser.newContext({ ...base, viewport: SUPPLIER_PHONE_VIEWPORT, isMobile: true, hasTouch: true }),
    await browser.newContext(base),
  ];
  const [admin, host, supplier, guest] = await Promise.all(contexts.map((c) => c.newPage()));
  for (const [name, page] of Object.entries({ admin, host, supplier, guest })) {
    page.setDefaultTimeout(30_000);
    page.on('response', (res) => {
      if (res.url().includes('/api/') && res.status() >= 500) errors5xx.push(`${name}: ${res.status()} ${res.url()}`);
    });
    await page.addInitScript(() => localStorage.setItem('casazen.locale', 'it'));
  }
  return { actors: { admin, host, supplier, guest }, contexts };
}

type Booking = { id: string; status: string; checkInDate: string; checkOutDate: string; totalPrice?: number; totalAmount?: number };
type ServiceRequest = { id: string; status: string };

async function runGoldenJourney(browser: Browser, stack: StackEnv, request: import('@playwright/test').APIRequestContext, payment: PaymentMode): Promise<void> {
  const run = Date.now().toString(36);
  const emails = { admin: `gj-admin-${run}@example.test`, host: `gj-host-${run}@example.test`, supplier: `gj-supplier-${run}@example.test` };
  const guest = { firstName: 'Giulia', lastName: 'Bianchi', email: `gj-guest-${run}@example.test`, phone: '+393331234567' };
  const supplierName = `Pulizie Rapide GJ ${run}`;
  const propertySlug = `casa-gj-${run}`;
  const checkIn = romeDay(0);
  const checkOut = romeDay(NIGHTS);
  const errors5xx: string[] = [];
  const { actors, contexts } = await newActors(browser, errors5xx);
  const { host, supplier, guest: guestPage } = actors;
  let hostApi!: Oracle;
  let supplierApi!: Oracle;
  const ids: Record<string, string> = {};

  try {
    await step('Supplier registers and activates the profile (phone viewport)', async () => {
      await registerAndActivateSupplier(supplier, stack, `${stack.feUrl}/register`, emails.supplier, supplierName);
      supplierApi = oracleFor(request, stack, await accessToken(supplier));
      const profile = await supplierApi.get<{ status: string; orgId: string }>('/supplier/profile');
      expect(profile.status, 'supplier profile is Active').toBe('Active');
      ids.supplierOrgId = profile.orgId;
    });

    await step('Host onboards, creates the property and completes the activation wizard (publication)', async () => {
      await loginAs(host, stack, emails.host);
      await completeHostOnboarding(host);
      hostApi = oracleFor(request, stack, await accessToken(host));
      ids.propertyId = await createProperty(host, propertySlug);
      await activateProperty(host, ids.propertyId);
      // The arrival can be registered only from the check-in time of the day (booking_arrival_too_early): with check-in
      // from midnight the journey passes at any hour of the run, not only in the afternoon in Rome.
      expect(sql(stack, `UPDATE "Properties" SET "CheckInFrom" = '00:00' WHERE "Id" = '${ids.propertyId}'`)).toBe('UPDATE 1');
      // The onboarding guard keeps a new host in the property wizard until the first property exists.
      // This journey deliberately verifies manual registration via the booking menu.
      await host.goto('/app/short-rent/bookings/flow');
      const manualArrival = host.getByTestId('booking-flow-arrival-Manual');
      await expect(manualArrival).toBeVisible({ timeout: 20_000 });
      if ((await manualArrival.getAttribute('aria-pressed')) !== 'true') {
        await manualArrival.click();
        const saved = host.waitForResponse((response) => response.url().endsWith('/settings/booking-flow') && response.request().method() === 'PUT');
        await host.getByTestId('sheet-save').click();
        expect((await saved).ok()).toBe(true);
      }
      await host.goto('/app/short-rent/settings/organization');
      await expect(host.locator('#org-slug')).not.toHaveValue('', { timeout: 20_000 });
      ids.orgSlug = await host.locator('#org-slug').inputValue();
    });

    await step('The host has a private supplier relationship before the supplier joins the marketplace', async () => {
      const me = await hostApi.get<{ orgId: string }>('/users/me');
      expect(stack.dbName).toBe(process.env.E2E_DB_NAME ?? `gj_l3_${stack.runId}`);
      for (const id of [me.orgId, ids.supplierOrgId, ids.propertyId]) expect(id).toMatch(/^[a-f0-9-]{36}$/i);
      expect(sql(stack, `INSERT INTO "TrustedSuppliers"
        ("Id","OrgId","SupplierOrgId","AssignedPropertyIds","Priority","VisibleInMarketplace","AutoAcceptEnabled","HostOrigin","CreatedAt")
        VALUES (gen_random_uuid(), '${me.orgId}', '${ids.supplierOrgId}', ARRAY['${ids.propertyId}'::uuid], 1, false, false, true, now())`))
        .toBe('INSERT 0 1');
    });

    await step('Platform admin publishes the supplier in the CasaZen marketplace', async () => {
      await loginAs(actors.admin, stack, emails.admin);
      await actors.admin.goto('/app/admin/suppliers');
      const search = actors.admin.getByLabel('Fornitori nel marketplace CasaZen');
      await search.fill(supplierName);
      await search.press('Enter');
      await actors.admin.getByRole('button', { name: 'Pubblica nel marketplace' }).click();
      await expect(actors.admin.getByRole('button', { name: 'Rimuovi dal marketplace' })).toBeVisible();
    });

    await step('Host payments are ready (Stripe Connect account linked)', async () => {
      const accountId =
        payment === 'card'
          ? await createStripeTestConnectedAccount(process.env.STRIPE_TEST_SECRET_KEY ?? '')
          : 'acct_e2e_onsite_only';
      linkConnectedAccount(stack, ids.orgSlug, accountId);
      await host.goto('/app/short-rent/vetrina');
      await expect(host.getByText('Pubblicata', { exact: true })).toBeVisible({ timeout: 20_000 });
      const publicProperty = await request.get(`${stack.apiUrl}/public/orgs/${ids.orgSlug}/properties`);
      expect(publicProperty.status(), 'public site lists the published property').toBe(200);
      expect(JSON.stringify(await publicProperty.json())).toContain(propertySlug);
    });

    await step(`Guest books ${NIGHTS} nights on the public site and pays (${payment})`, async () => {
      ids.bookingId = await guestBooksStay(guestPage, {
        orgSlug: ids.orgSlug,
        propertySlug,
        checkIn,
        checkOut,
        guest,
        payment,
        nights: NIGHTS,
        nightlyRate: NIGHTLY_RATE,
      });
    });

    if (payment === 'onsite') {
      await step('Guest confirms the email, the host accepts the request in the console', async () => {
        const mail = await waitForMail(request, stack, guest.email, /Conferma la tua richiesta/i);
        await guestConfirmsEmail(guestPage, linkIn(mail, '/book/'));
        await host.goto('/app/short-rent/bookings?chip=toConfirm');
        await expect(host.getByText(`${guest.firstName} ${guest.lastName}`).first()).toBeVisible({ timeout: 30_000 });
        await host.getByRole('button', { name: 'Accetta' }).click();
      });
    }

    await step('Booking is Confirmed with the requested dates and the expected total', async () => {
      await expect
        .poll(async () => (await hostApi.get<Booking>(`/bookings/${ids.bookingId}`)).status, {
          message: 'booking Confirmed',
          timeout: 60_000,
        })
        .toBe('Confirmed');
      const booking = await hostApi.get<Booking>(`/bookings/${ids.bookingId}`);
      expect(booking.checkInDate.slice(0, 10)).toBe(checkIn);
      expect(booking.checkOutDate.slice(0, 10)).toBe(checkOut);
      expect(booking.totalPrice ?? booking.totalAmount, 'total = nights x nightly rate').toBe(NIGHTS * NIGHTLY_RATE);
      await waitForMail(request, stack, guest.email, /Prenotazione confermata/i);
    });

    await step('Host sees the booking in the calendar and sends the check-in link; guest completes the check-in', async () => {
      await host.goto('/app/short-rent/bookings/calendar');
      await host.locator('#calendar-property').selectOption(ids.propertyId);
      await expect(host.getByText(`${guest.firstName} ${guest.lastName}`).first()).toBeVisible({ timeout: 20_000 });

      const resentAt = new Date().toISOString();
      await host.goto(`/app/short-rent/bookings/${ids.bookingId}`);
      await host.getByTestId('booking-tab-guest').click();
      await host.getByTestId('checkin-resend-button').click();
      const mail = await waitForMail(request, stack, guest.email, /check-in/i, resentAt);
      await guestCompletesCheckIn(guestPage, linkIn(mail, '/checkin/'));
      await expect
        .poll(async () => JSON.stringify(await hostApi.get(`/bookings/${ids.bookingId}/checkin-session`)), {
          message: 'check-in session completed by the guest',
          timeout: 30_000,
        })
        .toMatch(/Completed|Completato/i);
    });

    await step('Host registers the arrival (booking CheckedIn)', async () => {
      await host.goto(`/app/short-rent/bookings/${ids.bookingId}`);
      const registerArrival = host.getByTestId('open-register-arrival');
      await host.getByTestId('page-header-more').click();
      await registerArrival.click();
      await host.getByRole('dialog').getByTestId('register-arrival-submit').click();
      await expect
        .poll(async () => (await hostApi.get<Booking>(`/bookings/${ids.bookingId}`)).status, { timeout: 30_000 })
        .toBe('CheckedIn');
    });

    await step('Host asks the supplier for a cleaning of the stay', async () => {
      const stayPath = `/app/short-rent/bookings/${ids.bookingId}`;
      await host.goto(stayPath);
      await host.getByTestId('booking-request-cleaning').click();
      await expect(host.getByTestId('cleaning-brief')).toContainText(PROPERTY.name);
      const supplierOption = host.getByTestId(`request-supplier-${ids.supplierOrgId}`);
      const supplierChoice = host.locator('label').filter({ has: supplierOption });
      await expect(supplierChoice).toContainText(supplierName);
      await supplierChoice.click();
      await host.getByTestId('request-next').click();
      await expect(host.getByTestId('request-stay')).toHaveValue(ids.bookingId);
      await host.locator('label').filter({ has: host.getByTestId('request-service-custom') }).click();
      await expect(host.getByTestId('request-day')).toHaveValue(checkOut);
      await host.getByTestId('request-start-time').fill('10:00');
      await host.getByTestId('request-duration').selectOption('120');
      const notes = `Pulizia di fine soggiorno ${run}`;
      await host.getByTestId('request-notes').fill(notes);
      await host.getByTestId('request-next').click();
      await expect(host.getByTestId('request-wizard')).toHaveAttribute('data-step', 'review');
      await expect(host.getByTestId('request-wizard')).toContainText(notes);
      await host.getByTestId('request-finish').click();
      await expect(host.getByTestId('request-done')).toContainText(supplierName, { timeout: 20_000 });
      const requests = await hostApi.get<ServiceRequest[] | { items: ServiceRequest[] }>(
        `/service-requests?bookingId=${ids.bookingId}`,
      );
      const list = Array.isArray(requests) ? requests : requests.items;
      expect(list, 'one cleaning request for this stay and supplier').toHaveLength(1);
      expect(list[0]).toMatchObject({
        status: 'Richiesto', paymentMode: 'Manual', bookingId: ids.bookingId, supplierOrgId: ids.supplierOrgId, propertyId: ids.propertyId, category: 'cleaning',
      });
      ids.serviceRequestId = list[0].id;
      await expect(host.getByTestId('wizard-done-primary')).toHaveAttribute('href', `/app/short-rent/interventions/${ids.serviceRequestId}`);
      await host.getByTestId('wizard-done-secondary').click();
      await expect(host).toHaveURL(new RegExp(stayPath + '$'));
      await expect(host.getByTestId(`service-request-${ids.serviceRequestId}`)).toContainText(
        'In attesa che il fornitore accetti o rifiuti.',
        { timeout: 30_000 },
      );
    });

    await step('F1: supplier (phone) takes the request in charge from the inbox', async () => {
      await supplier.goto('/app/supplier/inbox');
      await expect(supplier.getByTestId('supplier-inbox-page')).toBeVisible({ timeout: 20_000 });
      await supplier.getByTestId(`take-${ids.serviceRequestId}`).locator('visible=true').click();
      await supplier.getByTestId('list-chip-programmate').click();
      await expect(supplier.getByTestId(`complete-${ids.serviceRequestId}`).locator('visible=true')).toBeVisible({ timeout: 15_000 });
      expect((await supplierApi.get<ServiceRequest>(`/service-requests/${ids.serviceRequestId}`)).status).toBe('PresoInCarico');
    });

    await step('F2: supplier completes; the host console shows Completato within 30 s', async () => {
      await host.goto(`/app/short-rent/bookings/${ids.bookingId}`);
      const complete = supplier.getByTestId(`complete-${ids.serviceRequestId}`).locator('visible=true');
      await complete.click();
      const dialog = supplier.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByTestId('completion-confirm')).toHaveCount(0);
      expect((await supplierApi.get<ServiceRequest>(`/service-requests/${ids.serviceRequestId}`)).status).toBe('PresoInCarico');

      // Advance the scheduled slot in the disposable stack without bypassing the real completion API.
      expect(ids.serviceRequestId).toMatch(/^[a-f0-9-]{36}$/i);
      expect(sql(stack, `UPDATE "ServiceRequests"
        SET "ScheduledStartUtc" = now() - interval '121 minutes', "ScheduledEndUtc" = now() - interval '1 minute'
        WHERE "Id" = '${ids.serviceRequestId}' AND "SupplierOrgId" = '${ids.supplierOrgId}'`)).toBe('UPDATE 1');
      await supplier.reload();
      await complete.click();
      await expect(dialog.getByTestId('completion-confirm')).toBeDisabled();
      await dialog.getByRole('textbox').fill('Pulizia di fine soggiorno e cambio biancheria completati');
      await dialog.getByTestId('completion-confirm').click();
      await expect(supplier.getByTestId(`complete-${ids.serviceRequestId}`)).toHaveCount(0, { timeout: 15_000 });
      await expect(async () => {
        await host.reload();
        await expect(host.getByText('Lavoro completato: segna pagato quando hai pagato il fornitore.')).toBeVisible({
          timeout: 4_000,
        });
      }).toPass({ timeout: 30_000, intervals: [1_000, 2_000, 3_000] });
    });

    await step('Host records settlement of the privately invited supplier', async () => {
      await host.getByTestId(`mark-paid-${ids.serviceRequestId}`).click();
      await host.getByTestId('mark-paid-checked').click();
      await host.getByTestId('mark-paid-confirm').click();
      await expect
        .poll(async () => (await hostApi.get<ServiceRequest>(`/service-requests/${ids.serviceRequestId}`)).status, {
          message: 'service request Pagato',
          timeout: 30_000,
        })
        .toBe('Pagato');
      expect((await hostApi.get<Booking>(`/bookings/${ids.bookingId}`)).status, 'stay still CheckedIn').toBe('CheckedIn');
    });

    await step('Host completes the check-out wizard; the compliance cockpit has nothing pending for the stay', async () => {
      await host.goto(`/app/short-rent/bookings/${ids.bookingId}/checkout`);
      await expect(host.getByTestId('checkout-wizard-page')).toBeVisible({ timeout: 20_000 });
      await host.getByTestId('checkout-confirm-departure').click();
      await host.getByTestId('checkout-step-next').click();
      await expect(host.getByTestId('checkout-step-panel-alloggiati')).toBeVisible({ timeout: 15_000 });
      await host.getByTestId('checkout-step-next').click();
      await host.getByTestId('checkout-cleaning-skip').click();
      await host.getByTestId('checkout-step-next').click();
      await host.getByTestId('checkout-tourist-tax-CollectedAtProperty').click();
      await host.getByTestId('checkout-step-next').click();
      await host.getByTestId('checkout-property-ready-yes').click();
      await host.getByTestId('checkout-complete-button').click();
      await expect(host.getByText(/Check-out completato/i)).toBeVisible({ timeout: 20_000 });
      await expect
        .poll(async () => (await hostApi.get<Booking>(`/bookings/${ids.bookingId}`)).status, { timeout: 30_000 })
        .toBe('CheckedOut');

      await host.goto('/app/short-rent');
      await expect(host.getByTestId('sr-home')).toBeVisible({ timeout: 20_000 });
      const summary = await hostApi.get<{
        checkoutsDue?: { items?: { id?: string }[] };
        turnoversPending?: { items?: { id?: string }[] };
      }>('/compliance/summary');
      expect((summary.checkoutsDue?.items ?? []).map((i) => i.id)).not.toContain(ids.bookingId);
      expect((summary.turnoversPending?.items ?? []).map((i) => i.id)).not.toContain(ids.bookingId);
    });

    expect(errors5xx, 'no API 5xx during the whole journey').toEqual([]);

    mkdirSync('e2e/.auth', { recursive: true });
    writeFileSync(
      'e2e/.auth/gj-seed.json',
      JSON.stringify({ ...ids, ...emails, guestEmail: guest.email, supplierName, payment, stack: stack.apiUrl }, null, 2),
    );
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
}

test.describe('Golden Journey L3 from the UI (admin, host, supplier, guest)', () => {
  test.setTimeout(10 * 60_000);

  test('pay at the property (D5): host publishes, guest books, supplier works, host pays', async ({ browser, request }) => {
    await runGoldenJourney(browser, loadStack(), request, 'onsite');
  });

  test('Stripe test card: guest pays online and the webhook confirms the booking', async ({ browser, request }) => {
    const stack = loadStack();
    test.skip(
      !stack.stripe || !process.env.STRIPE_TEST_SECRET_KEY,
      'SKIPPED: Stripe test keys (STRIPE_TEST_SECRET_KEY / _PUBLISHABLE_KEY / _WEBHOOK_SECRET) are not available in this run: the online-payment journey did NOT run.',
    );
    await runGoldenJourney(browser, stack, request, 'card');
  });
});
