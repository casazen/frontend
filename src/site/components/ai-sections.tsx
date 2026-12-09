import {
  BadgeCheck,
  BellRing,
  Bot,
  Building2,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  Hand,
  Languages,
  Megaphone,
  MessageSquareText,
  PenLine,
  ScanLine,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Star,
  Tags,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AGENCY_BANDS, AGENCY_MINIMUM_MONTHLY, AGENCY_QUOTE_FROM, SITE_PLANS, formatEuro, type SitePlan } from '../site-pricing';
import type { SiteLegal } from '../site-config';
import { inviteHref } from '../site-links';
import { TiltCard } from './ai-3d';
import { IconTile, Section, type Tint } from './site-blocks';

/**
 * The sections of the public site that put the AI of CasaZen first: what can be left to the AI, a day of work with it, the screens of
 * the automations, how much the host lets it do, and the prices. Every automation named here is a feature of the app (inventory of
 * 2026-12-09), with the way the host keeps control of it: a suggestion, a draft to approve, or an action that runs by itself once the
 * host has switched it on. The copy is in `site.ai.*` and `site.pricing.*`.
 */

type AutomationMode = 'suggest' | 'approve' | 'auto';

const MODE_STYLE: Record<AutomationMode, string> = {
  suggest: 'bg-savoia-100 text-savoia-800',
  approve: 'bg-ametista-100 text-ametista-800',
  auto: 'bg-salvia-100 text-salvia-800',
};

const MODE_ICON: Record<AutomationMode, LucideIcon> = {
  suggest: Sparkles,
  approve: Hand,
  auto: Zap,
};

const AUTOMATIONS: { key: string; icon: LucideIcon; tint: Tint; mode: AutomationMode }[] = [
  { key: 'messages', icon: MessageSquareText, tint: 'terra', mode: 'approve' },
  { key: 'agents', icon: Bot, tint: 'salvia', mode: 'auto' },
  { key: 'autopilot', icon: ShieldCheck, tint: 'savoia', mode: 'approve' },
  { key: 'ask', icon: SearchCheck, tint: 'ink', mode: 'approve' },
  { key: 'listing', icon: PenLine, tint: 'ametista', mode: 'suggest' },
  { key: 'price', icon: Tags, tint: 'terra', mode: 'suggest' },
  { key: 'checkin', icon: ScanLine, tint: 'salvia', mode: 'auto' },
  { key: 'translation', icon: Languages, tint: 'savoia', mode: 'suggest' },
  { key: 'suppliers', icon: Wrench, tint: 'ink', mode: 'suggest' },
  { key: 'marketing', icon: Megaphone, tint: 'ametista', mode: 'approve' },
  { key: 'reviews', icon: Star, tint: 'terra', mode: 'approve' },
  { key: 'mandates', icon: FileSearch, tint: 'savoia', mode: 'suggest' },
];

function ModeBadge({ mode }: { mode: AutomationMode }) {
  const { t } = useTranslation();
  const Icon = MODE_ICON[mode];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${MODE_STYLE[mode]}`}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      {t(`site.ai.modes.${mode}.badge`)}
    </span>
  );
}

export function AutomationGrid({ tone = 'plain' }: { tone?: 'plain' | 'cream' }) {
  const { t } = useTranslation();
  return (
    <div id="automazioni" className="scroll-mt-24">
      <Section title={t('site.ai.automations.title')} intro={t('site.ai.automations.intro')} tone={tone}>
        <ul className="cz-3d-grid grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {AUTOMATIONS.map(({ key, icon, tint, mode }) => (
            <li key={key} className="cz-reveal">
              <TiltCard className="h-full">
                <div className="flex h-full flex-col rounded-[var(--cz-radius-panel)] border border-ink-700/15 bg-white p-[var(--cz-panel-padding)] shadow-soft">
                  <div className="flex items-start justify-between gap-3">
                    <IconTile icon={icon} tint={tint} />
                    <ModeBadge mode={mode} />
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-ink-800">{t(`site.ai.automations.${key}.title`)}</h3>
                  <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-500">{t(`site.ai.automations.${key}.text`)}</p>
                </div>
              </TiltCard>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

const DAY: { key: string; time: string; icon: LucideIcon; image: string }[] = [
  { key: 'arrivals', time: '07:30', icon: BellRing, image: '/site/ai/autopilot.webp' },
  { key: 'messages', time: '09:00', icon: MessageSquareText, image: '/site/ai/assistant.webp' },
  { key: 'cleaning', time: '11:00', icon: Bot, image: '/site/ai/routines.webp' },
  { key: 'price', time: '15:00', icon: Tags, image: '/site/ai/price.webp' },
  { key: 'marketing', time: '18:30', icon: Megaphone, image: '/site/ai/marketing.webp' },
  { key: 'night', time: '23:00', icon: CalendarCheck, image: '/site/ai/ask.webp' },
];

export function AiDay() {
  const { t } = useTranslation();
  return (
    <div id="ai-al-lavoro" className="scroll-mt-24">
      <Section title={t('site.ai.day.title')} intro={t('site.ai.day.intro')} tone="ink">
        <ol className="cz-day relative space-y-6 sm:space-y-8">
          {DAY.map(({ key, time, icon: Icon, image }) => (
            <li key={key} className="cz-day__item cz-reveal relative grid gap-5 pl-12 sm:pl-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start lg:gap-10">
              <span aria-hidden="true" className="cz-day__dot absolute left-0 top-1 grid size-9 place-items-center rounded-full bg-terra-400 text-ink-800 sm:size-11">
                <Icon className="size-4 sm:size-5" strokeWidth={2} />
              </span>
              <div>
                <p className="font-display text-sm font-semibold tracking-wide text-terra-400 lining-nums">
                  <time>{time}</time>
                </p>
                <h3 className="mt-1 font-display text-2xl font-semibold text-white">{t(`site.ai.day.${key}.title`)}</h3>
                <p className="mt-2 leading-relaxed text-ink-100">{t(`site.ai.day.${key}.text`)}</p>
              </div>
              <figure className="cz-day__shot overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl shadow-black/30">
                <img src={image} alt={t(`site.ai.day.${key}.alt`)} width={1440} height={900} loading="lazy" decoding="async" className="block h-auto w-full" />
              </figure>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-sm text-ink-200">{t('site.ai.day.caption')}</p>
      </Section>
    </div>
  );
}

const GALLERY = ['assistant', 'routines', 'autopilot', 'ask', 'listing', 'price', 'marketing', 'request'] as const;

type GalleryKey = (typeof GALLERY)[number];

function navigateTabs(event: KeyboardEvent<HTMLElement>) {
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const index = tabs.findIndex((tab) => tab === event.target);
  if (index < 0) return;
  let next: number;
  switch (event.key) {
    case 'ArrowRight': next = (index + 1) % tabs.length; break;
    case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
    case 'Home': next = 0; break;
    case 'End': next = tabs.length - 1; break;
    default: return;
  }
  event.preventDefault();
  tabs[next].focus();
  tabs[next].click();
}

/** A depth carousel of the screens: the chosen one faces the visitor, its neighbours turn away on either side. */
export function AutomationGallery() {
  const { t } = useTranslation();
  const [active, setActive] = useState(0);
  const count = GALLERY.length;
  const go = (step: number) => setActive((current) => (current + step + count) % count);
  const key: GalleryKey = GALLERY[active];
  return (
    <Section title={t('site.ai.gallery.title')} intro={t('site.ai.gallery.intro')} tone="cream">
      <div role="tablist" aria-label={t('site.ai.gallery.title')} onKeyDown={navigateTabs} className="mb-8 flex flex-wrap gap-2">
        {GALLERY.map((item, index) => (
          <button
            key={item}
            type="button"
            role="tab"
            id={`gallery-tab-${item}`}
            aria-selected={index === active}
            aria-controls="gallery-panel"
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terra-700 ${
              index === active
                ? 'border-terra-600 bg-terra-600 text-white'
                : 'border-ink-700/15 bg-white text-ink-700 hover:border-terra-500 hover:text-terra-800'
            }`}
          >
            {t(`site.ai.gallery.${item}.tab`)}
          </button>
        ))}
      </div>
      <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-12">
        <div role="tabpanel" id="gallery-panel" aria-labelledby={`gallery-tab-${key}`} tabIndex={0} className="relative z-20 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-terra-700">
          <h3 className="font-display text-2xl font-semibold tracking-tight text-ink-800">{t(`site.ai.gallery.${key}.title`)}</h3>
          <p className="mt-3 text-base leading-relaxed text-ink-500">{t(`site.ai.gallery.${key}.text`)}</p>
          <div className="mt-6 flex gap-2">
            <button type="button" onClick={() => go(-1)} aria-label={t('site.ai.gallery.previous')} className="grid size-11 place-items-center rounded-full border border-ink-700/20 bg-white text-ink-700 hover:border-terra-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terra-700">
              <ChevronLeft aria-hidden="true" className="size-5" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label={t('site.ai.gallery.next')} className="grid size-11 place-items-center rounded-full border border-ink-700/20 bg-white text-ink-700 hover:border-terra-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terra-700">
              <ChevronRight aria-hidden="true" className="size-5" />
            </button>
            <p className="ml-2 self-center text-sm text-ink-500 lining-nums" aria-live="polite">
              {t('site.ai.gallery.position', { current: active + 1, total: count })}
            </p>
          </div>
        </div>
        <div className="cz-3d-carousel">
          {GALLERY.map((item, index) => {
            const offset = ((index - active + count + Math.floor(count / 2)) % count) - Math.floor(count / 2);
            const distance = Math.abs(offset);
            return (
              <figure
                key={item}
                className="cz-3d-carousel__slide"
                data-near={distance <= 1 ? 'true' : undefined}
                aria-hidden={offset === 0 ? undefined : true}
                style={{ '--cz-offset': offset, '--cz-distance': distance } as CSSProperties}
              >
                <img
                  src={`/site/ai/${item}.webp`}
                  alt={offset === 0 ? t(`site.ai.gallery.${item}.alt`) : ''}
                  width={1440}
                  height={900}
                  loading="lazy"
                  decoding="async"
                  className="block h-auto w-full"
                />
              </figure>
            );
          })}
        </div>
      </div>
      <p className="mt-8 text-sm text-ink-500">{t('site.ai.gallery.caption')}</p>
    </Section>
  );
}

const TRUST_POINTS = ['privacy', 'test', 'log', 'notice'] as const;

const PLAN_POINTS = ['point1', 'point2', 'point3'] as const;

const LEVELS: { mode: AutomationMode; examples: number }[] = [
  { mode: 'suggest', examples: 3 },
  { mode: 'approve', examples: 3 },
  { mode: 'auto', examples: 3 },
];

export function ControlLevels() {
  const { t } = useTranslation();
  return (
    <Section title={t('site.ai.control.title')} intro={t('site.ai.control.intro')}>
      <ol className="grid gap-5 md:grid-cols-3">
        {LEVELS.map(({ mode, examples }, index) => (
          <li key={mode} className="cz-reveal">
            <TiltCard className="h-full">
              <div className="flex h-full flex-col rounded-[var(--cz-radius-panel)] border border-ink-700/15 bg-white p-[var(--cz-panel-padding)] shadow-soft">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display text-4xl font-semibold text-terra-600 lining-nums" aria-hidden="true">{index + 1}</span>
                  <ModeBadge mode={mode} />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-ink-800">{t(`site.ai.modes.${mode}.title`)}</h3>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-500">{t(`site.ai.modes.${mode}.text`)}</p>
                <ul className="mt-4 space-y-2 text-[0.95rem] text-ink-600">
                  {Array.from({ length: examples }, (_, n) => (
                    <li key={n} className="flex gap-2.5">
                      <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-terra-600" strokeWidth={2.5} />
                      <span>{t(`site.ai.modes.${mode}.example${n + 1}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </TiltCard>
          </li>
        ))}
      </ol>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TRUST_POINTS.map((item) => (
          <li key={item} className="flex gap-3 rounded-2xl bg-cream-100 p-4 text-sm leading-relaxed text-ink-600">
            <BadgeCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-salvia-600" strokeWidth={2} />
            <span>{t(`site.ai.control.${item}`)}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function PlanPrice({ plan }: { plan: SitePlan }) {
  const { t, i18n } = useTranslation();
  return (
    <p className="mt-4 flex flex-wrap items-baseline gap-x-1.5">
      {plan.id === 'agency' ? <span className="text-sm font-medium text-ink-500">{t('site.pricing.from')}</span> : null}
      <span className="whitespace-nowrap font-display text-4xl font-semibold tracking-tight text-ink-800 lining-nums">{formatEuro(plan.monthly, i18n.language)}</span>
      <span className="text-sm text-ink-500">{t(plan.id === 'agency' ? 'site.pricing.perUnitMonth' : 'site.pricing.perMonth')}</span>
    </p>
  );
}

export function PricingSection({ legal }: { legal: SiteLegal }) {
  const { t, i18n } = useTranslation();
  const href = inviteHref(legal.email, t('site.invite.subject'));
  return (
    <div id="prezzi" className="scroll-mt-24">
      <Section title={t('site.pricing.title')} intro={t('site.pricing.intro')} tone="cream">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SITE_PLANS.map((plan) => (
            <li key={plan.id} className="cz-reveal">
              <TiltCard className="h-full">
                <div
                  className={`relative flex h-full flex-col rounded-[var(--cz-radius-panel)] border p-[var(--cz-panel-padding)] shadow-soft ${
                    plan.featured ? 'border-terra-600 bg-white ring-2 ring-terra-600/30' : 'border-ink-700/15 bg-white'
                  }`}
                >
                  <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-2xl font-semibold text-ink-800">{t(`site.pricing.plans.${plan.id}.name`)}</h3>
                    {plan.featured ? (
                      <span className="rounded-full bg-terra-600 px-2.5 py-1 text-xs font-semibold text-white">{t('site.pricing.popular')}</span>
                    ) : null}
                    {plan.aiIncluded ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-ametista-100 px-2.5 py-1 text-xs font-semibold text-ametista-800">
                        <Sparkles aria-hidden="true" className="size-3.5" />
                        {t('site.pricing.aiIncluded')}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-500">{t(`site.pricing.plans.${plan.id}.text`)}</p>
                  <PlanPrice plan={plan} />
                  <ul className="mt-5 space-y-2.5 text-[0.95rem] text-ink-600">
                    {PLAN_POINTS.map((point) => (
                      <li key={point} className="flex gap-2.5">
                        <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-terra-600" strokeWidth={2.5} />
                        <span>{t(`site.pricing.plans.${plan.id}.${point}`)}</span>
                      </li>
                    ))}
                  </ul>
                  {plan.id === 'agency' ? (
                    <dl className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-cream-100 p-3 text-center text-xs text-ink-600">
                      {AGENCY_BANDS.map((band) => (
                        <div key={band.from}>
                          <dt>{t('site.pricing.band', { from: band.from, to: band.to })}</dt>
                          <dd className="mt-0.5 font-semibold text-ink-800 lining-nums">{formatEuro(band.monthly, i18n.language)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  <div className="mt-auto pt-6">
                    {href ? (
                      <a
                        href={href}
                        className={`inline-flex w-full items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terra-700 ${
                          plan.featured ? 'bg-terra-600 text-white hover:bg-terra-800' : 'border border-ink-700/25 bg-white text-ink-800 hover:border-ink-700/60'
                        }`}
                      >
                        {t('site.invite.cta')}
                      </a>
                    ) : null}
                  </div>
                </div>
              </TiltCard>
            </li>
          ))}
        </ul>
        <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="rounded-2xl border border-ink-700/10 bg-white p-5">
            <h3 className="flex items-center gap-2 font-semibold text-ink-800">
              <Building2 aria-hidden="true" className="size-5 text-terra-600" />
              {t('site.pricing.modulesTitle')}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-500">{t('site.pricing.modulesText')}</p>
          </div>
          <ul className="space-y-2 text-sm leading-relaxed text-ink-500">
            <li>{t('site.pricing.noteVat')}</li>
            <li>{t('site.pricing.noteAgency', { minimum: formatEuro(AGENCY_MINIMUM_MONTHLY, i18n.language), quote: AGENCY_QUOTE_FROM })}</li>
            <li>{t('site.pricing.noteCommission')}</li>
          </ul>
        </div>
      </Section>
    </div>
  );
}
