import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { createSiteI18n, type SiteLocale } from '../site-i18n';
import { AiDeskScene, HeroProofRow } from '../components/ai-desk-scene';

function Hero({ lng, core }: { lng: SiteLocale; core?: boolean }) {
  return (
    <I18nextProvider i18n={createSiteI18n(lng)}>
      <AiDeskScene core={core ? <span data-testid="core" /> : undefined} />
      <HeroProofRow />
    </I18nextProvider>
  );
}

function serverDom(lng: SiteLocale): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = renderToString(<Hero lng={lng} />);
  return root;
}

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('AiDeskScene (home hero «AI desk»)', () => {
  it.each([
    ['it', ['Tradotto per te', 'Arriviamo verso le 22', 'Inviata da te', 'in tedesco', 'La approvi e la invii tu.', 'Schermate registrate']],
    ['en', ['Translated for you', 'around 10 pm', 'Sent by you', 'in German', 'You approve and send it.', 'Screens recorded from the app']],
  ] as const)('render_%s_showsTheStoryWithoutRawKeys', (lng, texts) => {
    const text = serverDom(lng).textContent ?? '';

    expect(renderToString(<Hero lng={lng} />)).not.toMatch(/site\.[a-zA-Z]+\.[a-zA-Z]/);
    for (const expected of texts) expect(text, `${lng} ${expected}`).toContain(expected);
  });

  it.each(['it', 'en'] as const)('render_%s_usesOnlyTheRealScreenshotWithOneDescribedImage', (lng) => {
    const images = [...serverDom(lng).querySelectorAll('img')];

    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      expect(image.getAttribute('src')).toBe(lng === 'it' ? '/site/ai/assistant.webp' : '/site/ai/assistant-en.webp');
      expect(image.getAttribute('width')).toBe('1600');
      expect(image.getAttribute('height')).toBe('1000');
    }
    const described = images.filter((image) => (image.getAttribute('alt') ?? '') !== '');
    expect(described).toHaveLength(1);
    expect(described[0].getAttribute('alt')).toBe(
      lng === 'it'
        ? "Conversazione con un ospite e la bozza di risposta preparata dall'assistente"
        : 'A conversation with a guest and the reply drafted by the assistant',
    );
  });

  it('render_asksTheHighPriorityOnlyOnTheFirstCropsOfTheOneFile', () => {
    const images = [...serverDom('it').querySelectorAll('img')];

    expect(images[0].getAttribute('fetchpriority')).toBe('high');
    expect(new Set(images.map((image) => image.getAttribute('src'))).size).toBe(1);
  });

  it.each(['it', 'en'] as const)('render_%s_tellsTheStoryToScreenReaders', (lng) => {
    const root = serverDom(lng);
    const stage = root.querySelector('.cz-desk-stage')!;

    expect(stage.getAttribute('role')).toBe('group');
    expect(stage.getAttribute('aria-label')).toMatch(lng === 'it' ? /^Esempio: un ospite scrive in tedesco/ : /^Example: a guest writes in German/);
    expect(root.querySelectorAll('ol.sr-only > li')).toHaveLength(4);
    for (const crop of root.querySelectorAll('.cz-crop')) expect(crop.closest('[aria-hidden="true"]')).not.toBeNull();
    const replay = root.querySelector('button')!;
    expect(replay.getAttribute('type')).toBe('button');
    expect(replay.getAttribute('aria-label')).toBe(lng === 'it' ? "Rivedi l'esempio" : 'Replay the example');
  });

  it('render_withoutJavaScript_alreadyHoldsTheLastFrameAndStartsTheStory', () => {
    const root = serverDom('it');
    const scene = root.querySelector('.cz-desk-scene')!;

    expect(scene.hasAttribute('data-play')).toBe(true);
    expect(scene.querySelector('.cz-desk-guest')).not.toBeNull();
    expect(scene.querySelector('.cz-desk-draft .cz-desk-ring')).not.toBeNull();
    expect(scene.querySelector('.cz-desk-draft-card .cz-desk-ring')).not.toBeNull();
    expect(scene.querySelector('.cz-desk-chip--sent')?.textContent).toContain('Inviata da te');
    expect(root.querySelector('figcaption')?.textContent).toContain('Schermate registrate dall');
  });

  it('render_twice_givesTheSameHtml', () => {
    expect(renderToString(<Hero lng="it" />)).toBe(renderToString(<Hero lng="it" />));
    expect(renderToString(<Hero lng="en" />)).toBe(renderToString(<Hero lng="en" />));
  });

  it('render_withACore_placesItInTheSceneAndWithoutOneLeavesNoSlot', () => {
    const withCore = document.createElement('div');
    withCore.innerHTML = renderToString(<Hero lng="it" core />);

    expect(withCore.querySelector('.cz-desk-core [data-testid="core"]')).not.toBeNull();
    expect(serverDom('it').querySelector('.cz-desk-core')).toBeNull();
  });

  it('replay_byKeyboardAndClick_restartsTheStoryWithoutARender', () => {
    render(<Hero lng="it" />);
    const replay = screen.getByRole('button', { name: "Rivedi l'esempio" });
    const scene = document.querySelector('.cz-desk-scene')!;
    const removed = vi.spyOn(scene, 'removeAttribute');
    const set = vi.spyOn(scene, 'setAttribute');

    replay.focus();
    expect(document.activeElement).toBe(replay);
    fireEvent.click(replay);

    expect(removed).toHaveBeenCalledWith('data-play');
    expect(set).toHaveBeenCalledWith('data-play', '');
    expect(removed.mock.invocationCallOrder[0]).toBeLessThan(set.mock.invocationCallOrder[0]);
    expect(scene.hasAttribute('data-play')).toBe(true);
    expect(document.activeElement).toBe(replay);
  });

  it('hydrate_matchesTheServerHtml', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Hero lng="it" core />);
    document.body.appendChild(container);

    const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const recoverable = vi.fn();
    try {
      await act(async () => {
        hydrateRoot(container, <Hero lng="it" core />, { onRecoverableError: recoverable });
      });
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    }

    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
  });

  it('render_hasNoAxeViolations', async () => {
    const { container } = render(<Hero lng="it" />);

    await expectNoAxeViolations(container);
  });
});

describe('HeroProofRow', () => {
  it.each([
    ['it', ['0% di commissioni CasaZen sul tuo sito', '12 attività AI con 3 livelli di autonomia', 'CIN, Alloggiati Web e imposta di soggiorno con le regole italiane']],
    ['en', ['0% CasaZen commission on your own site', '12 AI tasks with 3 levels of autonomy', 'CIN, Alloggiati Web and tourist tax following Italian rules']],
  ] as const)('render_%s_listsTheThreeClaims', (lng, claims) => {
    const root = document.createElement('div');
    root.innerHTML = renderToString(
      <I18nextProvider i18n={createSiteI18n(lng)}>
        <HeroProofRow />
      </I18nextProvider>,
    );

    expect([...root.querySelectorAll('ul > li')].map((item) => item.textContent)).toEqual(claims);
  });
});
