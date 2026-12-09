import { Building2, Check, Sparkles } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AGENCY_BANDS, AGENCY_MINIMUM_MONTHLY, AGENCY_QUOTE_FROM, SITE_PLANS, formatEuro, type SitePlan } from '../site-pricing';
import type { SiteLegal } from '../site-config';
import { inviteHref } from '../site-links';
import { Section } from './site-blocks';
import { usePlayOnView } from './use-play-on-view';
import { useTilt } from './use-tilt';

const PLAN_POINTS = ['point1', 'point2', 'point3'] as const;

function TiltCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useTilt<HTMLDivElement>(6);
  return (
    <div ref={ref} className={`cz-3d-tilt ${className}`}>
      <div className="cz-3d-tilt__body h-full">{children}</div>
    </div>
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
  const plans = useRef<HTMLUListElement>(null);
  usePlayOnView(plans, '.cz-reveal');
  return (
    <div id="prezzi">
      <Section title={t('site.pricing.title')} intro={t('site.pricing.intro')} tone="cream">
        <ul ref={plans} className="cz-snap-row grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SITE_PLANS.map((plan) => (
            <li key={plan.id} className="cz-reveal" data-play="">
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
                        <span>{t(`site.pricing.plans.${plan.id}.${point}`, { quote: AGENCY_QUOTE_FROM })}</span>
                      </li>
                    ))}
                    {plan.id === 'agency' ? (
                      <li className="flex gap-2.5 lining-nums">
                        <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-terra-600" strokeWidth={2.5} />
                        <span>{t('site.pricing.agencyMinimum', { minimum: formatEuro(AGENCY_MINIMUM_MONTHLY, i18n.language) })}</span>
                      </li>
                    ) : null}
                  </ul>
                  <div className="mt-auto pt-6">
                    {href ? (
                      <a
                        href={href}
                        className={`inline-flex w-full items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terra-700 ${
                          plan.featured ? 'border border-transparent bg-terra-600 text-white hover:bg-terra-800' : 'border border-ink-700/25 bg-white text-ink-800 hover:border-ink-700/60'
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
            <li>
              {t('site.pricing.noteAgency', { minimum: formatEuro(AGENCY_MINIMUM_MONTHLY, i18n.language), quote: AGENCY_QUOTE_FROM })}
              <dl className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 lining-nums">
                {AGENCY_BANDS.map((band) => (
                  <div key={band.from} className="flex gap-1">
                    <dt>{t('site.pricing.band', { from: band.from, to: band.to })}</dt>
                    <dd className="font-semibold text-ink-800">{formatEuro(band.monthly, i18n.language)}</dd>
                  </div>
                ))}
              </dl>
            </li>
            <li>{t('site.pricing.noteCommission')}</li>
          </ul>
        </div>
      </Section>
    </div>
  );
}
