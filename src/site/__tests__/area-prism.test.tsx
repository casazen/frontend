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
import { AreaPrism, type AreaId } from '../components/area-prism';

function Prism({ lng = 'it', defaultArea, onAreaChange }: { lng?: SiteLocale; defaultArea?: AreaId; onAreaChange?: (area: AreaId) => void }) {
  return (
    <I18nextProvider i18n={createSiteI18n(lng)}>
      <AreaPrism defaultArea={defaultArea} onAreaChange={onAreaChange} />
    </I18nextProvider>
  );
}

function serverDom(lng: SiteLocale): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = renderToString(<Prism lng={lng} />);
  return root;
}

const TEXTS = {
  it: {
    title: 'Cosa gestisci?',
    areas: ['Affitti brevi', 'Affitti lunghi', 'Agenzia o property manager', 'Fornitore'],
    live: 'Stai guardando: ',
    facts: ['4 agenti AI pronti da attivare', 'scadenze di 6 e 24 ore', 'Canoni pagati online con Stripe', 'precompila commissioni', 'seguite fino alla fine'],
    caption: "Schermate registrate dall'app con dati di esempio.",
  },
  en: {
    title: 'What do you manage?',
    areas: ['Short-term rentals', 'Long-term rentals', 'Agency or property manager', 'Supplier'],
    live: 'Now showing: ',
    facts: ['4 AI agents ready to switch on', '6- and 24-hour deadlines', 'Rent paid online with Stripe', 'prefills commission', 'followed to the end'],
    caption: 'Screens recorded from the app with sample data.',
  },
} as const;

const turn = () => (document.querySelector('.cz-prism') as HTMLElement).style.getPropertyValue('--turn');
const shownPanel = () => [...document.querySelectorAll<HTMLElement>('.cz-prism-panel')].filter((panel) => !panel.hidden).map((panel) => panel.dataset.area);
const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('AreaPrism (home «Cosa gestisci?»)', () => {
  it.each(['it', 'en'] as const)('render_%s_asksTheQuestionWithFourRadiosAndShortChecked', (lng) => {
    const root = serverDom(lng);
    const texts = TEXTS[lng];
    const radios = [...root.querySelectorAll<HTMLInputElement>('input[type=radio]')];

    expect(root.querySelector('fieldset > legend > h2')?.textContent).toBe(texts.title);
    expect(radios.map((radio) => radio.value)).toEqual(['short', 'long', 'agency', 'supplier']);
    expect(radios.filter((radio) => radio.hasAttribute('checked')).map((radio) => radio.value)).toEqual(['short']);
    for (const radio of radios) {
      expect(root.querySelector(`#${CSS.escape(radio.getAttribute('aria-labelledby')!)}`)?.textContent).toBe(texts.areas[radios.indexOf(radio)]);
    }
    expect(root.querySelector('.cz-prism-live')?.textContent).toBe(`${texts.live}${texts.areas[0]}`);
    expect(root.querySelector('figcaption')?.textContent).toBe(texts.caption);
  });

  it.each(['it', 'en'] as const)('render_%s_keepsEveryPanelAndLinkInTheHtmlWithoutPricesOrRawKeys', (lng) => {
    const html = renderToString(<Prism lng={lng} />);
    const root = serverDom(lng);
    const panels = [...root.querySelectorAll<HTMLElement>('.cz-prism-panel')];

    expect(panels.map((panel) => panel.dataset.area)).toEqual(['short', 'long', 'agency', 'supplier']);
    expect(panels.filter((panel) => panel.hasAttribute('hidden')).map((panel) => panel.dataset.area)).toEqual(['long', 'agency', 'supplier']);
    for (const href of ['/affitti-brevi#demo', '/affitti-lunghi#demo', '/affitti-brevi', '/affitti-lunghi', '/per-i-fornitori', '#prezzi']) {
      expect(html, `${lng} ${href}`).toContain(`href="${href}"`);
    }
    for (const fact of TEXTS[lng].facts) expect(root.textContent, `${lng} ${fact}`).toContain(fact);
    expect(html).not.toContain('€');
    expect(html).not.toMatch(/site\.[a-zA-Z]+\.[a-zA-Z]/);
  });

  it.each(['it', 'en'] as const)('render_%s_usesTheFourRealScreensAndDescribesOnlyTheFaceShown', (lng) => {
    const root = serverDom(lng);
    const images = [...root.querySelectorAll('img')];

    expect(images.map((image) => image.getAttribute('src'))).toEqual([
      '/site/ai/cockpit.webp',
      '/site/ai/long-lease.webp',
      '/site/ai/mandate.webp',
      '/site/ai/supplier-requests.webp',
    ]);
    for (const image of images) {
      expect(image.getAttribute('width')).toBe('1600');
      expect(image.getAttribute('height')).toBe('1000');
      expect(image.getAttribute('loading')).toBe('lazy');
    }
    expect(images[0].getAttribute('alt')).toMatch(lng === 'it' ? /^Il Cruscotto degli affitti brevi/ : /^The short-term rentals dashboard/);
    expect(images.slice(1).map((image) => image.getAttribute('alt'))).toEqual(['', '', '']);
    const faces = [...root.querySelectorAll('.cz-prism__face')];
    expect(faces.map((face) => face.getAttribute('aria-hidden'))).toEqual([null, 'true', 'true', 'true']);
  });

  it('render_withoutJavaScript_startsOnTheFirstFaceAndLetsTheStylesheetFollowTheRadios', () => {
    const root = serverDom('it');
    const css = readFileSync(join(process.cwd(), 'src/site/styles/cz-prism.css'), 'utf8');

    const fallback = css.slice(css.indexOf('@media (scripting: none)'));

    expect(root.querySelector('.cz-prism')?.getAttribute('style')).toBe('--turn:0');
    expect(root.querySelector('.cz-prism-band')?.hasAttribute('data-turned')).toBe(false);
    ['short', 'long', 'agency', 'supplier'].forEach((area, index) => {
      const checked = `.cz-prism-band:has([value='${area}']:checked)`;
      expect(fallback, area).toContain(`${checked} .cz-prism {\n    --turn: ${index} !important;`);
      expect(fallback, area).toContain(`${checked} .cz-prism-panel[data-area='${area}']`);
    });
  });

  it('render_twice_givesTheSameHtml', () => {
    expect(renderToString(<Prism lng="it" />)).toBe(renderToString(<Prism lng="it" />));
    expect(renderToString(<Prism lng="en" />)).toBe(renderToString(<Prism lng="en" />));
  });

  it('render_withADefaultArea_turnsToItWithoutReportingAChange', () => {
    const onAreaChange = vi.fn();
    render(<Prism defaultArea="supplier" onAreaChange={onAreaChange} />);

    expect(screen.getByRole('radio', { name: 'Fornitore' })).toBeChecked();
    expect(turn()).toBe('3');
    expect(shownPanel()).toEqual(['supplier']);
    expect(onAreaChange).not.toHaveBeenCalled();
  });

  it('choose_long_turnsOneFaceAndShowsItsPanelImageAndName', () => {
    const onAreaChange = vi.fn();
    render(<Prism onAreaChange={onAreaChange} />);

    choose('Affitti lunghi');

    expect(turn()).toBe('1');
    expect(shownPanel()).toEqual(['long']);
    expect(document.querySelector('.cz-prism-live')).toHaveTextContent('Stai guardando: Affitti lunghi');
    expect(screen.getByRole('img')).toHaveAttribute('src', '/site/ai/long-lease.webp');
    expect(document.querySelector('.cz-prism-band')).toHaveAttribute('data-turned');
    expect(onAreaChange).toHaveBeenCalledExactlyOnceWith('long');
  });

  it('choose_shortAfterSupplier_takesOneStepForwardNotThreeBack', () => {
    render(<Prism />);

    choose('Fornitore');
    expect(turn()).toBe('-1');
    choose('Affitti brevi');
    expect(turn()).toBe('0');

    choose('Affitti lunghi');
    choose('Agenzia o property manager');
    choose('Fornitore');
    choose('Affitti brevi');
    expect(turn()).toBe('4');
    expect(shownPanel()).toEqual(['short']);
  });

  it('choose_theOppositeFace_turnsHalfway', () => {
    render(<Prism />);

    choose('Agenzia o property manager');

    expect(turn()).toBe('2');
    expect(screen.getByRole('link', { name: 'Vedi i prezzi Agency' })).toHaveAttribute('href', '#prezzi');
  });

  it('keyboard_nativeRadioGroup_movesTheSelectionAndKeepsTheFocus', () => {
    render(<Prism />);
    const group = screen.getByRole('group', { name: 'Cosa gestisci?' });
    const radios = within(group).getAllByRole('radio');

    expect(new Set(radios.map((radio) => radio.getAttribute('name'))).size).toBe(1);
    expect(radios.every((radio) => !radio.hasAttribute('tabindex'))).toBe(true);
    expect(radios[1]).toHaveAccessibleDescription('contratti 4+4, 3+2 e transitori');

    radios[0].focus();
    expect(document.activeElement).toBe(radios[0]);
    // jsdom has no arrow-key behaviour for radios: a browser focuses the next radio and checks it, which fires click.
    fireEvent.keyDown(radios[0], { key: 'ArrowDown' });
    radios[1].focus();
    fireEvent.click(radios[1]);

    expect(document.activeElement).toBe(radios[1]);
    expect(radios[1]).toBeChecked();
    expect(turn()).toBe('1');
    expect(document.querySelector('.cz-prism-live')).toHaveAttribute('aria-live', 'polite');
  });

  it('render_client_hasNoAxeViolations', async () => {
    const { container } = render(<Prism lng="en" />);

    choose('Supplier');

    await expectNoAxeViolations(container);
  });

  it('hydrate_serverHtml_matchesAndThenTurnsOnClick', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Prism lng="it" />);
    document.body.appendChild(container);

    const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const recoverable = vi.fn();
    try {
      await act(async () => {
        hydrateRoot(container, <Prism lng="it" />, { onRecoverableError: recoverable });
      });
      await act(async () => {
        fireEvent.click(within(container).getByRole('radio', { name: 'Fornitore' }));
      });
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    }

    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect((container.querySelector('.cz-prism') as HTMLElement).style.getPropertyValue('--turn')).toBe('-1');
  });
});
