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
import { AssistantSandbox } from '../components/assistant-sandbox';

function Sandbox({ lng = 'it', id }: { lng?: SiteLocale; id?: string }) {
  return (
    <I18nextProvider i18n={createSiteI18n(lng)}>
      <AssistantSandbox id={id} />
    </I18nextProvider>
  );
}

function serverDom(lng: SiteLocale): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = renderToString(<Sandbox lng={lng} />);
  return root;
}

const GERMAN = 'Hallo! Wir kommen gegen 22 Uhr an, ist ein später Check-in möglich? Und gibt es einen Parkplatz in der Nähe?';
const DRAFT = 'Hallo Lukas! Ja, ein später Check-in ist kein Problem';

const TEXTS = {
  it: {
    title: "Prova l'assistente",
    label: 'Simulazione con testi di esempio',
    legend: 'Messaggi degli ospiti',
    notice: 'Questa bozza è scritta da un modello di intelligenza artificiale. Non parte nulla senza la tua approvazione.',
    translate: 'Traduci',
    original: "Mostra l'originale",
    translation: 'Ciao! Arriviamo verso le 22',
    prepare: 'Prepara la bozza',
    draftTitle: "Bozza dell'assistente",
    situation: 'Orario di check-in',
    confidence: 'Alta affidabilità',
    approve: 'Approva e invia',
    edit: 'Modifica',
    reject: 'Rifiuta',
    another: 'Scegli un altro messaggio',
    field: 'Testo della risposta',
    edited: 'Modificata da te',
    sent: 'Inviata da te',
    discarded: 'Bozza scartata: non parte nulla',
    todo: 'Da fare — richiesta delicata',
    todoText: "L'assistente non prepara una risposta: ti segnala il messaggio perché decida tu.",
    note: "i codici di accesso non passano mai dall'AI",
  },
  en: {
    title: 'Try the assistant',
    label: 'Simulation with example texts',
    legend: 'Guest messages',
    notice: 'This draft is written by an AI model. Nothing is sent without your approval.',
    translate: 'Translate',
    original: 'Show original',
    translation: "Hello! We'll arrive around 10 pm",
    prepare: 'Prepare the draft',
    draftTitle: 'Assistant draft',
    situation: 'Check-in time',
    confidence: 'High confidence',
    approve: 'Approve and send',
    edit: 'Edit',
    reject: 'Reject',
    another: 'Pick another message',
    field: 'Reply text',
    edited: 'Edited by you',
    sent: 'Sent by you',
    discarded: 'Draft discarded: nothing is sent',
    todo: 'To do — sensitive request',
    todoText: 'The assistant does not draft a reply: it flags the message so you decide.',
    note: 'access codes never pass through the AI',
  },
} as const;

const shownCard = () => document.querySelector<HTMLElement>('.cz-sbx-card:not([hidden])')!;
const face = (side: 'front' | 'back') => shownCard().querySelector<HTMLElement>(`.cz-sbx-face--${side}`)!;
const live = () => document.querySelector('.cz-sbx-live')!;
const press = (name: string) => fireEvent.click(within(shownCard()).getByRole('button', { name }));

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('AssistantSandbox («Prova l\'assistente» on /pms-ai)', () => {
  it.each(['it', 'en'] as const)('render_%s_showsTheLabelledSimulationWithOneRadioPerMessage', (lng) => {
    const root = serverDom(lng);
    const texts = TEXTS[lng];
    const radios = [...root.querySelectorAll<HTMLInputElement>('input[type=radio]')];

    expect(root.querySelector('section')?.id).toBe('prova');
    expect(root.querySelector('h2')?.textContent).toBe(texts.title);
    expect(root.querySelector('legend')?.textContent).toBe(texts.legend);
    expect(radios.length).toBeGreaterThanOrEqual(2);
    expect(radios.map((radio) => radio.value)).toEqual(['lukas', 'marco']);
    expect(radios.filter((radio) => radio.hasAttribute('checked')).map((radio) => radio.value)).toEqual(['lukas']);
    expect(root.querySelectorAll('.cz-sbx-card')).toHaveLength(radios.length);
    expect(root.querySelector('.cz-sbx-label')?.textContent).toBe(texts.label);
    expect(root.querySelector('.cz-sbx-notice')?.textContent).toBe(texts.notice);
    expect(root.querySelector('.cz-sbx-live')?.getAttribute('aria-live')).toBe('polite');
  });

  it.each(['it', 'en'] as const)('render_%s_showsTheFrontAndKeepsTheBackInertAndHidden', (lng) => {
    const root = serverDom(lng);
    const card = root.querySelector<HTMLElement>('.cz-sbx-card[data-message="lukas"]')!;
    const front = card.querySelector('.cz-sbx-face--front')!;
    const back = card.querySelector('.cz-sbx-face--back')!;

    expect(card.hasAttribute('hidden')).toBe(false);
    expect(root.querySelector('.cz-sbx-card[data-message="marco"]')?.hasAttribute('hidden')).toBe(true);
    expect(front.hasAttribute('inert')).toBe(false);
    expect(front.hasAttribute('aria-hidden')).toBe(false);
    expect(back.hasAttribute('inert')).toBe(true);
    expect(back.getAttribute('aria-hidden')).toBe('true');
    expect(card.querySelector('.cz-sbx-flipper')?.getAttribute('data-face')).toBe('front');
    expect(front.querySelector('.cz-sbx-bubble [lang="de"]')?.textContent).toBe(GERMAN);
    expect(back.querySelector('.cz-sbx-box [lang="de"]')?.textContent).toContain(DRAFT);
  });

  it.each(['it', 'en'] as const)('render_%s_hasNoRawKeysNoPricesAndTheSameHtmlTwice', (lng) => {
    const html = renderToString(<Sandbox lng={lng} />);

    expect(html).not.toMatch(/site\.[a-zA-Z]+\.[a-zA-Z]/);
    expect(html).not.toContain('€');
    expect(html).not.toContain('data-swapped');
    expect(renderToString(<Sandbox lng={lng} />)).toBe(html);
  });

  it('render_withAnId_usesItAsTheAnchor', () => {
    render(<Sandbox id="sandbox" />);

    expect(document.querySelector('section')).toHaveAttribute('id', 'sandbox');
  });

  it('render_withoutJavaScript_keepsTranslationsInTheHtmlAndLetsTheStylesheetFollowTheRadios', () => {
    const root = serverDom('it');
    const css = readFileSync(join(process.cwd(), 'src/site/styles/cz-sbx.css'), 'utf8');
    const fallback = css.slice(css.indexOf('@media (scripting: none)'));

    expect(root.querySelector('.cz-sbx-card[data-message="lukas"] .cz-sbx-translation [lang="it"]')?.textContent).toContain('Arriviamo verso le 22');
    expect(root.querySelector('.cz-sbx-card[data-message="marco"] .cz-sbx-task__title')?.textContent).toBe(TEXTS.it.todo);
    for (const key of ['lukas', 'marco']) {
      expect(fallback, key).toContain(`.cz-sbx:has([value='${key}']:checked) .cz-sbx-card:not([data-message='${key}'])`);
      expect(fallback, key).toContain(`.cz-sbx:has([value='${key}']:checked) .cz-sbx-card[data-message='${key}']`);
    }
  });

  it.each(['it', 'en'] as const)('translate_%s_swapsTheGuestTextAndBack', (lng) => {
    const texts = TEXTS[lng];
    render(<Sandbox lng={lng} />);
    const bubble = face('front').querySelector('.cz-sbx-bubble')!;

    press(texts.translate);

    expect(within(shownCard()).getByRole('button', { name: texts.original })).toBeInTheDocument();
    expect(bubble.querySelector(`[lang="${lng}"]`)).toHaveTextContent(texts.translation);
    expect(bubble.querySelector('[lang="de"]')).not.toBeVisible();
    expect(bubble.querySelector('.cz-sbx-swap')).toHaveAttribute('data-swapped');

    press(texts.original);

    expect(bubble.querySelector('[lang="de"]')).toBeVisible();
    expect(within(shownCard()).getByRole('button', { name: texts.translate })).toBeInTheDocument();
  });

  it.each(['it', 'en'] as const)('prepare_%s_turnsTheCardAndMovesTheFocusToTheDraftHeading', (lng) => {
    const texts = TEXTS[lng];
    render(<Sandbox lng={lng} />);

    press(texts.prepare);

    expect(face('back')).not.toHaveAttribute('inert');
    expect(face('back')).not.toHaveAttribute('aria-hidden');
    expect(face('front')).toHaveAttribute('inert');
    expect(face('front')).toHaveAttribute('aria-hidden', 'true');
    expect(shownCard().querySelector('.cz-sbx-flipper')).toHaveAttribute('data-face', 'back');
    expect(document.activeElement).toBe(within(face('back')).getByRole('heading', { name: texts.draftTitle }));
    expect(face('back')).toHaveTextContent(`${texts.situation}`);
    expect(face('back')).toHaveTextContent(texts.confidence);
    expect(face('back')).toHaveTextContent(texts.note);
  });

  it.each(['it', 'en'] as const)('approve_%s_announcesSentByYouAndOffersAnotherMessage', (lng) => {
    const texts = TEXTS[lng];
    render(<Sandbox lng={lng} />);

    press(texts.prepare);
    press(texts.approve);

    expect(live()).toHaveTextContent(texts.sent);
    expect(shownCard().querySelector('.cz-sbx-stamp')).toHaveTextContent(texts.sent);
    expect(within(shownCard()).queryByRole('button', { name: texts.approve })).toBeNull();
    expect(document.activeElement).toBe(within(shownCard()).getByRole('button', { name: texts.another }));
  });

  it('reject_dimsTheDraftAndSaysNothingIsSent', () => {
    render(<Sandbox />);

    press(TEXTS.it.prepare);
    press(TEXTS.it.reject);

    expect(live()).toHaveTextContent(TEXTS.it.discarded);
    expect(shownCard().querySelector('.cz-sbx-draft')).toHaveAttribute('data-outcome', 'discarded');
    expect(shownCard().querySelector('.cz-sbx-stamp')).toBeNull();
    expect(document.activeElement).toBe(within(shownCard()).getByRole('button', { name: TEXTS.it.another }));
  });

  it('edit_turnsTheDraftIntoALabelledFieldAndSendsTheEditedText', () => {
    render(<Sandbox />);

    press(TEXTS.it.prepare);
    press(TEXTS.it.edit);
    const field = within(shownCard()).getByRole('textbox', { name: TEXTS.it.field });

    expect(document.activeElement).toBe(field);
    expect(field).toHaveAttribute('lang', 'de');
    expect((field as HTMLTextAreaElement).value).toContain(DRAFT);
    expect(within(shownCard()).queryByRole('button', { name: TEXTS.it.edit })).toBeNull();

    fireEvent.change(field, { target: { value: 'Hallo Lukas! Bis Samstag.' } });
    press(TEXTS.it.approve);

    expect(live()).toHaveTextContent(TEXTS.it.sent);
    expect(shownCard().querySelector('.cz-sbx-box [lang="de"]')).toHaveTextContent('Hallo Lukas! Bis Samstag.');
    expect(face('back')).toHaveTextContent(TEXTS.it.edited);
  });

  it.each(['it', 'en'] as const)('chooseTheSensitiveMessage_%s_showsADaFareCardAndNoApproveButton', (lng) => {
    const texts = TEXTS[lng];
    render(<Sandbox lng={lng} />);

    fireEvent.click(screen.getByRole('radio', { name: 'Marco Rinaldi' }));

    expect(shownCard()).toHaveAttribute('data-message', 'marco');
    expect(face('front').querySelector('.cz-sbx-bubble [lang="it"]')).toHaveTextContent('Il riscaldamento non funziona da ieri sera');
    if (lng === 'it') expect(within(face('front')).queryByRole('button', { name: texts.translate })).toBeNull();
    else expect(within(face('front')).getByRole('button', { name: texts.translate })).toBeInTheDocument();

    press(texts.prepare);

    expect(document.activeElement).toBe(within(face('back')).getByRole('heading', { name: texts.todo }));
    expect(face('back')).toHaveTextContent(texts.todoText);
    expect(within(shownCard()).queryByRole('button', { name: texts.approve })).toBeNull();
    expect(within(shownCard()).queryByRole('textbox')).toBeNull();
    expect(face('back').querySelector('.cz-sbx-task__quote [lang="it"]')).toHaveTextContent('Il riscaldamento');
  });

  it('another_afterSending_movesToTheNextMessageAndFocusesItsRadio', () => {
    render(<Sandbox />);

    press(TEXTS.it.prepare);
    press(TEXTS.it.approve);
    press(TEXTS.it.another);

    const marco = screen.getByRole('radio', { name: 'Marco Rinaldi' });
    expect(marco).toBeChecked();
    expect(document.activeElement).toBe(marco);
    expect(shownCard()).toHaveAttribute('data-message', 'marco');
    expect(face('front')).not.toHaveAttribute('inert');
    expect(live()).toHaveTextContent('');
  });

  it('chooseAnotherMessage_resetsTheCardToItsFront', () => {
    render(<Sandbox />);

    press(TEXTS.it.prepare);
    fireEvent.click(screen.getByRole('radio', { name: 'Marco Rinaldi' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Lukas Weber' }));

    expect(shownCard().querySelector('.cz-sbx-flipper')).toHaveAttribute('data-face', 'front');
    expect(face('back')).toHaveAttribute('inert');
  });

  it('keyboard_nativeControlsOnlyAndTheWholeFlowWorksWithoutAPointer', () => {
    render(<Sandbox />);
    const group = screen.getByRole('group', { name: TEXTS.it.legend });
    const radios = within(group).getAllByRole('radio');

    expect(new Set(radios.map((radio) => radio.getAttribute('name'))).size).toBe(1);
    expect(radios[0]).toHaveAccessibleDescription(GERMAN);
    expect(document.querySelectorAll('[tabindex]:not([tabindex="-1"])')).toHaveLength(0);
    expect(document.querySelectorAll('.cz-sbx-face button').length).toBeGreaterThan(0);
    for (const button of document.querySelectorAll('.cz-sbx-face button')) expect(button).toHaveAttribute('type', 'button');

    // jsdom has no default action for Enter on a button: a browser fires click on it, which is what the steps below do.
    const prepare = within(shownCard()).getByRole('button', { name: TEXTS.it.prepare });
    prepare.focus();
    fireEvent.click(prepare);
    const approve = within(shownCard()).getByRole('button', { name: TEXTS.it.approve });
    approve.focus();
    fireEvent.click(approve);

    expect(live()).toHaveTextContent(TEXTS.it.sent);
    expect(document.activeElement).toHaveTextContent(TEXTS.it.another);
  });

  it('everyGuestText_carriesItsLanguage', () => {
    render(<Sandbox lng="en" />);

    expect(document.querySelector('.cz-sbx-option[data-message="lukas"] .cz-sbx-option__line')).toHaveAttribute('lang', 'de');
    expect(document.querySelector('.cz-sbx-option[data-message="marco"] .cz-sbx-option__line')).toHaveAttribute('lang', 'it');
    press(TEXTS.en.prepare);
    press(TEXTS.en.translate);
    expect(shownCard().querySelector('.cz-sbx-box .cz-sbx-translation [lang="en"]')).toHaveTextContent('Hello Lukas! Yes, a late check-in is no problem');
  });

  it('wholeFlow_neverCallsTheNetwork', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<Sandbox />);

    press(TEXTS.it.translate);
    press(TEXTS.it.prepare);
    press(TEXTS.it.edit);
    press(TEXTS.it.reject);
    press(TEXTS.it.another);
    press(TEXTS.it.prepare);
    press(TEXTS.it.another);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('render_client_hasNoAxeViolationsOnEitherFace', async () => {
    const { container } = render(<Sandbox lng="en" />);

    await expectNoAxeViolations(container);
    press(TEXTS.en.prepare);
    press(TEXTS.en.edit);
    await expectNoAxeViolations(container);
  });

  it('hydrate_serverHtml_matchesAndThenTurnsOnClick', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Sandbox lng="it" />);
    document.body.appendChild(container);

    const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const recoverable = vi.fn();
    try {
      await act(async () => {
        hydrateRoot(container, <Sandbox lng="it" />, { onRecoverableError: recoverable });
      });
      await act(async () => {
        press(TEXTS.it.prepare);
      });
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    }

    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect(face('back')).not.toHaveAttribute('inert');
    expect(document.activeElement).toHaveTextContent(TEXTS.it.draftTitle);
  });
});
