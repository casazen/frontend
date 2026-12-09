import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { createSiteI18n, type SiteLocale } from '../site-i18n';
import { AutonomyCatalogue } from '../components/autonomy-catalogue';

type Variant = 'compact' | 'expanded';

function Catalogue({ lng = 'it', variant }: { lng?: SiteLocale; variant?: Variant }) {
  return (
    <I18nextProvider i18n={createSiteI18n(lng)}>
      <AutonomyCatalogue variant={variant} />
    </I18nextProvider>
  );
}

function serverDom(lng: SiteLocale, variant?: Variant): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = renderToString(<Catalogue lng={lng} variant={variant} />);
  return root;
}

const TASKS = ['messages', 'agents', 'autopilot', 'ask', 'listing', 'price', 'checkin', 'translation', 'suppliers', 'marketing', 'reviews', 'mandates'];

const TEXTS = {
  it: {
    title: "Cosa puoi lasciare all'AI",
    legend: "Quanta autonomia lasci all'AI?",
    segments: ['Tutte', 'Ti suggerisce', 'Tu approvi', 'Automatico'],
    live: (total: number) => `${total} attività`,
    details: 'Come funziona',
    fullScreen: 'Vedi la schermata intera',
  },
  en: {
    title: 'What you can leave to the AI',
    legend: 'How much autonomy do you give the AI?',
    segments: ['All', 'Suggests', 'You approve', 'Automatic'],
    live: (total: number) => `${total} tasks`,
    details: 'How it works',
    fullScreen: 'See the full screen',
  },
} as const;

const cards = (root: ParentNode = document) => [...root.querySelectorAll<HTMLLIElement>('.cz-cat-grid > li')];
const shownCards = (root: ParentNode = document) => cards(root).filter((card) => !card.hidden);
const radio = (value: string, root: ParentNode = document) => root.querySelector<HTMLInputElement>(`input[type=radio][value=${value}]`)!;
const status = () => screen.getByRole('status');

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('AutonomyCatalogue (home «Cosa puoi lasciare all\'AI»)', () => {
  it.each(['it', 'en'] as const)('render_%s_listsTwelveTasksWithComputedCountsAndFourGuardrails', (lng) => {
    const root = serverDom(lng);
    const texts = TEXTS[lng];
    const section = root.querySelector('section')!;

    expect(section.id).toBe('automazioni');
    expect(section.dataset.variant).toBe('compact');
    expect(root.querySelector('h2')?.textContent).toBe(texts.title);
    expect(root.querySelector('fieldset > legend')?.textContent).toBe(texts.legend);
    expect(section.getAttribute('aria-labelledby')).toBe(root.querySelector('h2')?.id);

    expect(cards(root)).toHaveLength(12);
    expect(cards(root).map((card) => card.dataset.mode)).toEqual([
      'approve', 'auto', 'approve', 'approve', 'suggest', 'suggest', 'auto', 'suggest', 'suggest', 'approve', 'approve', 'suggest',
    ]);
    const segments = [...root.querySelectorAll<HTMLElement>('.cz-cat-segment')];
    expect(segments.map((segment) => segment.querySelector('.cz-cat-segment__label')?.textContent)).toEqual(texts.segments);
    expect(segments.map((segment) => segment.querySelector('.cz-cat-segment__count')?.textContent)).toEqual(['12', '5', '5', '2']);
    expect(segments.map((segment) => segment.querySelector('input')?.getAttribute('aria-label'))).toEqual(
      texts.segments.map((name, index) => `${name}, ${texts.live([12, 5, 5, 2][index])}`),
    );
    expect(root.querySelector('h3')?.textContent).toBe(lng === 'it' ? 'Risposte agli ospiti' : 'Replies to guests');
    expect([...root.querySelectorAll('h3')].map((title) => title.textContent)).toContain('AI Agents');
    expect(root.querySelectorAll('.cz-cat-trust > li')).toHaveLength(4);
    expect(root.querySelectorAll('details > summary')).toHaveLength(12);
    expect(root.querySelector('summary')?.textContent).toBe(texts.details);
    expect(root.querySelector('.cz-cat-more')?.getAttribute('href')).toBe('/pms-ai#automazioni');
    expect(root.querySelectorAll('img')).toHaveLength(0);
  });

  it.each(['it', 'en'] as const)('render_%s_hasNoRawKeysEmptyTextsOrForbiddenClaims', (lng) => {
    for (const variant of ['compact', 'expanded'] as const) {
      const html = renderToString(<Catalogue lng={lng} variant={variant} />);
      const root = serverDom(lng, variant);

      expect(html, variant).not.toMatch(/site\.[a-zA-Z]+\.[a-zA-Z]/);
      expect(html, variant).not.toContain('{{');
      for (const element of root.querySelectorAll('h2, h3, p, summary, a, li, legend')) {
        expect(element.textContent?.trim(), `${variant} ${element.outerHTML.slice(0, 80)}`).not.toBe('');
      }
      expect(root.textContent, variant).not.toMatch(/€|\d+\s?%|clienti soddisfatti|happy customers/i);
    }
  });

  it.each(['it', 'en'] as const)('render_%s_withoutJavaScript_showsEveryCardWithAllCheckedAndOnlyThatPanelActive', (lng) => {
    const root = serverDom(lng);
    const radios = [...root.querySelectorAll<HTMLInputElement>('input[type=radio]')];

    expect(radios.map((item) => item.value)).toEqual(['all', 'suggest', 'approve', 'auto']);
    expect(radios.filter((item) => item.hasAttribute('checked')).map((item) => item.value)).toEqual(['all']);
    expect(new Set(radios.map((item) => item.name)).size).toBe(1);
    expect(cards(root).filter((card) => card.hasAttribute('hidden'))).toHaveLength(0);
    expect(root.querySelector('.cz-cat-grid')?.hasAttribute('data-deal')).toBe(false);
    expect([...root.querySelectorAll<HTMLElement>('.cz-cat-panel[data-active]')].map((panel) => panel.dataset.mode)).toEqual(['all']);
    expect(root.querySelector('[role=status]')?.textContent).toBe(TEXTS[lng].live(12));
  });

  it('stylesheet_withoutJavaScript_followsTheCheckedRadioForCardsNeedleAndPanels', () => {
    const css = readFileSync(join(process.cwd(), 'src/site/styles/cz-cat.css'), 'utf8');
    const fallback = css.slice(css.indexOf('@media (scripting: none)'));

    expect(css).toContain('@media (scripting: none)');
    for (const mode of ['suggest', 'approve', 'auto']) {
      expect(fallback, mode).toContain(`:has(.cz-cat-radio[value='${mode}']:checked) .cz-cat-card:not([data-mode='${mode}'])`);
      expect(css, mode).toContain(`.cz-cat:has(.cz-cat-radio[value='${mode}']:checked) :is(.cz-cat-dial__count, .cz-cat-panel)[data-mode='${mode}']`);
    }
    expect(css).toContain(".cz-cat:has(.cz-cat-radio[value='suggest']:checked) .cz-cat-dial__needle");
    expect(css).toContain(".cz-cat:has(.cz-cat-radio[value='auto']:checked) .cz-cat-dial__needle");
  });

  it('render_twice_givesTheSameHtml', () => {
    for (const variant of ['compact', 'expanded'] as const) {
      expect(renderToString(<Catalogue lng="it" variant={variant} />)).toBe(renderToString(<Catalogue lng="it" variant={variant} />));
      expect(renderToString(<Catalogue lng="en" variant={variant} />)).toBe(renderToString(<Catalogue lng="en" variant={variant} />));
    }
  });

  it.each(['it', 'en'] as const)('choose_%s_automaticLeavesTwoCardsAndAnnouncesTheCountThenAllRestoresTwelve', (lng) => {
    render(<Catalogue lng={lng} />);

    fireEvent.click(radio('auto'));

    expect(radio('auto')).toBeChecked();
    expect(shownCards()).toHaveLength(2);
    expect(shownCards().map((card) => card.querySelector('h3')?.textContent)).toEqual(
      lng === 'it' ? ['AI Agents', 'Check-in che si compila da solo'] : ['AI Agents', 'Check-in that fills itself in'],
    );
    expect(status()).toHaveTextContent(TEXTS[lng].live(2));
    expect([...document.querySelectorAll<HTMLElement>('.cz-cat-panel[data-active]')].map((panel) => panel.dataset.mode)).toEqual(['auto']);
    expect(document.querySelector('.cz-cat-grid')).toHaveAttribute('data-deal', 'a');

    fireEvent.click(radio('all'));

    expect(shownCards()).toHaveLength(12);
    expect(status()).toHaveTextContent(TEXTS[lng].live(12));
    expect(document.querySelector('.cz-cat-grid')).toHaveAttribute('data-deal', 'b');
  });

  it('choose_eachMode_spreadsTheVisibleCardsOverFullRows', () => {
    render(<Catalogue />);
    const spans = () => shownCards().map((card) => [card.style.getPropertyValue('--cz-cat-two'), card.style.getPropertyValue('--cz-cat-wide')].join('/'));

    expect(spans()).toEqual(Array(12).fill('6/3'));
    fireEvent.click(radio('suggest'));
    expect(spans()).toEqual(['6/4', '6/4', '6/4', '6/6', '12/6']);
    expect(shownCards().map((card) => card.style.getPropertyValue('--cz-cat-i'))).toEqual(['0', '1', '2', '3', '4']);
    fireEvent.click(radio('auto'));
    expect(spans()).toEqual(['6/6', '6/6']);
    expect(cards().filter((card) => card.hidden).map((card) => card.style.getPropertyValue('--cz-cat-i'))).toEqual(Array(10).fill(''));
  });

  it('keyboard_nativeRadioGroupAndSummaries_workWithoutCustomKeyHandling', () => {
    render(<Catalogue lng="en" />);
    const group = screen.getByRole('group', { name: TEXTS.en.legend });
    const radios = within(group).getAllByRole('radio');

    expect(radios.map((item) => item.getAttribute('aria-label'))).toEqual(['All, 12 tasks', 'Suggests, 5 tasks', 'You approve, 5 tasks', 'Automatic, 2 tasks']);
    expect(screen.getByRole('radio', { name: 'Automatic, 2 tasks' })).toBe(radios[3]);
    expect(radios.every((item) => !item.hasAttribute('tabindex'))).toBe(true);

    radios[0].focus();
    // jsdom has no arrow-key behaviour for radios: a browser focuses the next radio and checks it, which fires click.
    fireEvent.keyDown(radios[0], { key: 'ArrowRight' });
    radios[1].focus();
    fireEvent.click(radios[1]);

    expect(document.activeElement).toBe(radios[1]);
    expect(radios[1]).toBeChecked();
    expect(shownCards()).toHaveLength(5);
    expect(status()).toHaveTextContent('5 tasks');

    const summary = shownCards()[0].querySelector('summary')!;
    expect(summary).toHaveAccessibleDescription(shownCards()[0].querySelector('h3')!.textContent!);
    expect(summary.closest('details')).not.toHaveAttribute('open');
  });

  it.each(['it', 'en'] as const)('render_%s_expanded_givesEachTaskAnAnchorAScreenAndALinkWithoutTheTrustRow', (lng) => {
    const root = serverDom(lng, 'expanded');
    const images = [...root.querySelectorAll('img')];

    expect(root.querySelector('section')?.dataset.variant).toBe('expanded');
    expect([...root.querySelectorAll('h3')].map((title) => title.id)).toEqual(TASKS.map((task) => `ai-${task}`));
    expect(images).toHaveLength(12);
    for (const image of images) {
      expect(image.getAttribute('src')).toMatch(/^\/site\/.+\.webp$/);
      expect(image.getAttribute('alt')?.trim()).not.toBe('');
    }
    const autopilot = root.querySelector('#ai-autopilot')!.closest('li')!;
    const autopilotSrc = lng === 'en' ? '/site/ai/autopilot-en.webp' : '/site/ai/autopilot.webp';
    expect(autopilot.querySelector('img')?.getAttribute('src')).toBe(autopilotSrc);
    expect(autopilot.querySelector('a')?.getAttribute('href')).toBe(autopilotSrc);
    expect(autopilot.querySelector('a')?.textContent).toContain(TEXTS[lng].fullScreen);
    expect(root.querySelectorAll('.cz-cat-trust')).toHaveLength(0);
    expect(root.querySelectorAll('details')).toHaveLength(0);
    expect(root.querySelector('.cz-cat-caption')?.textContent).not.toBe('');
  });

  it('hashchange_toAHiddenTask_bringsTheFilterBackToAll', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });
    render(<Catalogue variant="expanded" />);

    fireEvent.click(radio('auto'));
    expect(document.getElementById('ai-price')?.closest('li')).not.toBeVisible();

    await act(async () => {
      window.location.hash = '#ai-price';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    expect(radio('all')).toBeChecked();
    expect(shownCards()).toHaveLength(12);
    expect(scroll).toHaveBeenCalled();
    window.location.hash = '';
  });

  it.each(['compact', 'expanded'] as const)('render_%s_client_hasNoAxeViolations', async (variant) => {
    const { container } = render(<Catalogue lng="en" variant={variant} />);

    fireEvent.click(radio('approve'));

    await expectNoAxeViolations(container);
  });

  it('hydrate_serverHtml_matchesAndThenFiltersOnClick', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const recoverable = vi.fn();
    const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const containers: HTMLElement[] = [];
    try {
      for (const variant of ['compact', 'expanded'] as const) {
        for (const lng of ['it', 'en'] as const) {
          const container = document.createElement('div');
          container.innerHTML = renderToString(<Catalogue lng={lng} variant={variant} />);
          document.body.appendChild(container);
          containers.push(container);
          await act(async () => {
            hydrateRoot(container, <Catalogue lng={lng} variant={variant} />, { onRecoverableError: recoverable });
          });
        }
      }
      await act(async () => {
        fireEvent.click(radio('auto', containers[0]));
      });
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    }

    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect(shownCards(containers[0])).toHaveLength(2);
    expect(containers[0].querySelector('[role=status]')?.textContent).toBe('2 attività');
    expect(shownCards(containers[1])).toHaveLength(12);
  });
});
