import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { tabTo } from '@/test/keyboard';
import { LOCALE_STORAGE_KEY } from '@/i18n/locale-storage';
import { createSiteI18n, type SiteLocale } from '../site-i18n';
import type { SiteLegal } from '../site-config';
import type { SitePageId } from '../site-pages';
import { InviteBar, SiteHeader } from '../components/site-header';

const LEGAL: SiteLegal = { name: 'Esempio S.r.l.', vatId: 'IT01234567890', address: null, email: 'info@example.com' };
const NO_EMAIL: SiteLegal = { ...LEGAL, email: null };
const MAILTO = {
  it: 'mailto:info@example.com?subject=Richiesta%20di%20invito%20a%20CasaZen',
  en: 'mailto:info@example.com?subject=Invitation%20request%20for%20CasaZen',
} as const;
// jsdom gives a closed popover `display: none` and knows nothing of cz-reach.css, which shows the nav inline on wide screens.
const IN_NAV = { hidden: true } as const;

const TEXTS = {
  it: { ai: 'AI e automazioni', invite: 'Richiedi un invito', demo: 'Prova la demo', menu: 'Menu', close: 'Chiudi il menu', nav: 'Menu principale', bar: 'Azioni rapide', barText: 'Su invito · 0% di commissioni CasaZen', inviteOnly: 'Accesso su invito', language: 'English' },
  en: { ai: 'AI and automation', invite: 'Request an invite', demo: 'Try the demo', menu: 'Menu', close: 'Close menu', nav: 'Main menu', bar: 'Quick actions', barText: 'Invite only · 0% CasaZen commission', inviteOnly: 'Invite-only access', language: 'Italiano' },
} as const;

interface PageProps {
  lng?: SiteLocale;
  legal?: SiteLegal;
  showLogin?: boolean;
  current?: SitePageId;
}

function Page({ lng = 'it', legal = LEGAL, showLogin = false, current = 'home' }: PageProps) {
  return (
    <I18nextProvider i18n={createSiteI18n(lng)}>
      <SiteHeader current={current} legal={legal} showLogin={showLogin} />
      <main>
        <section id="hero">Hero</section>
        <section id="invito">
          <form action="/search" method="get">
            <label htmlFor="where">Dove</label>
            <input id="where" name="where" />
          </form>
        </section>
      </main>
      <InviteBar legal={legal} current={current} />
      <footer>Footer</footer>
    </I18nextProvider>
  );
}

function serverDom(props: PageProps = {}): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = renderToString(<Page {...props} />);
  return root;
}

interface FakeObserver {
  callback: IntersectionObserverCallback;
  options?: IntersectionObserverInit;
  targets: Element[];
}

let observers: FakeObserver[] = [];

class FakeIntersectionObserver {
  private readonly record: FakeObserver;

  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.record = { callback, options, targets: [] };
    observers.push(this.record);
  }

  observe(target: Element) {
    this.record.targets.push(target);
  }

  disconnect() {
    this.record.targets = [];
  }
}

function intersect(target: Element | null, isIntersecting: boolean) {
  const observer = observers.find((candidate) => target && candidate.targets.includes(target));
  if (!observer || !target) throw new Error('target not observed');
  act(() => observer.callback([{ target, isIntersecting } as IntersectionObserverEntry], observer as unknown as IntersectionObserver));
}

const bar = () => document.querySelector('aside') as HTMLElement;
const nav = () => document.querySelector('header nav#cz-reach-menu') as HTMLElement;

const sharedObserver = globalThis.IntersectionObserver;

beforeEach(() => {
  observers = [];
  globalThis.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  document.body.innerHTML = '';
  document.documentElement.lang = '';
  localStorage.clear();
  globalThis.IntersectionObserver = sharedObserver;
  vi.restoreAllMocks();
});

describe('SiteHeader and InviteBar (site-header-invite)', () => {
  it.each(['it', 'en'] as const)('render_%s_showsTheNavOnceWithBothCallsToActionAndNoRawKeys', (lng) => {
    const root = serverDom({ lng });
    const texts = TEXTS[lng];
    const header = root.querySelector('header')!;
    const html = root.innerHTML;

    expect(header.querySelectorAll('nav')).toHaveLength(2);
    expect(header.querySelector('nav.cz-reach-nav')?.getAttribute('aria-label')).toBe(texts.nav);
    expect(header.querySelector('a[href="/pms-ai"]')?.textContent).toBe(texts.ai);
    expect(header.querySelectorAll('a[href="/pms-ai"]')).toHaveLength(1);
    expect(header.querySelectorAll('a[href="/#prezzi"]')).toHaveLength(1);
    expect(header.querySelectorAll('a[href="/search"]')).toHaveLength(1);
    const search = header.querySelector('.cz-switcher a[href="/search"]');
    expect(search?.textContent).toBe(lng === 'it' ? 'Cerca casa' : 'Find a home');
    expect(search?.closest('[popover], details')).toBeNull();
    expect(header.querySelectorAll('details')).toHaveLength(1);
    expect(header.querySelector('.cz-switcher a[aria-current="location"][href="/"]')?.textContent).toBe(lng === 'it' ? 'Gestionale' : 'For hosts');
    expect(header.querySelector('summary')?.textContent).toBe(lng === 'it' ? 'Prodotto' : 'Product');
    expect(header.querySelector('details a[href="/#gestionale"]')).toBeNull();
    expect(header.querySelector('details a[href="/pms-ai"]')).not.toBeNull();
    expect(header.querySelector('details a[href="/funzionalita"]')).not.toBeNull();
    expect(header.querySelectorAll('.cz-reach-links > li')).toHaveLength(3);
    expect(header.querySelector('.cz-reach-links > li > a[href="/p/affitti-brevi"]')).not.toBeNull();
    for (const path of ['/affitti-brevi', '/affitti-lunghi', '/per-i-fornitori', '/funzionalita', '/p/affitti-brevi']) {
      expect(header.querySelectorAll(`nav a[href="${path}"]`), path).toHaveLength(1);
    }
    expect(within(header).getAllByRole('link', { name: texts.invite, ...IN_NAV }).map((link) => link.getAttribute('href'))).toEqual([MAILTO[lng]]);
    expect(within(header).getAllByRole('link', { name: texts.demo, ...IN_NAV }).map((link) => link.getAttribute('href'))).toEqual(['/affitti-brevi#demo']);
    expect(header.querySelector('.cz-reach-lang')?.textContent).toContain(texts.language);
    expect(header.querySelector('.cz-reach-menu-btn')?.textContent).toBe(texts.menu);
    expect(header.querySelector('.cz-reach-close')?.textContent).toBe(texts.close);

    const aside = root.querySelector('aside')!;
    expect(aside.getAttribute('aria-label')).toBe(texts.bar);
    expect(aside.textContent).toContain(texts.barText);
    expect(within(aside).getByRole('link', { name: texts.invite }).getAttribute('href')).toBe(MAILTO[lng]);
    expect(within(aside).getByRole('link', { name: texts.demo }).getAttribute('href')).toBe('/affitti-brevi#demo');

    expect(html).not.toMatch(/site\.[a-z]+\.[A-Za-z]/);
    expect(html).not.toMatch(/href="\/(signup|register|prezzi)/);
    expect(header.querySelector('a[href="/login"]')).toBeNull();
  });

  it('render_withLogin_linksItOnceInTheNav', () => {
    const header = serverDom({ showLogin: true }).querySelector('header')!;
    expect(header.querySelectorAll('a[href="/login"]')).toHaveLength(1);
    expect(header.querySelector('nav a[href="/login"]')?.textContent).toBe('Accedi');
  });

  it.each(['it', 'en'] as const)('render_%s_withoutAContactAddress_saysAccessIsByInvitationAndOffersOnlyTheDemo', (lng) => {
    const root = serverDom({ lng, legal: NO_EMAIL });
    const texts = TEXTS[lng];

    expect(root.innerHTML).not.toContain('mailto:');
    expect(root.querySelector('header nav#cz-reach-menu')?.textContent).toContain(texts.inviteOnly);
    expect(root.querySelector('aside p')?.textContent).toBe(texts.inviteOnly);
    expect(within(root.querySelector('aside')!).getAllByRole('link').map((link) => link.textContent)).toEqual([texts.demo]);
    expect(within(root.querySelector('header')!).getAllByRole('link', { name: texts.demo, ...IN_NAV })).toHaveLength(1);
    expect(root.querySelector('header')?.textContent).not.toContain(texts.invite);
    expect(root.querySelector('header')?.textContent).not.toContain(texts.barText);
  });

  it('render_onTheLongRentPage_offersTheLongRentDemoAndMarksSolutions', () => {
    const header = serverDom({ current: 'longRent' }).querySelector('header')!;
    expect(header.querySelector('.cz-reach-drop a[href$="#demo"]')?.getAttribute('href')).toBe('/affitti-lunghi#demo');
    expect(header.querySelector('summary')?.hasAttribute('data-current')).toBe(true);
    expect(header.querySelector('a[href="/affitti-lunghi"]')?.getAttribute('aria-current')).toBe('page');
  });

  it('serverHtml_worksWithoutJavaScript_popoverMenuAndHiddenBar', () => {
    const html = renderToString(<Page />);
    const root = serverDom();
    const menu = root.querySelector('nav#cz-reach-menu')!;
    const buttons = [...root.querySelectorAll('button[popovertarget="cz-reach-menu"]')];

    expect(menu.getAttribute('popover')).toBe('auto');
    expect(buttons.map((button) => button.getAttribute('popovertargetaction'))).toEqual(['hide', null]);
    expect(root.querySelector('header details > summary')).not.toBeNull();
    expect(root.querySelector('aside')?.hasAttribute('data-show')).toBe(false);
    expect(root.querySelector('aside')?.hasAttribute('hidden')).toBe(false);
    expect(html).not.toContain('data-scrolled');
  });

  it('domOrder_keepsSearchBeforeTheMenuAndTheBarBeforeTheFooter', () => {
    const root = serverDom();
    const searchLink = root.querySelector('header a[href="/search"]')!;
    const menuButton = root.querySelector('.cz-reach-menu-btn')!;
    expect(searchLink.compareDocumentPosition(menuButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(root.querySelector('main')!.compareDocumentPosition(root.querySelector('aside')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('languageButton_switchesTheSiteToEnglishAndRemembersIt', () => {
    render(<Page />);
    fireEvent.click(screen.getByRole('button', { name: 'English', ...IN_NAV }));

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(nav().getAttribute('aria-label')).toBe('Main menu');
    expect(screen.getByRole('button', { name: 'Italiano', description: 'Switch to Italian', ...IN_NAV })).toBeTruthy();
  });

  it('solutions_closeWithEscapeBackOnTheirSummaryOrWithAClickOutside', () => {
    render(<Page />);
    const details = document.querySelector('header details') as HTMLDetailsElement;
    const summary = details.querySelector('summary') as HTMLElement;

    tabTo(summary);
    fireEvent.click(summary);
    expect(details.open).toBe(true);
    act(() => within(details).getByRole('link', { name: 'Affitti lunghi', ...IN_NAV }).focus());
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(details.open).toBe(false);
    expect(document.activeElement).toBe(summary);

    fireEvent.click(summary);
    expect(details.open).toBe(true);
    fireEvent.pointerDown(within(details).getByRole('link', { name: 'Affitti brevi', ...IN_NAV }));
    expect(details.open).toBe(true);
    fireEvent.pointerDown(document.querySelector('main')!);
    expect(details.open).toBe(false);
  });

  it('escape_hidesTheHintsOfTheCallsToActionUntilFocusMoves', () => {
    render(<Page />);
    const header = document.querySelector('header')!;
    const invite = within(nav()).getByRole('link', { name: 'Richiedi un invito', ...IN_NAV });
    tabTo(invite);
    expect(invite.getAttribute('aria-describedby')).toBe('cz-reach-tip-invite');
    expect(document.getElementById('cz-reach-tip-invite')?.textContent).toContain("Si apre un'e-mail");

    fireEvent.keyDown(invite, { key: 'Escape' });
    expect(header.hasAttribute('data-tips-off')).toBe(true);
    fireEvent.focusIn(within(nav()).getByRole('link', { name: 'Prova la demo', ...IN_NAV }));
    expect(header.hasAttribute('data-tips-off')).toBe(false);
  });

  it('menuLink_closesTheOpenSheet', () => {
    render(<Page />);
    const menu = nav();
    const hide = vi.fn();
    const matches = menu.matches.bind(menu);
    menu.matches = (selector: string) => selector === ':popover-open' || matches(selector);
    menu.hidePopover = hide;
    const link = within(menu).getByRole('link', { name: 'Prezzi', ...IN_NAV });
    link.addEventListener('click', (event) => event.preventDefault());

    const product = menu.querySelector('details')!;
    product.open = true;
    fireEvent.pointerDown(menu.querySelector('.cz-reach-lang')!);
    expect(product.open).toBe(true);
    fireEvent.click(link);
    expect(product.open).toBe(false);
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('scroll_marksTheHeaderForItsShadow', () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 0;
    });
    render(<Page />);
    const header = document.querySelector('header')!;
    expect(header.hasAttribute('data-scrolled')).toBe(false);

    Object.defineProperty(window, 'scrollY', { configurable: true, value: 240 });
    fireEvent.scroll(window);
    expect(header.hasAttribute('data-scrolled')).toBe(true);

    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    fireEvent.scroll(window);
    expect(header.hasAttribute('data-scrolled')).toBe(false);
  });

  it('inviteBar_showsAfterTheHeroAndHidesAtTheFinalCtaTheFooterAndWhileTyping', () => {
    render(<Page />);
    const hero = document.getElementById('hero');
    const invito = document.getElementById('invito');
    const footer = document.querySelector('footer');
    expect(bar().hasAttribute('data-show')).toBe(false);

    intersect(hero, false);
    expect(bar().hasAttribute('data-show')).toBe(true);

    intersect(invito, true);
    expect(bar().hasAttribute('data-show')).toBe(false);
    intersect(invito, false);
    expect(bar().hasAttribute('data-show')).toBe(true);

    intersect(footer, true);
    expect(bar().hasAttribute('data-show')).toBe(false);
    intersect(footer, false);

    const input = screen.getByLabelText('Dove');
    fireEvent.focusIn(input);
    expect(bar().hasAttribute('data-show')).toBe(false);
    fireEvent.focusOut(input, { relatedTarget: document.body });
    expect(bar().hasAttribute('data-show')).toBe(true);

    intersect(hero, true);
    expect(bar().hasAttribute('data-show')).toBe(false);
  });

  it('inviteBar_watchesTheFormsOfThePageAsWell', () => {
    render(<Page />);
    intersect(document.getElementById('hero'), false);
    intersect(document.querySelector('main form'), true);
    expect(bar().hasAttribute('data-show')).toBe(false);
  });

  it('inviteBar_withoutIntersectionObserver_staysHidden', () => {
    globalThis.IntersectionObserver = undefined as unknown as typeof IntersectionObserver;
    render(<Page />);
    expect(bar().hasAttribute('data-show')).toBe(false);
  });

  it.each(['it', 'en'] as const)('hydrate_%s_matchesTheServerHtml', async (lng) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Page lng={lng} showLogin />);
    document.body.appendChild(container);

    const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previous = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const recoverable = vi.fn();
    try {
      await act(async () => {
        hydrateRoot(container, <Page lng={lng} showLogin />, { onRecoverableError: recoverable });
      });
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previous;
    }

    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
  });

  it('accessibility_hasNoAxeViolations', async () => {
    const { container } = render(<Page showLogin />);
    await expectNoAxeViolations(container);
  });

  it('styles_keepTheHeaderHeightTokensAndAnimateOnlyWithoutAReducedMotionPreference', () => {
    const css = readFileSync(join(process.cwd(), 'src/site/styles/cz-reach.css'), 'utf8');
    expect(css).toMatch(/--cz-header-h:\s*4rem/);
    expect(css).toMatch(/--cz-header-h:\s*4\.5rem/);
    expect(css).toMatch(/\.cz-reach-nav\[popover\][^{]*\{[^}]*position:\s*static/);
    expect(css).toMatch(/min-width:\s*64rem/);
    expect(css).not.toMatch(/\binfinite\b/);
  });
});
