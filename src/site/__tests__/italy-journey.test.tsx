import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { createSiteI18n, type SiteLocale } from '../site-i18n';
import { AutopilotAssembly, ItalyJourney } from '../components/italy-journey';

function Journey({ lng = 'it', cinCheckHref, taxGuideHref }: { lng?: SiteLocale; cinCheckHref?: string; taxGuideHref?: string }) {
  return (
    <I18nextProvider i18n={createSiteI18n(lng)}>
      <ItalyJourney cinCheckHref={cinCheckHref} taxGuideHref={taxGuideHref} />
    </I18nextProvider>
  );
}

function serverDom(element: JSX.Element): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = renderToString(element);
  return root;
}

const TEXTS = {
  it: {
    title: 'Le regole italiane, passo per passo',
    steps: ['Attivazione guidata', 'CIN', 'Check-in online', 'Alloggiati Web', 'Imposta di soggiorno', 'Report e stime'],
    statuses: ['Ti guida CasaZen', 'Lo fa CasaZen', 'Lo fa CasaZen', 'Resta a te: il caricamento sul portale', 'Lo fa CasaZen', 'Lo fa CasaZen'],
    leftToYou: 'Resta a te',
    terms: ['Il piano di oggi', 'Faccio io', 'Aspetto', 'Resta a te'],
    src: '/site/ai/autopilot.webp',
    alt: 'Finestra «Gestisci con AI» con il piano: cosa fa CasaZen, cosa aspetta e cosa resta a te',
    caption: "Schermata registrata dall'app con dati di esempio.",
    shortRent: 'Affitti brevi in regola',
    tax: 'Tassa di soggiorno a Como',
    cinCheck: 'Controlla il formato del tuo CIN',
  },
  en: {
    title: 'Italian rules, step by step',
    steps: ['Guided activation', 'CIN', 'Online check-in', 'Alloggiati Web', 'Tourist tax', 'Reports and estimates'],
    statuses: ['CasaZen guides you', 'CasaZen does it', 'CasaZen does it', 'Left to you: uploading it to the portal', 'CasaZen does it', 'CasaZen does it'],
    leftToYou: 'Left to you',
    terms: ["Today's plan", 'I do', 'I wait', 'Left to you'],
    src: '/site/ai/autopilot-en.webp',
    alt: 'The “Handle with AI” window with the plan: what CasaZen does, what it waits for and what is left to you',
    caption: 'Screen recorded from the app with sample data.',
    shortRent: 'Compliant short-term rentals',
    tax: 'Tourist tax in Como',
    cinCheck: 'Check the format of your CIN',
  },
} as const;

const LANGS = ['it', 'en'] as const;

const steps = (root: ParentNode) => [...root.querySelectorAll<HTMLLIElement>('.cz-italy-steps > li')];
const statusOf = (step: Element) => step.querySelector('.cz-italy-pill')?.textContent ?? '';

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('ItalyJourney (home «Le regole italiane, passo per passo»)', () => {
  it.each(LANGS)('render_%s_listsSixStepsEachWithItsHeadingAndStatus', (lng) => {
    const root = serverDom(<Journey lng={lng} />);
    const texts = TEXTS[lng];

    expect(root.querySelector('section > div h2')?.textContent).toBe(texts.title);
    expect(root.querySelector('section')?.getAttribute('aria-labelledby')).toBe(root.querySelector('h2')?.id);
    expect(steps(root).map((step) => step.querySelector('h3')?.textContent)).toEqual(texts.steps);
    expect(steps(root).map(statusOf)).toEqual(texts.statuses);
  });

  it.each(LANGS)('render_%s_leavesOnlyTheAlloggiatiUploadToTheHost', (lng) => {
    const root = serverDom(<Journey lng={lng} />);
    const leftToHost = steps(root).filter((step) => statusOf(step).startsWith(TEXTS[lng].leftToYou));

    expect(leftToHost).toHaveLength(1);
    expect(leftToHost[0].querySelector('h3')?.textContent).toBe('Alloggiati Web');
    expect(leftToHost[0].querySelector('.cz-italy-pill')?.getAttribute('data-status')).toBe('you');
  });

  it.each(LANGS)('render_%s_showsTheRealWindowCutIntoFourSlabsWithOneDescription', (lng) => {
    const root = serverDom(<Journey lng={lng} />);
    const texts = TEXTS[lng];
    const images = [...root.querySelectorAll('figure img')];

    expect(images).toHaveLength(4);
    for (const image of images) {
      expect(image.getAttribute('src')).toBe(texts.src);
      expect(image.getAttribute('width')).toBe('1600');
      expect(image.getAttribute('height')).toBe('1000');
      expect(image.getAttribute('loading')).toBe('lazy');
    }
    expect(images.map((image) => image.getAttribute('alt')).filter(Boolean)).toEqual([texts.alt]);
    expect(root.querySelector('figcaption')?.textContent).toBe(texts.caption);
  });

  it.each(LANGS)('render_%s_namesTheFourPartsOfTheWindowInAList', (lng) => {
    const root = serverDom(<Journey lng={lng} />);
    const labels = [...root.querySelectorAll('figure ol > li')];

    expect(labels).toHaveLength(4);
    expect(labels.map((label) => label.querySelector('strong')?.textContent)).toEqual(TEXTS[lng].terms);
    expect(labels.map((label) => label.getAttribute('data-part'))).toEqual(['plan', 'do', 'wait', 'you']);
    for (const label of labels) {
      expect(label.querySelector('.cz-italy-label__line')?.getAttribute('aria-hidden')).toBe('true');
      expect(label.getAttribute('style')).toMatch(/--lead:\s*\d+(\.\d+)?%/);
    }
  });

  it.each(LANGS)('render_%s_namesIstatOnlyWhereItSaysTheHostSendsIt', (lng) => {
    const root = serverDom(<Journey lng={lng} />);
    const youLabel = root.querySelector('figure ol > li[data-part="you"]');
    const elsewhere = [...root.querySelectorAll('h2, p, h3, li, figcaption, a')].filter(
      (element) => !youLabel?.contains(element) && !element.contains(youLabel),
    );

    expect(youLabel?.textContent).toContain('ISTAT');
    for (const element of elsewhere) expect(element.textContent, element.outerHTML).not.toContain('ISTAT');
    for (const image of root.querySelectorAll('img')) expect(image.getAttribute('alt')).not.toContain('ISTAT');
  });

  it.each(LANGS)('render_%s_hasNoRawKeysPricesOrInventedProof', (lng) => {
    const html = renderToString(<Journey lng={lng} cinCheckHref="/controlla-cin" />);

    expect(html).not.toMatch(/site\.[a-z]+\.[A-Za-z]/);
    expect(html).not.toContain('€');
    expect(html).not.toMatch(/★|recension|review|clienti soddisfatti|happy customers/i);
  });

  it.each(LANGS)('render_%s_endsWithTheShortRentPageAndTheComoTaxGuide', (lng) => {
    const root = serverDom(<Journey lng={lng} />);
    const links = [...root.querySelectorAll<HTMLAnchorElement>('.cz-italy-links a')];

    expect(links.map((link) => [link.getAttribute('href'), link.textContent])).toEqual([
      ['/affitti-brevi', TEXTS[lng].shortRent],
      ['/p/tassa-soggiorno/como', TEXTS[lng].tax],
    ]);
    expect(root.querySelector('.cz-italy-inner')?.lastElementChild?.classList.contains('cz-italy-links')).toBe(true);
    // The home test looks for this exact opening of the tag, so href stays the first attribute.
    expect(renderToString(<Journey lng={lng} />)).toContain('<a href="/p/tassa-soggiorno/como"');
  });

  it('render_withATaxGuideHref_pointsTheLinkThere', () => {
    const root = serverDom(<Journey taxGuideHref="/p/tassa-soggiorno/bellagio" />);

    expect(root.querySelector('.cz-italy-links li:last-child a')?.getAttribute('href')).toBe('/p/tassa-soggiorno/bellagio');
  });

  it.each(LANGS)('render_%s_linksTheCinCheckOnlyWhenItExists', (lng) => {
    const without = serverDom(<Journey lng={lng} />);
    expect(without.textContent).not.toContain(TEXTS[lng].cinCheck);
    expect(steps(without)[1].querySelector('a')).toBeNull();

    const withCheck = serverDom(<Journey lng={lng} cinCheckHref="/controlla-cin" />);
    const link = steps(withCheck)[1].querySelector('a');
    expect(link?.getAttribute('href')).toBe('/controlla-cin');
    expect(link?.textContent).toBe(TEXTS[lng].cinCheck);
    expect(withCheck.querySelectorAll('.cz-italy-steps a')).toHaveLength(1);
  });

  it('serverHtml_withoutJavaScript_alreadyHoldsEveryStepLabelAndLink', () => {
    const root = serverDom(<Journey cinCheckHref="/controlla-cin" />);

    expect(steps(root)).toHaveLength(6);
    expect(root.querySelectorAll('figure ol > li')).toHaveLength(4);
    expect(root.querySelectorAll('figure img[src="/site/ai/autopilot.webp"]')).toHaveLength(4);
    expect([...root.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual([
      '/controlla-cin',
      '/affitti-brevi',
      '/p/tassa-soggiorno/como',
    ]);
    expect(root.querySelector('[hidden], [data-state]')).toBeNull();
  });

  it('keyboard_reachesEveryLinkInReadingOrderAndNothingElse', () => {
    render(<Journey cinCheckHref="/controlla-cin" />);
    const section = screen.getByRole('region', { name: TEXTS.it.title });
    const focusable = [...section.querySelectorAll<HTMLElement>('a[href], button, input, [tabindex]')];

    expect(focusable.map((element) => element.textContent)).toEqual([TEXTS.it.cinCheck, TEXTS.it.shortRent, TEXTS.it.tax]);
    for (const element of focusable) {
      expect(element.getAttribute('tabindex')).toBeNull();
      element.focus();
      expect(document.activeElement).toBe(element);
    }
    expect(within(section).getByRole('link', { name: TEXTS.it.tax })).toBe(focusable[2]);
  });

  it('accessibility_exposesTheStepsTheWindowAndItsPartsAsListsAndHidesTheDecoration', async () => {
    const { container } = render(<Journey />);
    const lists = screen.getAllByRole('list');

    expect(within(lists[0]).getAllByRole('listitem')).toHaveLength(6);
    expect(within(screen.getByRole('list', { name: 'Le parti della finestra «Gestisci con AI»' })).getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(6);
    expect(screen.getByRole('img', { name: TEXTS.it.alt })).toBeInTheDocument();
    for (const decoration of container.querySelectorAll('.cz-italy-step__dot, .cz-italy-slab__side, .cz-italy-label__line, svg')) {
      expect(decoration.getAttribute('aria-hidden')).toBe('true');
    }
    await expectNoAxeViolations(container);
  });

  it('autopilotAssembly_rendersAloneWithItsLabels', () => {
    const root = serverDom(
      <I18nextProvider i18n={createSiteI18n('en')}>
        <AutopilotAssembly />
      </I18nextProvider>,
    );

    expect(root.firstElementChild?.tagName).toBe('FIGURE');
    expect(root.querySelectorAll('img[src="/site/ai/autopilot-en.webp"]')).toHaveLength(4);
    expect(root.querySelectorAll('ol > li')).toHaveLength(4);
  });

  it.each(LANGS)('hydrate_%s_matchesTheServerHtml', async (lng) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Journey lng={lng} cinCheckHref="/controlla-cin" />);
    document.body.appendChild(container);

    const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previous = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const recoverable = vi.fn();
    try {
      await act(async () => {
        hydrateRoot(container, <Journey lng={lng} cinCheckHref="/controlla-cin" />, { onRecoverableError: recoverable });
      });
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previous;
    }

    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect(steps(container)).toHaveLength(6);
  });

  it('stylesheet_assemblesOnlyOnScrollWithoutAReducedMotionPreferenceAndRestsFlat', () => {
    const css = readFileSync(join(process.cwd(), 'src/site/styles/cz-italy.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const enhanced = css.indexOf('@supports (animation-timeline: view())');
    const firstAnimation = css.search(/\banimation(-name)?\s*:/);

    expect(enhanced).toBeGreaterThan(-1);
    expect(firstAnimation).toBeGreaterThan(enhanced);
    expect(css.slice(enhanced)).toMatch(/@media \(prefers-reduced-motion: no-preference\) and \(min-width: 64rem\)/);
    expect(css.match(/animation-range: entry 10% cover 45%;/g)?.length).toBe(css.match(/animation-timeline: --cz-italy;/g)?.length);
    expect(css).toMatch(/rotateX\(40deg\) rotateZ\(-20deg\)/);
    expect(css).toMatch(/translateZ\(calc\(var\(--lift\) \* 60px\)\)/);
    expect(css).toMatch(/@media \(forced-colors: active\)/);
  });
});
