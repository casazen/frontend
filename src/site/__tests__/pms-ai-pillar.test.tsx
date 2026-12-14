import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { tabTo } from '@/test/keyboard';
import { createSiteI18n, type SiteLocale } from '../site-i18n';
import { AiGyro, AiLimits, PillarHeroVisual, PillarSummary } from '../components/pms-ai-pillar';

const SUBPROCESSORS = '/legal/sub-responsabili';

const TEXTS = {
  it: {
    layersLabel: 'Come è fatto un PMS con AI: quattro strati',
    layers: ['Decidi tu', "L'AI", 'Le regole italiane', 'I tuoi dati'],
    chips: ['CIN', 'Imposta di soggiorno', 'Alloggiati Web · 6 e 24 ore'],
    caption: "Strati illustrati; le schermate sono dell'app, con dati di esempio.",
    summaryLabel: 'In breve',
    term: 'PMS AI',
    updated: 'Aggiornato il 9 dicembre 2026',
    limitsTitle: "Cosa l'AI di CasaZen non fa",
    firstLimit: 'Non invia i dati degli ospiti senza la tua delega',
    dataTitle: 'Dati degli ospiti e controllo',
    subprocessors: 'Sub-responsabili del trattamento',
  },
  en: {
    layersLabel: 'How an AI PMS is built: four layers',
    layers: ['You decide', 'The AI', 'Italian rules', 'Your data'],
    chips: ['CIN', 'Tourist tax', 'Alloggiati Web · 6 and 24 h'],
    caption: 'Illustrated layers; the screens are from the app, with sample data.',
    summaryLabel: 'In short',
    term: 'AI PMS',
    updated: 'Updated on 9 December 2026',
    limitsTitle: 'What CasaZen AI does not do',
    firstLimit: "It does not send guests' data without your delegation",
    dataTitle: 'Guest data and control',
    subprocessors: 'Sub-processors',
  },
} as const;

const LANGS = ['it', 'en'] as const;

function Pillar({ lng = 'it' }: { lng?: SiteLocale }) {
  return (
    <I18nextProvider i18n={createSiteI18n(lng)}>
      <main>
        <PillarHeroVisual />
        <PillarSummary />
        <AiLimits subprocessorsHref={SUBPROCESSORS} />
        <AiGyro />
      </main>
    </I18nextProvider>
  );
}

function serverDom(element: JSX.Element): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = renderToString(element);
  return root;
}

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('PillarHeroVisual (the /pms-ai hero, four layers)', () => {
  it.each(LANGS)('render_%s_namesTheFourLayersFromTheTopInAnOrderedList', (lng) => {
    const root = serverDom(<Pillar lng={lng} />);
    const list = root.querySelector('figure ol');

    expect(list?.getAttribute('aria-label')).toBe(TEXTS[lng].layersLabel);
    expect([...(list?.children ?? [])].map((item) => item.tagName)).toEqual(['LI', 'LI', 'LI', 'LI']);
    expect([...root.querySelectorAll('figure ol > li strong')].map((title) => title.textContent)).toEqual(TEXTS[lng].layers);
    for (const item of root.querySelectorAll('figure ol > li')) expect(item.querySelector('span')?.textContent?.length).toBeGreaterThan(20);
    expect(root.querySelector('figcaption')?.textContent).toBe(TEXTS[lng].caption);
  });

  it.each(LANGS)('render_%s_isShownAtEveryWidthWithTheSlabsHiddenFromAssistiveTechnology', (lng) => {
    const figure = serverDom(<Pillar lng={lng} />).querySelector('figure')!;

    expect(figure.className).not.toMatch(/(^|\s)(hidden|sm:block|sm:flex)(\s|$)/);
    expect(figure.getAttribute('style') ?? '').not.toMatch(/display:\s*none/);
    expect(figure.hasAttribute('hidden')).toBe(false);
    const stage = figure.querySelector('.cz-pillar-stage')!;
    expect(stage.getAttribute('aria-hidden')).toBe('true');
    expect(figure.querySelector('svg.cz-pillar-leaders')?.getAttribute('aria-hidden')).toBe('true');
    expect([...stage.querySelectorAll('.cz-pillar-chip')].map((chip) => chip.textContent)).toEqual(TEXTS[lng].chips);
    expect(stage.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(0);
  });

  it('render_showsRealScreensAtTheirTrueSizeWithoutAlternativeText', () => {
    const images = [...serverDom(<Pillar />).querySelectorAll('figure img')];

    expect(images.map((image) => image.getAttribute('src'))).toEqual(['/site/ai/routines.webp', '/site/ai/assistant.webp']);
    for (const image of images) {
      expect(image.getAttribute('width')).toBe('1600');
      expect(image.getAttribute('height')).toBe('1000');
      expect(image.getAttribute('alt')).toBe('');
      expect(image.getAttribute('loading')).toBe('eager');
    }
  });

  it('render_drawsEveryLeaderFromItsSlabToTheLabelOfTheSameLayer', () => {
    const root = serverDom(<Pillar />);
    const leaders = [...root.querySelectorAll('svg.cz-pillar-leaders g')];
    const labels = [...root.querySelectorAll('figure ol > li')];

    expect(leaders.map((leader) => leader.getAttribute('data-layer'))).toEqual(['you', 'ai', 'rules', 'data']);
    expect(labels.map((label) => label.getAttribute('data-layer'))).toEqual(['you', 'ai', 'rules', 'data']);
    leaders.forEach((leader, index) => {
      const points = leader.querySelector('polyline')!.getAttribute('points')!.split(' ').map((point) => point.split(',').map(Number));
      const label = labels[index].getAttribute('style')!;
      const top = Number(/--top:\s*([\d.]+)em/.exec(label)![1]);
      const left = Number(/--left:\s*([\d.]+)em/.exec(label)![1]);
      expect(points[0]).toEqual([Number(leader.querySelector('circle')!.getAttribute('cx')), Number(leader.querySelector('circle')!.getAttribute('cy'))]);
      expect(points.at(-1)![0]).toBeLessThan(left);
      expect(points.at(-1)![1]).toBeGreaterThan(top);
      expect(points.at(-1)![1]).toBeLessThan(top + 1.5);
    });
  });
});

describe('AiGyro', () => {
  it('render_isOneHiddenPictureWithTheRingBeforeAndAfterTheHouse', () => {
    const gyro = serverDom(<AiGyro />).firstElementChild!;

    expect(gyro.getAttribute('aria-hidden')).toBe('true');
    expect(gyro.getAttribute('style')).toMatch(/width:\s*160px/);
    expect([...gyro.children].map((part) => part.className)).toEqual([
      'cz-pillar-gyro__glow',
      'cz-pillar-gyro__ring cz-pillar-gyro__ring--back',
      'cz-pillar-gyro__disc',
      'cz-pillar-gyro__ring cz-pillar-gyro__ring--front',
    ]);
    expect(gyro.querySelector('.cz-pillar-gyro__disc svg')).not.toBeNull();
  });

  it('render_withASize_usesIt', () => {
    expect(serverDom(<AiGyro size={72} />).firstElementChild?.getAttribute('style')).toMatch(/width:\s*72px;\s*height:\s*72px/);
  });
});

describe('PillarSummary («In breve»)', () => {
  it.each(LANGS)('render_%s_isALabelledAsideThatDefinesTheTermWithItsDate', (lng) => {
    render(<Pillar lng={lng} />);
    const summary = screen.getByRole('complementary', { name: TEXTS[lng].summaryLabel });

    expect(summary.tagName).toBe('ASIDE');
    expect(summary.querySelector('dfn')?.textContent).toBe(TEXTS[lng].term);
    expect(summary.textContent).toContain(lng === 'it' ? 'livello di autonomia che scegli tu' : 'level of autonomy you choose');
    const time = summary.querySelector('time');
    expect(time?.textContent).toBe(TEXTS[lng].updated);
    expect(time?.getAttribute('datetime')).toBe('2026-12-09');
  });
});

describe('AiLimits («Cosa l\'AI di CasaZen non fa»)', () => {
  it.each(LANGS)('render_%s_listsFiveLimitsAndTheGuestDataWithOneLinkToTheSubprocessors', (lng) => {
    render(<Pillar lng={lng} />);
    const section = screen.getByRole('region', { name: TEXTS[lng].limitsTitle });

    expect(section.id).toBe('limiti');
    const [limits, guard] = within(section).getAllByRole('list');
    expect(within(limits).getAllByRole('listitem')).toHaveLength(5);
    expect(within(limits).getAllByRole('listitem')[0].querySelector('strong')?.textContent).toBe(TEXTS[lng].firstLimit);
    expect(within(guard).getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByRole('heading', { level: 3, name: TEXTS[lng].dataTitle })).toBeTruthy();
    const links = within(section).getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe(SUBPROCESSORS);
    expect(links[0].textContent).toBe(TEXTS[lng].subprocessors);
    tabTo(links[0]);
    expect(document.activeElement).toBe(links[0]);
  });

  it.each(LANGS)('render_%s_sendsAlloggiatiOnlyOnTheHostsDelegationAndNeverRepliesWithoutApproval', (lng) => {
    const text = serverDom(<Pillar lng={lng} />).textContent ?? '';

    expect(text).toContain(lng === 'it' ? 'la delega che dai una volta' : 'the delegation you give once');
    expect(text).not.toMatch(/invia(mo)? automaticamente|inviato in automatico|automatic(ally)? (submit|send)/i);
  });
});

describe('server HTML', () => {
  it.each(LANGS)('render_%s_hasNoRawKeysPricesOrInventedProof', (lng) => {
    const html = renderToString(<Pillar lng={lng} />);

    expect(html).not.toMatch(/site\.[a-z]+\.[A-Za-z]/);
    expect(html).not.toContain('€');
    expect(html).not.toMatch(/★|clienti soddisfatti|happy customers|\d+\+? (host|clienti|customers)/i);
  });

  it('withoutJavaScript_alreadyHoldsEveryLabelLinkAndTheFinalState', () => {
    const root = serverDom(<Pillar />);

    expect(root.querySelectorAll('figure ol > li')).toHaveLength(4);
    expect([...root.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual([SUBPROCESSORS]);
    expect(root.querySelector('[aria-current], [hidden], [data-state]')).toBeNull();
    expect(root.querySelector('.cz-pillar-board')?.getAttribute('data-play')).toBe('');
    expect([...root.querySelectorAll('.cz-pillar-layer')].map((layer) => layer.getAttribute('style'))).toEqual([
      '--i:0',
      '--i:1',
      '--i:2',
      '--i:3',
    ]);
  });

  it('hydrate_matchesTheServerHtml', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Pillar />);
    document.body.appendChild(container);

    const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const recoverable = vi.fn();
    try {
      await act(async () => {
        hydrateRoot(container, <Pillar />, { onRecoverableError: recoverable });
      });
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    }

    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect(container.querySelector('nav')).toBeNull();
  });

  it('accessibility_hasNoAxeViolations', async () => {
    const { container } = render(<Pillar />);
    await expectNoAxeViolations(container);
  });
});

describe('cz-pillar.css', () => {
  const css = readFileSync(join(process.cwd(), 'src/site/styles/cz-pillar.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const noPreference = css.slice(css.indexOf('@media (prefers-reduced-motion: no-preference)'));

  it('gyro_turnsTheDotOnceAndOnlyWithoutAReducedMotionPreference', () => {
    const orbit = /\.cz-pillar-gyro__orbit\s*\{\s*animation:([^;]+);/.exec(noPreference)?.[1] ?? '';
    const dot = /\.cz-pillar-gyro__dot\s*\{\s*animation:([^;]+);/.exec(noPreference)?.[1] ?? '';

    expect(orbit).toMatch(/\b4\.8s\b.*\s1\s/);
    expect(dot).toMatch(/\b4\.8s\b.*\s1\s/);
    expect(css).not.toMatch(/\binfinite\b/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.cz-pillar-gyro__dot\s*\{\s*display:\s*none;/);
  });

  it('stack_isExplodedOutsideTheMotionQueries', () => {
    const outside = css.slice(0, css.indexOf('@media'));

    expect(outside).toMatch(/\.cz-pillar-layer\s*\{[^}]*transform:\s*translateZ\(calc\(var\(--i\) \* var\(--gap\)\)\)/);
    expect(outside).toMatch(/\.cz-pillar-stack\s*\{[^}]*rotateX\(var\(--rx\)\) rotateZ\(var\(--rz\)\)/);
  });
});
