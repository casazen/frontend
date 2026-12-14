import { useEffect, useRef, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Globe, House, Menu, Sun, Wrench, X, type LucideIcon } from 'lucide-react';
import { CasaZenLogo } from '@/components/brand/casazen-mark';
import { SEO_HUB_PATH } from '@/features/public-seo/seo-paths';
import { LOCALE_STORAGE_KEY } from '@/i18n/locale-storage';
import { trackTour } from '@/lib/guided-demo/events';
import type { TourArea } from '@/lib/guided-demo/scenario';
import { tourEntry } from '@/lib/guided-demo/session';
import type { SiteLegal } from '../site-config';
import { inviteHref } from '../site-links';
import { SEARCH_PATH, sitePageById, type SitePageId } from '../site-pages';

const MENU_ID = 'cz-reach-menu';
const DEMO_TIP_ID = 'cz-reach-tip-demo';
const INVITE_TIP_ID = 'cz-reach-tip-invite';
const LANGUAGE_HINT_ID = 'cz-reach-lang-hint';

// Same width as the inline nav of cz-reach.css: below it the nav is the Menu sheet.
const INLINE_NAV_QUERY = '(min-width: 64rem)';

const SOLUTIONS: readonly { id: SitePageId; key: string; icon: LucideIcon }[] = [
  { id: 'shortRent', key: 'shortRent', icon: Sun },
  { id: 'longRent', key: 'longRent', icon: House },
  { id: 'suppliers', key: 'suppliers', icon: Wrench },
];

const PRICING_HREF = '/#prezzi';

const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

function isField(target: EventTarget | null): boolean {
  return target instanceof Element && target.matches(FIELD);
}

function popoverOpen(element: HTMLElement): boolean {
  try {
    return element.matches(':popover-open');
  } catch {
    return false;
  }
}

function demoArea(current: SitePageId): TourArea {
  return current === 'longRent' ? 'long' : 'short';
}

function DemoLink({ area, className, describedBy }: { area: TourArea; className: string; describedBy?: string }) {
  const { t } = useTranslation();
  return (
    <a href={tourEntry(area)} className={className} aria-describedby={describedBy} onClick={() => trackTour('demo_enter', area)}>
      {t('site.reach.cta.demo')}
    </a>
  );
}

export function SiteHeader({ current, legal, showLogin }: { current: SitePageId; legal: SiteLegal; showLogin: boolean }) {
  const { t, i18n } = useTranslation();
  const headerRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const invite = inviteHref(legal.email, t('site.reach.cta.subject'));
  const area = demoArea(current);
  const solutionsCurrent = SOLUTIONS.some((item) => item.id === current);
  const otherLanguage = i18n.language === 'en' ? 'it' : 'en';

  useEffect(() => {
    const header = headerRef.current;
    const nav = navRef.current;
    if (!header || !nav) return;

    let frame = 0;
    const markScrolled = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => header.toggleAttribute('data-scrolled', window.scrollY > 8));
    };
    markScrolled();
    window.addEventListener('scroll', markScrolled, { passive: true });

    const closeMenu = () => {
      if (popoverOpen(nav)) nav.hidePopover();
    };
    const closeSolutions = (except?: Element | null) => {
      for (const details of header.querySelectorAll<HTMLDetailsElement>('details[open]')) {
        if (!except || !details.contains(except)) details.open = false;
      }
    };
    // An in-page link (Prezzi on the home page) would otherwise leave the sheet open over the section it leads to.
    const onNavClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('a')) {
        closeSolutions();
        closeMenu();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      // Closing an inline disclosure before pointerup would shift the mobile menu away from the tap.
      if (popoverOpen(nav) && event.target instanceof Node && nav.contains(event.target)) return;
      closeSolutions(event.target instanceof Element ? event.target : null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      header.setAttribute('data-tips-off', '');
      const open = header.querySelector<HTMLDetailsElement>('details[open]');
      if (open && !popoverOpen(nav)) {
        open.open = false;
        open.querySelector('summary')?.focus();
      }
    };
    const tipsBack = () => header.removeAttribute('data-tips-off');
    const inline = window.matchMedia(INLINE_NAV_QUERY);
    const onBreakpoint = (event: MediaQueryListEvent) => {
      if (event.matches) closeMenu();
    };

    nav.addEventListener('click', onNavClick);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    header.addEventListener('focusin', tipsBack);
    header.addEventListener('pointerleave', tipsBack);
    inline.addEventListener('change', onBreakpoint);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', markScrolled);
      nav.removeEventListener('click', onNavClick);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      header.removeEventListener('focusin', tipsBack);
      header.removeEventListener('pointerleave', tipsBack);
      inline.removeEventListener('change', onBreakpoint);
    };
  }, []);

  const switchLanguage = () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, otherLanguage);
    document.documentElement.lang = otherLanguage;
    void i18n.changeLanguage(otherLanguage);
  };

  return (
    <header ref={headerRef} className="cz-reach-header">
      <div className="cz-reach-row">
        <a href="/" aria-label={t('site.reach.nav.home')} className="cz-reach-logo">
          <CasaZenLogo size={40} className="cz-reach-logo__full" />
          <CasaZenLogo size={32} collapsed className="cz-reach-logo__mark" />
        </a>

        <nav ref={navRef} id={MENU_ID} popover="auto" aria-label={t('site.reach.nav.label')} className="cz-reach-nav">
          <ul className="cz-reach-links">
            <li>
              <details className="cz-reach-solutions" name="site-menu">
                <summary className="cz-reach-link" data-current={solutionsCurrent || undefined}>
                  {t('site.reach.nav.solutions')}
                  <ChevronDown aria-hidden="true" className="cz-reach-chevron" />
                </summary>
                <ul className="cz-reach-drop">
                  {SOLUTIONS.map(({ id, key, icon: Icon }) => (
                    <li key={id}>
                      <a href={sitePageById(id).path} aria-current={current === id ? 'page' : undefined} className="cz-reach-drop__link">
                        <span aria-hidden="true" className={`cz-reach-drop__icon cz-reach-drop__icon--${key}`}>
                          <Icon strokeWidth={1.75} />
                        </span>
                        {t(`site.reach.nav.${key}`)}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
            <li>
              <a href={sitePageById('features').path} aria-current={current === 'features' ? 'page' : undefined} className="cz-reach-link">
                {t('site.reach.nav.features')}
              </a>
            </li>
            <li>
              <a href={sitePageById('aiPms').path} aria-current={current === 'aiPms' ? 'page' : undefined} className="cz-reach-link">
                {t('site.reach.nav.ai')}
              </a>
            </li>
            <li>
              <a href={PRICING_HREF} className="cz-reach-link">
                {t('site.reach.nav.pricing')}
              </a>
            </li>
            <li>
              <details className="cz-reach-solutions" name="site-menu">
                <summary className="cz-reach-link">
                  {t('site.overview.resources')}
                  <ChevronDown aria-hidden="true" className="cz-reach-chevron" />
                </summary>
                <ul className="cz-reach-drop">
                  <li><a href="/#calcolatore" className="cz-reach-drop__link">{t('site.calc.views.calcolatore')}</a></li>
                  <li><a href="/#confronto" className="cz-reach-drop__link">{t('site.calc.compare')}</a></li>
                  <li><a href={SEO_HUB_PATH} className="cz-reach-drop__link">{t('site.reach.nav.guides')}</a></li>
                  <li><a href={SEARCH_PATH} className="cz-reach-drop__link">{t('site.reach.nav.search')}</a></li>
                  <li><a href={sitePageById('about').path} className="cz-reach-drop__link">{t('site.nav.about')}</a></li>
                  {invite && <li><DemoLink area={area} className="cz-reach-drop__link" /></li>}
                </ul>
              </details>
            </li>
          </ul>

          <div className="cz-reach-actions">
            <button type="button" onClick={switchLanguage} aria-describedby={LANGUAGE_HINT_ID} className="cz-reach-lang">
              <Globe aria-hidden="true" className="cz-reach-lang__icon" />
              <span lang={otherLanguage} className="sr-only">{t('site.reach.nav.switchLanguage')}</span>
              <span aria-hidden="true">{otherLanguage.toUpperCase()}</span>
              <span id={LANGUAGE_HINT_ID} hidden>
                {t('site.reach.nav.switchLanguageLabel')}
              </span>
            </button>
            {showLogin ? <a href="/login" className="cz-reach-login">{t('site.reach.nav.login')}</a> : null}
            {invite ? (
              <span className="cz-reach-cta">
                <a href={invite} className="cz-reach-pill cz-reach-pill--primary" aria-describedby={INVITE_TIP_ID}>
                  {t('site.reach.cta.invite')}
                </a>
                <span id={INVITE_TIP_ID} role="tooltip" className="cz-reach-tip">
                  {t('site.reach.cta.inviteHint')}
                </span>
              </span>
            ) : (
              <span className="cz-reach-cta">
                <DemoLink area={area} className="cz-reach-pill cz-reach-pill--primary" describedBy={DEMO_TIP_ID} />
                <span id={DEMO_TIP_ID} role="tooltip" className="cz-reach-tip">
                  {t('site.reach.cta.demoHint')} {t('site.reach.cta.inviteOnly')}
                </span>
              </span>
            )}
            <button type="button" popoverTarget={MENU_ID} popoverTargetAction="hide" className="cz-reach-close">
              <X aria-hidden="true" className="cz-reach-close__icon" />
              {t('site.reach.nav.closeMenu')}
            </button>
          </div>
        </nav>

        <div className="cz-reach-quick">
          {invite ? (
            <a href={invite} className="cz-reach-pill cz-reach-pill--primary" aria-describedby={INVITE_TIP_ID}>
              {t('site.reach.cta.invite')}
            </a>
          ) : (
            <DemoLink area={area} className="cz-reach-pill cz-reach-pill--primary" describedBy={DEMO_TIP_ID} />
          )}
          <button type="button" popoverTarget={MENU_ID} className="cz-reach-menu-btn">
            <Menu aria-hidden="true" className="cz-reach-menu-btn__open" />
            <X aria-hidden="true" className="cz-reach-menu-btn__close" />
            <span className="sr-only">{t('site.reach.nav.menu')}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

// More than the space main keeps free for the bar (cz-reach.css): a band that hides the bar counts as reached this early, so the
// bar and that space go away before the band scrolls into view and nothing on screen jumps.
const STOP_MARGIN = '0px 0px 160px 0px';
const HERO_MARGIN = '-64px 0px 0px 0px';

function useInviteBarVisibility(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const bar = ref.current;
    if (!bar || typeof IntersectionObserver === 'undefined') return;

    const hero = document.querySelector('[data-cz-hero]') ?? document.querySelector('main > :first-child');
    const footers = Array.from(document.querySelectorAll('footer')).filter((footer) => !footer.closest('main'));
    const stops = [document.getElementById('invito'), ...footers, ...document.querySelectorAll('main form, [data-cz-reach-stop]')].filter(
      (element): element is Element => element !== null,
    );

    let heroInView = hero !== null;
    let typing = isField(document.activeElement);
    const stopsInView = new Set<Element>();
    const update = () => bar.toggleAttribute('data-show', !heroInView && !typing && stopsInView.size === 0);

    const heroObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) heroInView = entry.isIntersecting;
        update();
      },
      { rootMargin: HERO_MARGIN },
    );
    const stopObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) stopsInView.add(entry.target);
          else stopsInView.delete(entry.target);
        }
        update();
      },
      { rootMargin: STOP_MARGIN },
    );
    if (hero) heroObserver.observe(hero);
    for (const stop of stops) stopObserver.observe(stop);

    const onFocusIn = (event: FocusEvent) => {
      typing = isField(event.target);
      update();
    };
    const onFocusOut = (event: FocusEvent) => {
      typing = isField(event.relatedTarget);
      update();
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      heroObserver.disconnect();
      stopObserver.disconnect();
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, [ref]);
}

export function InviteBar({ legal, current = 'home' }: { legal: SiteLegal; current?: SitePageId }) {
  const { t } = useTranslation();
  const barRef = useRef<HTMLElement>(null);
  const invite = inviteHref(legal.email, t('site.reach.cta.subject'));
  useInviteBarVisibility(barRef);

  return (
    <aside ref={barRef} aria-label={t('site.reach.bar.label')} className="cz-reach-bar">
      <div className="cz-reach-bar__inner">
        <p className="cz-reach-bar__text">{t(invite ? 'site.reach.bar.text' : 'site.reach.cta.inviteOnly')}</p>
        <div className="cz-reach-bar__actions">
          <DemoLink area={demoArea(current)} className="cz-reach-pill cz-reach-pill--ghost" />
          {invite ? (
            <a href={invite} className="cz-reach-pill cz-reach-pill--primary">
              {t('site.reach.cta.invite')}
            </a>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
