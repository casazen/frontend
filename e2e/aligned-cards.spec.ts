import { mockAdminOverview } from './helpers/admin-overview';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { mockAdminWorkspaces, workspace } from './helpers/admin-workspace-mock';
import { demoUrl } from './helpers/demo-profile';
import { pinE2eLocale } from './helpers/locale';
import { mockBillingSubscription, mockCurrentUserWithOrg, mockEntitlement } from './helpers/org-api-mock';
import { mockPropertiesApi } from './helpers/properties-api-mock';
import { mockServiceCategoriesApi } from './helpers/service-categories-mock';
import { buildCreatedProperty } from './fixtures/properties.fixtures';
import type { PublicPropertyDto } from '../src/types';
import type { PublicStayCard, PublicStaysResult } from '../src/types/public-stays.types';

type Edge = 'top' | 'bottom' | 'left' | 'right';

async function edges(elements: Locator[], edge: Edge): Promise<number[]> {
  return Promise.all(
    elements.map(async (element) => {
      const box = await element.boundingBox();
      if (!box) throw new Error(`no box for ${String(element)}`);
      if (edge === 'left') return box.x;
      if (edge === 'right') return box.x + box.width;
      return edge === 'top' ? box.y : box.y + box.height;
    }),
  );
}

async function linesOf(element: Locator): Promise<number> {
  return element.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return new Set(Array.from(range.getClientRects(), (rect) => Math.round(rect.top))).size;
  });
}

async function setText(element: Locator, text: string): Promise<void> {
  await element.evaluate((node, value) => {
    node.textContent = value;
  }, text);
}

async function expectAligned(elements: Locator[], what: string, edge: Edge = 'top'): Promise<void> {
  expect(elements.length, `${what}: at least two cards to compare`).toBeGreaterThan(1);
  const values = await edges(elements, edge);
  expect(Math.max(...values) - Math.min(...values), `${what} (${edge}) at ${values.map((v) => v.toFixed(1)).join(', ')}`).toBeLessThanOrEqual(1);
}

test.describe('Aligned cards', () => {
  test.beforeEach(async ({ page }) => {
    await pinE2eLocale(page, 'it');
    await page.addInitScript(() => localStorage.setItem('casazen_cookie_consent', 'rejected'));
  });

  test.describe('Onboarding: profile choices', () => {
    for (const width of [1060, 1900]) {
      test(`profile rows are aligned and accessible at ${width} px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(demoUrl('/onboarding', 'onboarding'));
        const cards = page.getByTestId(/^signup-profile-/);
        await expect(cards).toHaveCount(3);
        const rows = await cards.all();
        await expectAligned(rows, 'profile choices', 'left');
        await expectAligned(rows, 'profile choices', 'right');
        const tops = await edges(rows, 'top');
        const bottoms = await edges(rows, 'bottom');
        for (const [i, row] of rows.entries()) {
          await expect(row).toHaveRole('button');
          await expect(row).toHaveAccessibleName(/\S/);
          expect(bottoms[i] - tops[i]).toBeGreaterThanOrEqual(44);
          if (i > 0) expect(tops[i]).toBeGreaterThanOrEqual(bottoms[i - 1]);
        }
      });
    }
  });

  test.describe('Public property cards', () => {
    const base = {
      slug: null,
      postalCode: '00153',
      bedrooms: 2,
      bathrooms: 1,
      maxGuests: 4,
      nightlyRate: 165,
      cleaningFee: 55,
      amenities: ['Wifi'],
      photoUrls: [],
      timezone: 'Europe/Rome',
    };

    // Three cards of a row that differ the way real ones do: a name on three lines or on one, a description of two lines, of
    // one or none, a CIN or none, facts that wrap or fit.
    const properties: PublicPropertyDto[] = [
      {
        ...base,
        id: '00000000-0000-4000-8000-000000000001',
        name: 'Attico panoramico con terrazza privata sul centro storico di Roma e sui Fori Imperiali',
        description: 'Un attico luminoso con una grande terrazza che guarda i tetti di Roma. Due camere, cucina completa, aria condizionata.',
        city: 'Roma',
        cinCode: 'IT058091C27G5FFZDZ',
        cinStatus: 'Valid',
      },
      {
        ...base,
        id: '00000000-0000-4000-8000-000000000002',
        name: 'Loft Duomo',
        description: 'Loft a due passi dal Duomo.',
        city: 'Milano',
        postalCode: '20121',
        cinCode: null,
        cinStatus: 'Missing',
      },
      {
        ...base,
        id: '00000000-0000-4000-8000-000000000003',
        name: 'Casa vacanze sul lago di Como con giardino',
        description: '',
        city: 'Como',
        postalCode: '22100',
        bedrooms: 3,
        bathrooms: 2,
        maxGuests: 6,
        nightlyRate: 240,
        cinCode: 'IT013075C2LKXQ4ZUB',
        cinStatus: 'Valid',
      },
    ];

    function stayCards(): PublicStayCard[] {
      return properties.map((property) => ({
        id: property.id,
        slug: null,
        name: property.name,
        comune: property.city,
        latitude: 41.9,
        longitude: 12.5,
        photos: [],
        bedrooms: property.bedrooms,
        bathrooms: property.bathrooms,
        maxGuests: property.maxGuests,
        amenities: [],
        tags: [],
        availability: { available: true },
        price: { currency: 'EUR', perNightCents: property.nightlyRate * 100 },
      }));
    }

    function staysResult(): PublicStaysResult {
      const items = stayCards();
      return {
        currency: 'EUR',
        adults: 2,
        children: 0,
        pets: false,
        totalCount: items.length,
        availableCount: items.length,
        page: 1,
        pageSize: 50,
        items,
        alternatives: [],
        unsupportedFilters: [],
        generatedAt: new Date().toISOString(),
      };
    }

    test('three stay totals fit a narrow search with photos, amenities and prices', async ({ page }) => {
      const result = staysResult();
      result.items = result.items.map((item, index) => ({
        ...item,
        name: ['Casa Aurora', 'Loft Portici', 'Casa Luna'][index],
        comune: 'Bologna',
        zone: ['Centro storico', 'Santo Stefano', 'Saragozza'][index],
        areaSqm: [78, 48, 82][index],
        photos: ['https://photos.example.test/bedroom.jpg'],
        amenities: ['WiFi', 'AirConditioning', 'Kitchen'],
        tags: ['pet', 'centro'],
        hostName: 'CasaZen Demo',
        orgSlug: 'demo',
        price: { ...item.price, totalCents: [40000, 34000, 44000][index], includesTouristTax: 'notIncluded' },
      }));
      await page.route('**/api/public/stays/destinations**', route => route.fulfill({ json: [] }));
      await page.route('**/api/public/stays/calendar**', route => route.fulfill({ json: { from: '2030-04-01', to: '2030-05-01', today: '2030-04-01', days: [] } }));
      await page.route('https://photos.example.test/**', route => route.fulfill({ path: 'public/service-covers/bedroom.jpg' }));
      await page.route('**/api/public/stays?**', route => route.fulfill({
        json: { ...result, checkIn: '2030-04-16', checkOut: '2030-04-18', nights: 2 },
      }));
      await page.setViewportSize({ width: 320, height: 790 });
      await page.goto('/search?where=bologna&checkin=2030-04-16&checkout=2030-04-18&guests=2');
      const prices = page.getByTestId('house-card-price');
      await expect(prices).toHaveCount(3);
      await page.evaluate(() => document.fonts.ready);
      for (const [width, height] of [[320, 790], [390, 900], [1440, 990]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(prices.last()).toBeInViewport({ ratio: 1 });
        await expect(page.locator('.hcard__host')).toHaveCount(3);
        for (const selector of ['.hcard__toggle', '.hcard__open']) {
          const controls = page.locator(selector);
          await expect(controls).toHaveCount(3);
          expect(await controls.evaluateAll(items => items.every(item => item.getBoundingClientRect().height >= 44))).toBe(true);
        }
        const services = page.locator('.hcard__toggle').first();
        await services.press('Enter');
        await expect(page.locator('.hcard__details:visible')).toContainText('Wi-Fi');
        await expect(page.locator('.hcard__details:visible')).toContainText('Pet friendly');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        await services.press('Enter');
      }
    });

    async function mockOrgSite(page: Page): Promise<void> {
      await page.route('**/api/public/orgs/**', async (route) => {
        const url = route.request().url();
        if (route.request().method() !== 'GET' || url.includes('/properties/')) {
          await route.fallback();
          return;
        }
        const path = new URL(url).pathname;
        const body = path.endsWith('/stays')
          ? staysResult()
          : path.endsWith('/destinations')
            ? []
            : path.endsWith('/calendar')
              ? { from: '2027-01-01', to: '2027-02-01', today: '2027-01-01', currency: 'EUR', adults: 2, children: 0, days: [], generatedAt: '2027-01-01T00:00:00Z' }
            : url.endsWith('/properties')
              ? properties
              : { slug: 'demo-casazen', displayName: 'Demo Casazen Stays', logoUrl: null, themeColor: '#2563eb', contactEmail: 'prenotazioni@demo.example' };
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
      });
    }

    async function expectHomeCardsAligned(page: Page): Promise<void> {
      const cards = page.getByTestId('house-card');
      await expect(cards).toHaveCount(3);
      const each = (selector: string) => [0, 1, 2].map((index) => cards.nth(index).locator(selector).first());

      await setText(cards.nth(0).locator('h3 a'), 'Attico panoramico con terrazza privata sul centro storico di Roma e sui Fori Imperiali');
      await setText(cards.nth(1).locator('h3 a'), 'Loft Duomo');
      expect(await linesOf(cards.nth(0).locator('h3'))).toBeGreaterThan(await linesOf(cards.nth(1).locator('h3')));

      await expectAligned(each('h3'), 'name');
      await expectAligned(each('.hcard__zone'), 'place');
      await expectAligned(each('.hcard__facts'), 'facts');
      await expectAligned(each('[data-testid=house-card-price]'), 'price', 'bottom');
      await expectAligned([0, 1, 2].map((index) => cards.nth(index)), 'card', 'bottom');
    }

    test('the home of a host lines the cards up row by row', async ({ page }) => {
      await mockOrgSite(page);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/book/demo-casazen');

      await expectHomeCardsAligned(page);
    });
  });

  test.describe('Plans page (billing)', () => {
    test('plan actions align on the right, including the disabled action with a hint', async ({ page }) => {
      await mockCurrentUserWithOrg(page, { name: 'Acme Stays', planTier: 'Starter', previousOfferEligible: true });
      await mockEntitlement(page, { planTier: 'Starter', maxProperties: 3, properties: 1 });
      await mockBillingSubscription(page, { status: 'none' });
      await page.route('**/api/billing/plans', async (route) => {
        const plan = (tier: string, unitAllowance: number, features: string[], purchasable: boolean) => ({
          tier,
          displayName: tier,
          priceMonthly: null,
          currency: 'EUR',
          unitAllowance,
          features,
          purchasable,
        });
        const plans = [
          plan('Starter', 3, ['Sito di prenotazione', 'Calendario iCal'], true),
          plan('Pro', 50, ['Tutto Starter', 'Fornitori', 'Stime fiscali', 'Assistenza', 'Dominio personalizzato'], false),
          plan('Scale', -1, ['Tutto Pro'], true),
        ];
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(plans) });
      });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(demoUrl('/app/short-rent/settings/plan', 'short-stay'));

      await page.getByTestId('account-billing-compare').locator(':scope > summary').click();
      const cards = ['Starter', 'Pro', 'Scale'].map((tier) => page.getByTestId(`plan-card-${tier}`));
      await expect(cards[1].getByText('Questo piano non è acquistabile al momento.')).toBeVisible();

      const buttons = cards.map((card) => card.getByRole('button'));
      await expectAligned(cards, 'plan rows', 'left');
      await expectAligned([...cards, ...buttons], 'plan actions', 'right');
      await expect(buttons[1]).toBeDisabled();
      const rowTops = await edges(cards, 'top');
      const rowBottoms = await edges(cards, 'bottom');
      const buttonTops = await edges(buttons, 'top');
      const buttonBottoms = await edges(buttons, 'bottom');
      for (const i of cards.keys()) {
        expect(buttonTops[i]).toBeGreaterThanOrEqual(rowTops[i]);
        expect(buttonBottoms[i]).toBeLessThanOrEqual(rowBottoms[i]);
        expect(buttonBottoms[i] - buttonTops[i]).toBeGreaterThanOrEqual(44);
      }
      const [hint, button] = await Promise.all([
        cards[1].getByText('Questo piano non è acquistabile al momento.').boundingBox(),
        cards[1].getByRole('button').boundingBox(),
      ]);
      expect(hint!.y + hint!.height).toBeLessThanOrEqual(button!.y);
    });
  });

  test.describe('Featured properties of a guide (public SEO pages)', () => {
    test('the facts, the price and the button of the cards of a row line up whatever the length of the names', async ({ page }) => {
      await page.route('**/api/public/content/affitti-brevi/**', async (route) => {
        const guide = {
          id: 'seo-1',
          pageType: 'ComplianceGuide',
          title: 'Affitti brevi a Como',
          metaDescription: 'Guida',
          bodyHtml: '<p>Le regole degli affitti brevi a Como.</p>',
          comuneName: 'Como',
          comuneCode: '013075',
          regionCode: '03',
          regionSlug: 'lombardia',
          comuneSlug: 'como',
          canonicalUrl: null,
          lastRefreshedAt: null,
          aiGenerated: false,
          contentLanguage: 'it',
          cta: null,
          touristTaxRates: [],
        };
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(guide) });
      });
      await page.route('**/api/public/seo/*/featured-properties', async (route) => {
        const property = (n: number, name: string, bedrooms: number) => ({
          id: `00000000-0000-4000-8000-00000000010${n}`,
          slug: `p-${n}`,
          orgSlug: 'demo-casazen',
          name,
          city: 'Como',
          bedrooms,
          bathrooms: 1,
          maxGuests: 4,
          nightlyRate: 120 + n * 10,
          photoUrl: null,
        });
        const properties = [
          property(1, 'Attico panoramico con terrazza privata sul lago di Como e sulle montagne', 2),
          property(2, 'Loft Duomo', 0),
          property(3, 'Casa vacanze con giardino', 3),
        ];
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ comuneSlug: 'como', comuneName: 'Como', properties }) });
      });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/p/affitti-brevi/lombardia/como');

      const stays = page.getByTestId('featured-properties');
      await expect(stays).toHaveJSProperty('open', false);
      await stays.locator('summary').click();
      const cards = page.getByTestId('featured-property');
      await expect(cards).toHaveCount(3);
      const each = (selector: string) => [0, 1, 2].map((index) => cards.nth(index).locator(selector).first());
      expect(await linesOf(each('h3')[0])).toBeGreaterThanOrEqual(3);
      expect(await linesOf(each('h3')[1])).toBe(1);

      await expectAligned(each('h3'), 'name');
      await expectAligned(each('h3 + p'), 'facts');
      await expectAligned(each('h3 + p + p'), 'price');
      await expectAligned(each('[data-testid=featured-property-link]'), 'button');
      await expectAligned([0, 1, 2].map((index) => cards.nth(index)), 'card', 'bottom');
    });
  });

  test.describe('Admin dashboard', () => {
    test('platform KPIs align in a row and link to administration pages', async ({ page }) => {
      await mockAdminOverview(page);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(demoUrl('/app/admin', 'admin'));
      const cards = page.getByTestId('admin-kpi');
      await expect(cards).toHaveCount(4);
      const row = [0, 1, 2, 3].map((index) => cards.nth(index));
      await expectAligned(row, 'KPI row', 'top');
      await expectAligned(row.map((card) => card.locator('strong')), 'KPI values');
      await expect(row[1]).toHaveAttribute('href', '/app/admin/workspaces');
      await expect(row[3]).toHaveAttribute('href', '/app/admin/billing');
      await expect(page.getByRole('link', { name: /Invio non riuscito/ })).toHaveAttribute('href', '/app/admin/billing?chip=failed');
      await expect(page.getByTestId('app-shell')).not.toContainText(/prenotazioni|interventi|check-in/i);
    });

  });

  test.describe('Staff workspace directory', () => {
    test('wraps long names in the mobile cards and keeps the desktop actions aligned', async ({ page }) => {
      const longName = 'UnNomeMoltoLungo'.repeat(7);
      await mockAdminWorkspaces(page, [workspace, { ...workspace, name: longName, id: 'workspace-2' }]);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(demoUrl('/app/admin/workspaces', 'admin'));
      const directory = page.getByTestId('admin-workspaces');
      const actions = directory.getByRole('button', { name: 'Gestisci', exact: true });
      await expect(actions).toHaveCount(2);
      await expect(directory.getByRole('table')).toBeVisible();
      const [first, second] = await Promise.all([actions.first().boundingBox(), actions.last().boundingBox()]);
      expect(first!.x).toBeCloseTo(second!.x, 0);

      await page.setViewportSize({ width: 360, height: 780 });
      await expect(directory.getByRole('table')).toHaveCount(0);
      await expect(directory.getByText(longName).and(directory.locator('span:not(.sr-only)')).filter({ visible: true })).toBeVisible();
      await actions.last().click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: longName })).toBeVisible();
      expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
      await dialog.getByRole('button', { name: 'Chiudi', exact: true }).last().click();
      await expect(dialog).toBeHidden();
      expect(await directory.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    });
  });

  test.describe('Hub of the guides (public SEO pages)', () => {
    test('the icon and the title of two cards of a row start at the same height when one title takes more lines', async ({ page }) => {
      await page.route('**/api/public/content', async (route) => {
        if (route.request().method() !== 'GET') {
          await route.fallback();
          return;
        }
        const guide = (slug: string, comuneName: string, title: string) => ({
          pageType: 'ComplianceGuide',
          title,
          comuneName,
          regionSlug: 'lombardia',
          comuneSlug: slug,
          path: `/p/affitti-brevi/lombardia/${slug}`,
        });
        const pages = [
          guide('como', 'Como', 'Affitti brevi a Como: CIN, Alloggiati Web e imposta di soggiorno, la guida completa per gli host'),
          guide('lecco', 'Lecco', 'Affitti brevi a Lecco'),
        ];
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ canonicalUrl: null, pages }) });
      });
      await page.setViewportSize({ width: 800, height: 900 });
      await page.goto('/p/affitti-brevi');

      const cards = page.getByTestId('seo-hub-guides').locator('li');
      await expect(cards).toHaveCount(2);
      expect(await linesOf(cards.nth(0).locator('a'))).toBeGreaterThanOrEqual(3);
      expect(await linesOf(cards.nth(1).locator('a'))).toBe(1);

      await expectAligned([0, 1].map((index) => cards.nth(index).locator('span[aria-hidden]')), 'icon');
      await expectAligned([0, 1].map((index) => cards.nth(index).locator('a')), 'title');
    });
  });

  test.describe('OTA channels (behind the otaPartnerApi flag)', () => {
    test('the rows and the button of the cards line up whichever optional rows a channel has', async ({ page }) => {
      await page.route('**/api/public/features', async (route) => {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ otaPartnerApi: true }) });
      });
      await page.route(/\/api\/ota(\?.*)?$/, async (route) => {
        if (route.request().method() !== 'GET') {
          await route.fallback();
          return;
        }
        const integration = (platform: string, extra: Record<string, unknown>) => ({
          id: `ota-${platform}`,
          platform,
          propertyId: 'p1',
          credentials: {},
          isActive: true,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
          ...extra,
        });
        const channels = [
          integration('AIRBNB', { lastSyncStatus: 'COMPLETED', lastSyncAt: new Date(Date.now() - 12 * 60_000).toISOString() }),
          integration('BOOKING_COM', {
            lastSyncStatus: 'FAILED',
            lastSyncAt: new Date(Date.now() - 300 * 60_000).toISOString(),
            syncError: 'Il portale ha risposto 401: le credenziali non sono più valide, aggiornale e riprova.',
          }),
          integration('EXPEDIA', { isActive: false }),
        ];
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(channels) });
      });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(demoUrl('/app/short-rent/ota', 'short-stay'));

      const cards = page.locator('div.grid > [data-ui-card].border').filter({ has: page.getByRole('button') });
      await expect(cards).toHaveCount(3);
      const each = (selector: string) => [0, 1, 2].map((index) => cards.nth(index).locator(selector).first());
      await expectAligned(each('h3'), 'name');
      await expectAligned(each('button'), 'button');
      await expectAligned(each('button'), 'button', 'bottom');
      await expectAligned(
        [0, 1, 2].map((index) => cards.nth(index).getByText('Ultima sync', { exact: true })),
        'last sync',
      );
      await expectAligned([0, 1, 2].map((index) => cards.nth(index)), 'card', 'bottom');
    });
  });

  test.describe('Marketplace: the account supplier catalog', () => {
    const PROPERTY_ID = 'prop-marketplace-aligned';

    async function mockMarketplace(page: Page): Promise<void> {
      await mockPropertiesApi(page, [
        buildCreatedProperty({ id: PROPERTY_ID, name: 'Casa Marketplace', city: 'H501', comuneIstatCode: '058091' }),
      ]);
      await mockCurrentUserWithOrg(page);
      await mockEntitlement(page);
      await mockServiceCategoriesApi(page);
      await page.route('**/api/suppliers**', async (route) => {
        const url = new URL(route.request().url());
        if (!url.pathname.startsWith('/api/') || route.request().method() !== 'GET') {
          await route.fallback();
          return;
        }
        const supplier = (n: number, legalName: string, categories: string[], bio?: string) => ({
          orgId: `sup-org-${n}`,
          legalName,
          phone: '+39 06 111111',
          email: `info${n}@fornitore.test`,
          categories,
          comuni: ['H501'],
          bio,
          photoUrls: [],
        });
        const items =
          url.searchParams.get('accountScope') === 'true'
            ? [
                supplier(1, 'Servizi Integrati di Pulizia e Manutenzione per Strutture Ricettive del Lago di Como S.r.l.', ['cleaning', 'maintenance', 'plumbing', 'laundry'], 'Pulizie professionali, manutenzione ordinaria e straordinaria.'),
                supplier(2, 'Pulizie Express Srl', ['cleaning']),
              ]
            : [];
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items, totalCount: items.length, page: 1, pageSize: items.length }) });
      });
    }

    test('the categories of two suppliers of a row start at the same height whatever the length of their names', async ({ page }) => {
      await mockMarketplace(page);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(demoUrl('/app/short-rent/marketplace/categories/cleaning', 'short-stay'));

      const cards = page.getByTestId('marketplace-supplier-grid').locator('> div');
      await expect(cards).toHaveCount(2);
      await setText(
        cards.nth(0).getByTestId('supplier-name'),
        'Servizi Integrati di Pulizia e Manutenzione per Strutture Ricettive del Lago di Como e della Brianza, con Lavanderia Industriale, Giardinaggio, Assistenza Tecnica Specializzata e Gestione Completa degli Ospiti S.r.l.',
      );
      expect(await linesOf(cards.nth(0).getByTestId('supplier-name'))).toBeGreaterThanOrEqual(3);
      expect(await linesOf(cards.nth(1).getByTestId('supplier-name'))).toBe(1);

      await expectAligned([0, 1].map((index) => cards.nth(index).getByTestId('marketplace-supplier-categories')), 'categories');
      await expectAligned([0, 1].map((index) => cards.nth(index)), 'card', 'bottom');
      await expect(cards.nth(0).getByTestId('marketplace-supplier-categories')).toContainText('Pulizie');
      await expect(cards.nth(1).getByTestId('marketplace-supplier-categories')).toHaveText('Pulizie');
    });
  });

  test.describe('Menu of the phone (the sheet "Altro")', () => {
    test('menu rows fit a narrow phone and paired links align when long names wrap', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(demoUrl('/app/short-rent', 'short-stay'));
      await page.locator('[data-more-trigger]').click();
      const offer = page.getByRole('dialog', { name: 'Altro' }).getByTestId('nav-group-offer');
      const links = offer.getByRole('link');
      await expect(links).toHaveCount(2);
      const layout = () => links.evaluateAll(nodes => nodes.map(node => {
        const rect = node.getBoundingClientRect();
        return { x: Math.round(rect.x), y: Math.round(rect.y), height: Math.round(rect.height) };
      }));
      const small = await layout();
      expect(small[1].x).toBe(small[0].x);
      expect(small[1].y).toBeGreaterThan(small[0].y);

      await page.setViewportSize({ width: 390, height: 844 });
      const name = links.first().locator('span').first();
      await setText(name, 'Sito per le prenotazioni dirette della tua struttura');
      expect(await linesOf(name)).toBeGreaterThan(1);
      const medium = await layout();
      expect(medium[1].x).toBeGreaterThan(medium[0].x);
      expect(medium[0].y).toBe(medium[1].y);
      expect(medium[0].height).toBe(medium[1].height);
    });
  });

  test.describe('Numbers (StatStrip)', () => {
    test('the numbers of a strip start at the same height whatever the length of their names', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/dev/calm-blocks');

      const strip = page.getByTestId('strip-4');
      const tiles = strip.getByRole('listitem');
      await expect(tiles).toHaveCount(4);
      expect(await linesOf(tiles.nth(1).locator('span.flex > span.min-w-0'))).toBeGreaterThan(
        await linesOf(tiles.nth(0).locator('span.flex > span.min-w-0')),
      );

      const each = (selector: string) => [0, 1, 2, 3].map((index) => tiles.nth(index).locator(selector).first());
      await expectAligned(each('span.flex'), 'name');
      await expectAligned(each('.text-2xl'), 'number');
      const [short, long] = await Promise.all([each('span.flex > span.min-w-0')[0].boundingBox(), each('span.flex > span.min-w-0')[1].boundingBox()]);
      expect(Math.abs(short!.y - long!.y)).toBeLessThanOrEqual(1);
    });

    test('three numbers are three across from a tablet, not two and one alone', async ({ page }) => {
      await page.setViewportSize({ width: 900, height: 900 });
      await page.goto('/dev/calm-blocks');

      const tiles = page.getByTestId('strip-3').getByRole('listitem');
      await expect(tiles).toHaveCount(3);
      await expectAligned([0, 1, 2].map((index) => tiles.nth(index)), 'tile');
      await expectAligned([0, 1, 2].map((index) => tiles.nth(index).locator('.text-2xl')), 'number');
    });

    test('opening analytics from the short-stay dashboard aligns its metrics beside the next arrivals', async ({ page }) => {
      const arrival = (bookingId: string, guestName: string, day: string) => ({
        bookingId,
        propertyId: 'p1',
        propertyName: 'Casa del Faro',
        guestName,
        numberOfGuests: 2,
        checkInDate: `${day}T00:00:00`,
        checkOutDate: '2026-10-30',
        awaitingApproval: false,
      });
      await page.route('**/api/dashboard/overview**', async (route) => {
        if (route.request().method() !== 'GET') {
          await route.fallback();
          return;
        }
        const overview = {
          period: { kind: 'Month', from: '2026-10-01', to: '2026-10-31', nights: 31 },
          today: '2026-10-17',
          propertyCount: 3,
          occupancy: { occupiedNights: 60, availableNights: 90, closedNights: 3, rate: 0.67, deltaPoints: -4 },
          revenue: { amount: 12480, currency: 'EUR', stayCount: 14, deltaPercent: 9 },
          upcoming: { count: 12, previousCount: 9, pendingApproval: 2 },
          nextArrivals: [arrival('b1', 'Maria Rossi', '2026-10-17'), arrival('b2', 'Giovanni Bianchi', '2026-10-18'), arrival('b3', 'Elisa Verdi', '2026-10-24')],
          series: { unit: 'week', buckets: [] },
        };
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(overview) });
      });
      await page.setViewportSize({ width: 1040, height: 900 });
      await page.goto(demoUrl('/app/short-rent', 'short-stay'));

      const numbers = page.getByTestId('home-numbers');
      await expect(page.getByTestId('home-today')).toBeVisible();
      await expect(numbers).toHaveCount(0);
      await page.getByTestId('page-header-more').click();
      await page.getByRole('menuitem', { name: 'I numeri essenziali' }).click();
      await expect(page).toHaveURL(/[?&]view=analytics(?:&|$)/);
      const tiles = numbers.getByRole('listitem').filter({ has: page.locator('.text-2xl') });
      await expect(tiles).toHaveCount(3);
      await expect(numbers.getByTestId('home-next-arrivals')).toBeVisible();
      const names = [0, 1, 2].map((index) => tiles.nth(index).locator('span.flex > span.min-w-0'));
      await setText(names[2], 'Prenotazioni in arrivo e da confermare');
      expect(await linesOf(names[2])).toBeGreaterThan(await linesOf(names[0]));

      await expectAligned([0, 1, 2].map((index) => tiles.nth(index).locator('span.flex')), 'name');
      await expectAligned([0, 1, 2].map((index) => tiles.nth(index).locator('.text-2xl')), 'number');
      await expectAligned([tiles.nth(0).locator('span.flex'), numbers.getByTestId('home-next-arrivals').locator('p').first()], 'name and list title');
      const [name, value, list, ...all] = await Promise.all([
        tiles.nth(0).locator('span.flex').boundingBox(),
        tiles.nth(0).locator('.text-2xl').boundingBox(),
        numbers.getByTestId('home-next-arrivals').boundingBox(),
        ...[0, 1, 2].map((index) => tiles.nth(index).locator('span.flex').boundingBox()),
      ]);
      const tallest = Math.max(...all.map((box) => box!.height));
      expect(list!.height, 'the list of arrivals is taller than the longest name, or this proves nothing').toBeGreaterThan(tallest + 40);
      expect(value!.y - name!.y, 'the number is right under the longest name, not pushed down by the list').toBeLessThanOrEqual(tallest + 8);
    });
  });

  test.describe('Public site (src/site)', () => {
    async function openSitePage(page: Page, id: 'home' | 'shortRent' | 'features' | 'suppliers'): Promise<void> {
      await page.route('**/__site/*', async (route) => {
        const url = new URL(route.request().url());
        const response = await route.fetch({ url: new URL('/site.html', url).toString() });
        const html = (await response.text())
          .replace('<!--site-root-->', `<div id="root" data-site-page="${url.pathname.split('/').pop()}" data-site-year="2026"></div>`)
          .replace('<!--site-head-->', '');
        await route.fulfill({ status: 200, contentType: 'text/html', body: html });
      });
      await page.goto(`/__site/${id}`);
    }

    function cardsUnder(page: Page, name: string): Locator {
      return page.locator('section', { has: page.getByRole('heading', { name, exact: true }) }).locator('div.grid > div');
    }

    test('the cards of the short-rent page line up whatever the length of their titles and texts', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await openSitePage(page, 'shortRent');

      const cards = cardsUnder(page, 'Tutto quello che serve per affittare in regola');
      await expect(cards).toHaveCount(5);
      const firstRow = [0, 1, 2].map((index) => cards.nth(index));
      const each = (selector: string) => firstRow.map((card) => card.locator(selector).first());

      await setText(each('h3')[0], 'Host');
      await setText(each('h3')[2], 'Prenotazioni dirette, canali e calendari sempre allineati, anche con tanti immobili');
      expect(await linesOf(each('h3')[2])).toBeGreaterThan(await linesOf(each('h3')[0]));

      await expectAligned(each('h3'), 'title');
      await expectAligned(each('p'), 'text');
      await expectAligned(firstRow, 'card', 'bottom');
    });

    test('all modules show plan terms and align their prices and expandable lists by row', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await openSitePage(page, 'features');

      const cards = page.locator('div.grid > div:has(> h2)');
      await expect(cards).toHaveCount(16);
      await expect(cards.locator('.cz-module-plan')).toHaveCount(16);
      await expect(cards.locator('details.cz-resources')).toHaveCount(7);
      const row = ['crm', 'operations', 'compliance'].map((id) => page.locator(`div.grid > #${id}`));
      const description = row.map((card) => card.locator('p').first());
      await setText(description[0], 'Un testo lungo, scritto apposta per occupare più righe di quello della terza scheda e di quello della seconda.');
      await setText(description[2], 'Breve.');
      expect(await linesOf(description[0])).toBeGreaterThan(await linesOf(description[2]));

      const expandable = row.slice(1);
      for (const card of expandable) await card.locator('summary').click();
      await expectAligned(row.map((card) => card.locator('.cz-module-plan')), 'plan terms');
      await expectAligned(expandable.map((card) => card.locator('summary')), 'details');
      await expectAligned(expandable.map((card) => card.locator('ul')), 'list');
      await expectAligned(row, 'card', 'bottom');
    });

    test('three cards are three across from a tablet', async ({ page }) => {
      await page.setViewportSize({ width: 800, height: 900 });
      await openSitePage(page, 'suppliers');

      const cards = cardsUnder(page, 'Cosa trovi');
      await expect(cards).toHaveCount(3);
      await expectAligned([0, 1, 2].map((index) => cards.nth(index)), 'card');
      await expectAligned([0, 1, 2].map((index) => cards.nth(index).locator('p')), 'text');
    });

    test('on a phone a card is a plain column, as before', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await openSitePage(page, 'shortRent');

      const card = cardsUnder(page, 'Tutto quello che serve per affittare in regola').first();
      await expect(card).toBeVisible();
      expect(await card.evaluate((node) => getComputedStyle(node).display)).toBe('flex');
    });
  });
});
