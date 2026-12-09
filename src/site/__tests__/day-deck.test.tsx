import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { createSiteI18n, type SiteLocale } from '../site-i18n';
import { DayDeck } from '../components/day-deck';

const TITLES = {
  it: [
    'Gli arrivi di oggi, sotto controllo',
    'I messaggi della notte, con la risposta pronta',
    'La pulizia si organizza da sola',
    'Un guasto, raccontato a parole',
    'Il prezzo giusto, con il perché',
    'Il nuovo annuncio, scritto dalle foto',
    "La campagna è già un'idea pronta",
    'E se ti serve qualcosa, chiedi',
  ],
  en: [
    "Today's arrivals, under control",
    "Last night's messages, with the reply ready",
    'The cleaning arranges itself',
    'A fault, described in words',
    'The right price, with the reasons',
    'The new listing, written from photos',
    'The campaign is already an idea',
    'And if you need something, just ask',
  ],
} as const;

function Deck({ lng = 'it' }: { lng?: SiteLocale }) {
  return (
    <I18nextProvider i18n={createSiteI18n(lng)}>
      <DayDeck />
    </I18nextProvider>
  );
}

function serverDom(lng: SiteLocale): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = renderToString(<Deck lng={lng} />);
  return root;
}

function stepButtons(): HTMLButtonElement[] {
  return [...document.querySelectorAll<HTMLButtonElement>('.cz-deck-step-button')];
}

function deck(): HTMLElement {
  return document.querySelector<HTMLElement>('.cz-deck')!;
}

function liveRegion(): HTMLElement {
  return document.querySelector<HTMLElement>('.cz-deck [aria-live="polite"]')!;
}

// jsdom has no AnimationEvent, so React DOM listens to the prefixed name of the event, as it does in old WebKit.
const ANIMATION_END = 'AnimationEvent' in window || !('WebkitAnimation' in document.createElement('div').style) ? 'animationend' : 'webkitAnimationEnd';

function endAnimation(element: Element) {
  act(() => {
    element.dispatchEvent(new Event(ANIMATION_END, { bubbles: true }));
  });
}

function endOpenBar() {
  endAnimation(document.querySelector('.cz-deck-step[data-open] .cz-deck-fill')!);
}

type Observed = (entries: { intersectionRatio: number; isIntersecting: boolean }[]) => void;

let observe: Observed | null = null;

class FakeIntersectionObserver {
  constructor(callback: Observed) {
    observe = callback;
  }

  observe() {}

  disconnect() {}
}

function showBand(ratio: number) {
  act(() => observe?.([{ intersectionRatio: ratio, isIntersecting: ratio > 0 }]));
}

function mediaMatching(matches: (query: string) => boolean) {
  window.matchMedia = ((query: string) => ({
    matches: matches(query),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

const sharedMatchMedia = window.matchMedia;
const sharedObserver = globalThis.IntersectionObserver;

beforeEach(() => {
  observe = null;
  globalThis.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  document.body.innerHTML = '';
  window.matchMedia = sharedMatchMedia;
  globalThis.IntersectionObserver = sharedObserver;
  vi.restoreAllMocks();
});

describe('DayDeck («Una giornata con CasaZen AI»)', () => {
  it.each(['it', 'en'] as const)('render_%s_showsTheEightStepsWithTheFirstOpenAndNoRawKeys', (lng) => {
    const html = renderToString(<Deck lng={lng} />);
    const root = serverDom(lng);
    const section = root.querySelector('section')!;
    const buttons = [...root.querySelectorAll('h3 > button')];

    expect(html).not.toMatch(/site\.[a-zA-Z]+\.[a-zA-Z]/);
    expect(section.id).toBe('ai-al-lavoro');
    expect(root.querySelector('h2')?.textContent).toBe(lng === 'it' ? 'Una giornata con CasaZen AI' : 'A day with CasaZen AI');
    expect(buttons).toHaveLength(8);
    expect(buttons.map((button) => button.querySelector('.cz-deck-step-title')?.textContent)).toEqual([...TITLES[lng]]);
    expect(buttons.map((button) => button.getAttribute('aria-expanded'))).toEqual(['true', 'false', 'false', 'false', 'false', 'false', 'false', 'false']);
    for (const button of buttons) {
      expect(button.getAttribute('type')).toBe('button');
      expect(root.querySelector(`#${button.getAttribute('aria-controls')}`)).not.toBeNull();
    }
    expect(buttons[0].querySelector('time')?.getAttribute('dateTime')).toBe('07:30');
    expect(buttons[0].querySelector('time')?.textContent).toBe(lng === 'it' ? '07:30' : '7:30 am');
    expect(buttons[7].querySelector('time')?.textContent).toBe(lng === 'it' ? '23:00' : '11:00 pm');
  });

  it.each(['it', 'en'] as const)('render_%s_showsEightRealScreensWithOneDescribedImage', (lng) => {
    const root = serverDom(lng);
    const screens = [...root.querySelectorAll('.cz-deck-frame img')];
    const described = [...root.querySelectorAll('img')].filter((image) => (image.getAttribute('alt') ?? '') !== '');

    expect(screens).toHaveLength(8);
    expect(new Set(screens.map((image) => image.getAttribute('src'))).size).toBe(8);
    for (const image of root.querySelectorAll('img')) {
      expect(image.getAttribute('src')).toMatch(/^\/site\/ai\/[a-z-]+\.webp$/);
      expect(image.getAttribute('width')).toBe('1600');
      expect(image.getAttribute('height')).toBe('1000');
    }
    expect(described).toHaveLength(1);
    expect(described[0].getAttribute('src')).toBe('/site/ai/autopilot.webp');
    expect(described[0].getAttribute('alt')).toBe(
      lng === 'it'
        ? 'Finestra «Gestisci con AI» con il piano: cosa fa CasaZen, cosa aspetta e cosa resta a te'
        : 'The "Handle with AI" window with the plan: what CasaZen does, what it waits for and what is left to you',
    );
    const hiddenScreens = [...root.querySelectorAll('.cz-deck-shot')].filter((shot) => shot.getAttribute('aria-hidden') === 'true');
    expect(hiddenScreens).toHaveLength(7);
    expect(root.querySelector('.cz-deck-chrome')?.getAttribute('aria-hidden')).toBe('true');
  });

  it.each([
    ['it', ['Schermata: Finestra «Gestisci con AI»', 'Qui premi «Avvia»', 'Apri la schermata intera', "Schermate registrate dall'app con dati di esempio.", 'fino a 14 lingue']],
    ['en', ['Screen: The "Handle with AI" window', 'Press "Avvia" (Start) here', 'Open the full screen', 'Screens recorded from the app with sample data. The app is shown in Italian.', 'in up to 14 languages']],
  ] as const)('render_%s_withoutJavaScript_holdsEveryTextAndTheFirstScreenReady', (lng, texts) => {
    const root = serverDom(lng);
    const panels = [...root.querySelectorAll<HTMLElement>('.cz-deck-panel')];
    const text = root.textContent ?? '';

    for (const expected of texts) expect(text, expected).toContain(expected);
    expect(panels.map((panel) => panel.hidden)).toEqual([false, true, true, true, true, true, true, true]);
    for (const panel of panels) expect(panel.querySelector('.cz-deck-text')?.textContent).not.toBe('');
    expect(root.querySelector('.cz-deck-frame')?.getAttribute('data-step')).toBe('1');
    expect(root.querySelector('section')?.getAttribute('data-playing')).toBe('false');
    expect(root.querySelector('.cz-deck-toggle')).toBeNull();
    expect(root.querySelector('[aria-live="polite"]')?.textContent).toBe(lng === 'it' ? 'Passo 1 di 8' : 'Step 1 of 8');
    expect(root.querySelectorAll('.cz-deck-shotm')).toHaveLength(1);
    expect(panels[0].querySelector('a.cz-deck-full')?.getAttribute('href')).toBe('/site/ai/autopilot.webp');
  });

  it('render_twice_givesTheSameHtml', () => {
    expect(renderToString(<Deck lng="it" />)).toBe(renderToString(<Deck lng="it" />));
    expect(renderToString(<Deck lng="en" />)).toBe(renderToString(<Deck lng="en" />));
  });

  it('render_usesTheHeroAnchorForTheSectionAndEveryControl', () => {
    const root = document.createElement('div');
    root.innerHTML = renderToString(<Deck />);

    expect(root.querySelector('section')?.id).toBe('ai-al-lavoro');
    expect(root.querySelector('section')?.getAttribute('aria-labelledby')).toBe('ai-al-lavoro-title');
    expect(root.querySelector('h3 > button')?.getAttribute('aria-controls')).toBe('ai-al-lavoro-arrivals-panel');
  });

  it('chooseStep_byClickAndKeyboard_turnsTheDeviceAndMovesTheOpenStep', () => {
    render(<Deck />);
    const buttons = stepButtons();

    fireEvent.click(buttons[3]);

    expect(document.querySelector('.cz-deck-frame')?.getAttribute('data-step')).toBe('4');
    expect(buttons.map((button) => button.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false', 'true', 'false', 'false', 'false', 'false']);
    expect(deck().getAttribute('data-playing')).toBe('false');
    expect(liveRegion().textContent).toBe('Passo 4 di 8');
    const described = [...document.querySelectorAll('img')].filter((image) => (image.getAttribute('alt') ?? '') !== '');
    expect(described).toHaveLength(1);
    expect(described[0].getAttribute('src')).toBe('/site/ai/request.webp');
    expect(screen.getByRole('link', { name: 'Apri la schermata intera' }).getAttribute('href')).toBe('/site/ai/request.webp');

    for (const button of buttons) expect(button.tabIndex).toBe(0);
    buttons[5].focus();
    fireEvent.click(buttons[5]);

    expect(document.activeElement).toBe(buttons[5]);
    expect(buttons[5].getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelector('.cz-deck-frame')?.getAttribute('data-step')).toBe('6');
    expect(document.getElementById(buttons[5].getAttribute('aria-controls')!)?.hidden).toBe(false);
    expect(document.getElementById(buttons[3].getAttribute('aria-controls')!)?.hidden).toBe(true);
  });

  it('autoplay_withAFinePointerAndTheBandInView_advancesOnTheBarAndStopsAtTheFirstChoice', () => {
    mediaMatching(() => true);
    render(<Deck />);

    showBand(0.4);
    expect(deck().getAttribute('data-play')).toBe('idle');
    showBand(0.7);

    expect(deck().getAttribute('data-playing')).toBe('true');
    expect(deck().hasAttribute('data-inview')).toBe(true);
    expect(liveRegion().textContent).toBe('');
    endOpenBar();
    expect(document.querySelector('.cz-deck-frame')?.getAttribute('data-step')).toBe('2');
    expect(liveRegion().textContent).toBe('');

    fireEvent.click(screen.getByRole('button', { name: 'Pausa' }));
    expect(deck().getAttribute('data-playing')).toBe('false');
    expect(liveRegion().textContent).toBe('Passo 2 di 8');
    endOpenBar();
    expect(document.querySelector('.cz-deck-frame')?.getAttribute('data-step')).toBe('2');

    fireEvent.click(screen.getByRole('button', { name: 'Riproduci' }));
    expect(deck().getAttribute('data-playing')).toBe('true');

    fireEvent.click(stepButtons()[4]);
    expect(deck().getAttribute('data-play')).toBe('stopped');
    expect(deck().getAttribute('data-playing')).toBe('false');
    showBand(0.9);
    expect(deck().getAttribute('data-playing')).toBe('false');
    expect(screen.getByRole('button', { name: 'Riproduci' })).toBeTruthy();
  });

  it('autoplay_atTheEndOfTheDay_stopsAndPlayStartsAgainFromTheMorning', () => {
    mediaMatching(() => true);
    render(<Deck lng="en" />);
    showBand(1);

    for (let n = 0; n < 7; n += 1) endOpenBar();
    expect(document.querySelector('.cz-deck-frame')?.getAttribute('data-step')).toBe('8');
    endOpenBar();

    expect(deck().getAttribute('data-play')).toBe('stopped');
    expect(document.querySelector('.cz-deck-frame')?.getAttribute('data-step')).toBe('8');
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(document.querySelector('.cz-deck-frame')?.getAttribute('data-step')).toBe('1');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  });

  it('autoplay_ignoresTheEndOfAnAnimationInsideTheBar', () => {
    mediaMatching(() => true);
    render(<Deck />);
    showBand(1);
    const fill = document.querySelector('.cz-deck-step[data-open] .cz-deck-fill')!;
    const inner = document.createElement('span');
    fill.appendChild(inner);

    endAnimation(inner);

    expect(document.querySelector('.cz-deck-frame')?.getAttribute('data-step')).toBe('1');
  });

  it('autoplay_withReducedMotion_neverStartsAndStartsNoTimer', () => {
    mediaMatching((query) => !query.includes('no-preference'));
    const timeouts = vi.spyOn(window, 'setTimeout');
    const intervals = vi.spyOn(window, 'setInterval');
    render(<Deck />);

    showBand(0);
    showBand(1);

    expect(deck().getAttribute('data-play')).toBe('idle');
    expect(deck().hasAttribute('data-rest')).toBe(false);
    expect(document.querySelector('.cz-deck-toggle')).toBeNull();
    expect(timeouts).not.toHaveBeenCalled();
    expect(intervals).not.toHaveBeenCalled();
    fireEvent.click(stepButtons()[2]);
    expect(deck().getAttribute('data-play')).toBe('idle');
    expect(document.querySelector('.cz-deck-toggle')).toBeNull();
  });

  it('autoplay_onTouch_neverStartsButTheZoomWaitsForTheBand', () => {
    mediaMatching((query) => !query.includes('pointer'));
    render(<Deck />);

    showBand(0);
    expect(deck().hasAttribute('data-rest')).toBe(true);
    showBand(1);

    expect(deck().hasAttribute('data-rest')).toBe(false);
    expect(deck().getAttribute('data-play')).toBe('idle');
    showBand(0);
    expect(deck().hasAttribute('data-rest')).toBe(false);
    expect(deck().hasAttribute('data-inview')).toBe(false);
  });

  it('render_withoutIntersectionObserver_staysStill', () => {
    globalThis.IntersectionObserver = undefined as unknown as typeof IntersectionObserver;
    mediaMatching(() => true);
    render(<Deck />);

    expect(deck().getAttribute('data-play')).toBe('idle');
    expect(deck().hasAttribute('data-rest')).toBe(false);
  });

  it('hydrate_matchesTheServerHtml', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Deck />);
    document.body.appendChild(container);

    const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const recoverable = vi.fn();
    try {
      await act(async () => {
        hydrateRoot(container, <Deck />, { onRecoverableError: recoverable });
      });
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    }

    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
  });

  it.each(['it', 'en'] as const)('render_%s_hasNoAxeViolations', async (lng) => {
    mediaMatching(() => true);
    const { container } = render(<Deck lng={lng} />);
    showBand(1);

    await expectNoAxeViolations(container);
  });
});
