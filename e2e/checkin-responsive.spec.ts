import { expect, test } from './test';

const stay = {
  completed: false,
  status: 'InCompilazione',
  language: 'it',
  propertyName: 'Casa sul Lago',
  checkInDate: '2027-03-10',
  checkOutDate: '2027-03-12',
  declaredGuests: 1,
  guests: [{ type: 'SingleGuest', firstName: 'Alba', lastName: 'Rossi' }],
};

for (const viewport of [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`document selection and guest details at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const token = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef';
    const portalApi = `**/api/public/guest-portal/${token}`;
    await page.route(portalApi, route => route.fulfill({ json: {
      stay: {
        propertyName: stay.propertyName, checkIn: stay.checkInDate, checkOut: stay.checkOutDate,
        bookingCode: 'TEST', guests: 1, status: 'confirmed', isDirect: true,
      },
      branding: { name: stay.propertyName, primaryColor: '#146aa5' },
      language: 'it', checkInCompleted: false,
    } }));
    await page.route(portalApi + '/stay*', route => route.fulfill({ json: { checkInAvailable: true, guide: {} } }));
    await page.route(portalApi + '/host-extras?*', route => route.fulfill({ json: { offers: [], orders: [] } }));
    let finishLoading!: () => void;
    const loading = new Promise<void>(resolve => { finishLoading = resolve; });
    await page.route(`**/api/public/checkin/stay_${token}`, async route => {
      await loading;
      await route.fulfill({ json: stay });
    });
    await page.goto(`/s/${token}?page=checkin&lang=it`);

    const waiting = page.getByRole('dialog', { name: 'Caricamento check-in...' });
    try {
      await expect(waiting).toBeVisible();
      const panel = await waiting.boundingBox();
      expect(panel!.x).toBeGreaterThan(0);
      expect(panel!.x + panel!.width).toBeLessThan(viewport.width);
      await page.keyboard.press('Escape');
      await expect(waiting).toBeFocused();
    } finally {
      finishLoading();
    }
    await expect(waiting).toBeHidden();
    const passport = page.getByTestId('checkin-scan-type-Passport');
    await expect(passport).toBeVisible();
    const handoff = page.getByTestId('checkin-continue-on-phone');
    await expect(handoff.getByRole('img', { name: 'Codice QR per aprire questo check-in sul telefono' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    const currentStep = page.locator('li[aria-current="step"]');
    if (viewport.width >= 1000) {
      await expect(currentStep).toBeVisible();
      const card = page.getByTestId('checkin-page').locator('[data-ui-card]').first();
      expect((await card.boundingBox())?.width).toBeGreaterThan(650);
    } else {
      await expect(currentStep).toBeHidden();
      const links = page.getByRole('navigation').getByRole('link');
      await expect(links).toHaveCount(5);
      await expect(links.filter({ hasText: 'Guida della casa' }).locator('.stay-nav-short')).toHaveText('Guida');
      const positions = await links.evaluateAll(items => items.map(item => {
        const icon = item.querySelector('svg')!.getBoundingClientRect();
        const label = item.querySelector('span:not(.stay-nav-full)')!;
        const bounds = label.getBoundingClientRect();
        return { iconTop: icon.top, width: icon.width, height: icon.height, labelTop: bounds.top,
          lines: bounds.height / parseFloat(getComputedStyle(label).lineHeight) };
      }));
      for (const position of positions) {
        expect(position.iconTop).toBe(positions[0].iconTop);
        expect(position.labelTop).toBe(positions[0].labelTop);
        expect(position.width).toBe(22);
        expect(position.height).toBe(22);
        expect(position.lines).toBeCloseTo(1);
      }
      expect((await passport.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }

    await page.getByTestId('checkin-enter-manually').click();
    await expect(page.getByRole('heading', { name: 'Controlla i dati degli ospiti' })).toBeVisible();
    await expect(page.locator('#guest-0-firstName')).toHaveValue('Alba');
    await page.getByRole('button', { name: 'Conferma i dati e continua' }).click();
    const firstInvalid = page.locator('form [aria-invalid="true"]').first();
    const jump = page.getByRole('button', { name: 'Vai al primo campo da correggere' });
    await expect(jump).toBeVisible();
    await jump.click();
    await expect(firstInvalid).toBeFocused();
    const citizenship = page.locator('#guest-0-citizenship');
    await expect(citizenship).toHaveAttribute('aria-invalid', 'true');
    await citizenship.fill('Italia');
    await expect(citizenship).toHaveAttribute('aria-invalid', 'false');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('the document step offers no code to continue on a phone', async ({ page }) => {
    const token = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef';
    await page.route(`**/api/public/checkin/${token}`, route => route.fulfill({ json: stay }));
    await page.goto(`/checkin/${token}`);

    await expect(page.getByTestId('checkin-scan-type-Passport')).toBeVisible();
    await expect(page.getByTestId('checkin-continue-on-phone')).toHaveCount(0);
  });
});
