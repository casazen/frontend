import { expect, test } from './test';
import { bookingId, guestName, mockArrivalJourney, property } from './helpers/arrival-journey';
import { demoUrl } from './helpers/demo-profile';
import { todayInRome } from '../src/lib/stay-dates';

test('opens the reminder and agency check-in actions after a failed email and keeps reporting details collapsed', async ({ page }) => {
  await page.setViewportSize({ width: 1560, height: 990 });
  await mockArrivalJourney(page);
  await page.route('**/api/bookings/*/checkin-session', route => route.fulfill({ json: {
    showCheckInFollowUp: true, status: 'InCompilazione', canIssueLink: true, emailStatus: 'Failed', emailError: 'rejected',
  } }));
  await page.route('**/api/public/features', route => route.fulfill({ json: {
    checkInFollowUp: true, checkInIdentityVerification: true, guestPortal: true,
  } }));
  await page.route('**/api/bookings/*/guest-portal', route => route.fulfill({ json: {
    url: 'https://guest.example.test/arrival', eligible: true,
  } }));
  const empty = { count: 0, items: [] };
  const today = todayInRome();
  await page.route('**/api/dashboard/today**', route => route.fulfill({ json: {
    today, arrivals: empty, departures: empty, approvals: empty, services: empty,
    todo: { count: 1, items: [{ action: 'CompleteGuestCheckIn', label: guestName, dueAt: today + 'T09:00:00Z',
      bookingId, propertyId: property.id, propertyName: property.name,
      missing: [{ code: 'guest_identity_pending_at_arrival', field: 'identity' }], priority: 1, serviceRequestId: null }] },
  } }));
  await page.route('**/api/bookings/*/checkin-wizard', route => route.fulfill({ json: {
    guests: [], booking: { declaredGuests: 2 }, issues: [{ code: 'guest_field_required', field: 'guests', blocking: true }],
  } }));
  await page.goto(demoUrl('/app/short-rent', 'short-stay'));
  await expect(page.getByTestId('home-todo').locator('details').filter({ hasText: 'Arrivi' })).toHaveJSProperty('open', true);
  await expect(page.getByRole('heading', { name: 'Identità da verificare' })).toBeVisible();
  await expect(page.getByTestId('home-todo').getByText('L’ospite deve ancora verificare l’identità', { exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('dashboard.png') });
  await page.getByRole('link', { name: 'Gestisci identità e accesso' }).click();
  await expect(page).toHaveURL(/[?&]focus=arrival/);
  await expect(page.getByTestId('booking-arrival-actions').locator('[data-guide-next]')).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Sollecito e verifica dell’identità' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Chat CasaZen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sollecita via email' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Completa il check-in dall’agenzia' })).toBeVisible();
  await expect(page.getByTestId('booking-alloggiati-card')).toBeHidden();
  await expect(page.getByRole('link', { name: 'Completa i dati manualmente' })).toHaveAttribute(
    'href', `/app/short-rent/bookings/${bookingId}/check-in?return=documents`,
  );
  await page.screenshot({ path: test.info().outputPath('booking.png') });
  await page.getByText('Dettagli del check-in e adempimenti', { exact: true }).click();
  await expect(page.getByTestId('booking-alloggiati-card')).toBeVisible();
});

test('offers the identity reminder and available access code after the form was submitted', async ({ page }) => {
  await mockArrivalJourney(page);
  await page.route('**/api/public/features', route => route.fulfill({ json: {
    checkInFollowUp: true, checkInIdentityVerification: true, guestPortal: true,
  } }));
  await page.route('**/api/bookings/*/checkin-session', route => route.fulfill({ json: {
    status: 'Completo', showCheckInFollowUp: true, identityAction: 'guest', arrivalCodeAvailable: true,
  } }));
  await page.route('**/api/bookings/*/checkin-wizard', route => route.fulfill({ json: {
    guests: [], booking: { declaredGuests: 2 }, issues: [],
  } }));
  await page.route('**/api/bookings/*/access-code', route => route.fulfill({ json: { code: '8426' } }));

  await page.goto(demoUrl('/app/short-rent/bookings/' + bookingId + '?tab=guest&focus=arrival', 'short-stay'));
  await page.route('**/api/verification/*/request-photo', route => route.fulfill({ status: 204 }));
  const reminder = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith(`/verification/${bookingId}/request-photo`));
  await page.getByRole('button', { name: 'Sollecita la verifica' }).click();
  await reminder;
  await expect(page.getByRole('button', { name: 'Conferma la verifica' })).toBeDisabled();
  await expect(page.getByText('8426', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Mostra il codice' }).click();
  await expect(page.getByText('8426', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Apri il check-in guidato' })).toHaveCount(0);
});

test('opens just the selected review from Arrivals and returns to the complete queue', async ({ page }) => {
  await mockArrivalJourney(page);
  await page.route('**/api/public/features', route => route.fulfill({ json: {
    checkInFollowUp: true, checkInIdentityVerification: true,
  } }));
  const today = todayInRome();
  const review = {
    bookingId, guestName, propertyId: property.id, propertyName: property.name,
    checkInDate: today, checkOutDate: today, raisedAt: today + 'T09:00:00Z', biometricAttempts: 1,
  };
  await page.route('**/api/verification/pending', route => route.fulfill({ json: [
    { ...review, guestName: 'Altro ospite', bookingId: 'other' }, review,
  ] }));
  await page.goto(demoUrl('/app/short-rent', 'short-stay'));
  const tasks = page.getByTestId('home-todo');
  await expect(tasks.locator('details').filter({ hasText: 'Arrivi' })).toHaveJSProperty('open', true);
  await tasks.getByRole('listitem').filter({ hasText: guestName }).getByRole('link', { name: 'Apri la verifica' }).click();
  await expect(page).toHaveURL(new RegExp('/verifications[?]booking=' + bookingId));
  await expect(page.getByTestId('verification-item')).toHaveCount(1);
  await expect(page.getByTestId('verification-item')).toContainText(guestName);
  await expect(page.getByTestId('verification-decide')).toBeVisible();
  await page.getByRole('button', { name: 'Mostra tutte le verifiche' }).click();
  await expect(page.getByTestId('verification-item')).toHaveCount(2);

  await page.route('**/api/bookings/*/checkin-session', route => route.fulfill({ json: {
    status: 'Completo', showCheckInFollowUp: true, identityAction: 'operator',
  } }));
  await page.goto(demoUrl('/app/short-rent/bookings/' + bookingId + '?tab=guest&focus=arrival', 'short-stay'));
  await expect(page).toHaveURL(new RegExp('/verifications[?]booking=' + bookingId));
  await expect(page.getByTestId('verification-item')).toContainText(guestName);
});

test('opens manual release from the full list and requires explicit identity confirmation', async ({ page }) => {
  await mockArrivalJourney(page);
  await page.route('**/api/public/features', route => route.fulfill({ json: {
    checkInFollowUp: true, checkInIdentityVerification: true,
  } }));
  await page.route('**/api/me/activities*', route => route.fulfill({ json: [{
    id: 'todo-1', activityType: 'CheckInPending', action: 'StartCheckIn', entityType: 'Booking',
    entityId: bookingId, propertyId: property.id, urgency: 'Medium', reason: 'guest_data_missing',
    dueAt: null, createdAt: todayInRome() + 'T09:00:00Z',
  }] }));
  await page.route('**/api/bookings/*/checkin-session', route => route.fulfill({ json: {
    status: 'InCompilazione', showCheckInFollowUp: true, identityAction: 'guest',
  } }));
  await page.route('**/api/bookings/*/checkin-wizard', route => route.fulfill({ json: {
    guests: [], booking: { declaredGuests: 2 }, issues: [],
  } }));
  await page.route('**/api/bookings/*/checkin/manual-release', route => route.fulfill({ status: 202 }));
  await page.goto(demoUrl('/app/short-rent/activities', 'short-stay'));
  await page.getByRole('link', { name: 'Gestisci identità e accesso' }).click();
  const release = page.getByRole('button', { name: 'Conferma e sblocca il codice' });
  await expect(release).toBeDisabled();
  await page.getByRole('checkbox', { name: /Confermo di aver verificato/ }).check();
  const sent = page.waitForRequest(request => request.url().endsWith('/bookings/' + bookingId + '/checkin/manual-release'));
  await release.click();
  expect((await sent).postDataJSON()).toEqual({ identityChecked: true });
  await expect(page.getByRole('button', { name: 'Mostra il codice' })).toBeVisible();
});

test('shows the classic check-in outside the follow-up window', async ({ page }) => {
  await mockArrivalJourney(page);
  await page.route('**/api/public/features', route => route.fulfill({ json: { checkInFollowUp: true } }));
  await page.route('**/api/bookings/*/checkin-session', route => route.fulfill({ json: {
    status: 'InCompilazione', emailStatus: 'Queued', showCheckInFollowUp: false,
  } }));
  await page.goto(demoUrl('/app/short-rent/bookings/' + bookingId + '?tab=guest', 'short-stay'));
  await expect(page.getByTestId('booking-alloggiati-card')).toBeVisible();
  await expect(page.getByText('Contatto manuale', { exact: true })).toHaveCount(0);
});
