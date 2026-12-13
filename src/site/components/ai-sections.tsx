import { useState, useSyncExternalStore } from 'react';
import { ArrowRight, Check, ChevronDown, Columns3, LayoutGrid, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AGENCY_BANDS, AGENCY_MINIMUM_MONTHLY, AGENCY_QUOTE_FROM, SITE_PLANS, formatEuro, type SitePlan, type SitePlanId } from '../site-pricing';
import type { SiteLegal } from '../site-config';
import { inviteHref } from '../site-links';
import { changePlan, EXAMPLE, type Scenario } from '../site-estimate';
import { PlanComparison } from './plan-comparison';
import { SavingsCalculator } from './savings-calculator';

const FIXED_PLANS = SITE_PLANS.filter((plan) => plan.id !== 'agency');

function PlanInvite({ legal, name }: { legal: SiteLegal; name: string }) {
  const { t } = useTranslation();
  const href = inviteHref(legal.email, t('site.pricing.inviteSubject', { name }));
  return href ? (
    <a className="cz-pricing-invite" href={href} aria-label={t('site.pricing.inviteLabel', { name })}>
      {t('site.invite.cta')}
    </a>
  ) : null;
}

interface PlanProps {
  legal: SiteLegal;
  onCalculate: (plan: SitePlanId) => void;
}

function PlanAction({ legal, plan, onCalculate }: PlanProps & { plan: SitePlanId }) {
  const { t } = useTranslation();
  const name = t(`site.pricing.plans.${plan}.name`);
  return (
    <>
      <button className="cz-choose-plan" type="button" onClick={() => onCalculate(plan)} aria-label={t('site.calc.choose', { name })}>
        {t('site.calc.simulate')} <ArrowRight size={16} aria-hidden="true" />
      </button>
      <PlanInvite legal={legal} name={name} />
    </>
  );
}

function PlanCard({ plan, legal, onCalculate }: PlanProps & { plan: SitePlan }) {
  const { t, i18n } = useTranslation();
  const name = t(`site.pricing.plans.${plan.id}.name`);
  const features = [
    plan.properties === null
      ? t('site.pricing.unlimited')
      : t('site.pricing.capacity', { properties: plan.properties, seats: plan.seats }),
    t(`site.pricing.plans.${plan.id}.feature`),
    t(`site.pricing.plans.${plan.id}.extra`),
  ];

  return (
    <li className="cz-plan" data-featured={plan.featured}>
      <div className="cz-plan-name">
        <h3>{name}</h3>
        {plan.featured && <span>{t('site.pricing.popular')}</span>}
      </div>
      <p className="cz-plan-price">
        <strong>{formatEuro(plan.monthly, i18n.language)}</strong> {t('site.pricing.perMonth')}
      </p>
      <ul className="cz-plan-features">
        {features.map((feature) => (
          <li key={feature}>
            <Check aria-hidden="true" size={18} strokeWidth={2.5} />
            {feature}
          </li>
        ))}
      </ul>
      <PlanAction legal={legal} plan={plan.id} onCalculate={onCalculate} />
    </li>
  );
}

function AgencyPlan({ legal, onCalculate }: PlanProps) {
  const { t, i18n } = useTranslation();
  const name = t('site.pricing.plans.agency.name');
  const minimum = formatEuro(AGENCY_MINIMUM_MONTHLY, i18n.language);
  return (
    <div className="cz-agency">
      <div>
        <h3>{name}</h3>
        <p>{t('site.pricing.plans.agency.feature')}</p>
      </div>
      <details>
        <summary>
          <span>
            <strong>{t('site.pricing.agencyMinimum', { minimum })}</strong>
            <span>{t('site.pricing.agencyRates')}</span>
          </span>
          <ChevronDown aria-hidden="true" size={18} />
        </summary>
        <dl>
          <div>
            <dt>{t('site.pricing.upTo', { to: AGENCY_BANDS[0].from - 1 })}</dt>
            <dd>{t('site.pricing.total', { minimum })}</dd>
          </div>
          {AGENCY_BANDS.map((band) => (
            <div key={band.from}>
              <dt>{t('site.pricing.band', { from: band.from, to: band.to })}</dt>
              <dd>{t('site.pricing.perUnit', { price: formatEuro(band.monthly, i18n.language) })}</dd>
            </div>
          ))}
          <div>
            <dt>{t('site.pricing.from', { from: AGENCY_QUOTE_FROM })}</dt>
            <dd>{t('site.pricing.quote')}</dd>
          </div>
        </dl>
        <p>{t('site.pricing.agencyNote')}</p>
      </details>
      <div className="cz-agency-actions"><PlanAction plan="agency" legal={legal} onCalculate={onCalculate} /></div>
    </div>
  );
}

const VIEWS = { prezzi: LayoutGrid, confronto: Columns3, calcolatore: Sparkles } as const;
type PricingView = keyof typeof VIEWS;
const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};

function currentView(): PricingView {
  if (location.hash === '#confronto') return 'confronto';
  if (location.hash === '#calcolatore') return 'calcolatore';
  return 'prezzi';
}

export function PricingSection({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  const active = useSyncExternalStore(subscribe, currentView, () => 'prezzi' as const);
  const [scenario, setScenario] = useState<Scenario>(EXAMPLE);
  const showTools = active !== 'prezzi';

  function calculate(plan: SitePlanId) {
    setScenario(previous => changePlan(previous === EXAMPLE && plan === 'starter'
      ? { ...previous, properties: 1 } : previous, plan));
    window.location.hash = 'calcolatore';
    document.querySelector<HTMLButtonElement>('[data-view="calcolatore"]')?.focus({ preventScroll: true });
  }

  return (
    <section className="cz-pricing" id="prezzi" aria-labelledby="prezzi-title" data-cz-reach-stop="">
      <span className="cz-tool-target" id="calcolatore" />
      <span className="cz-tool-target" id="confronto" />
      <div className="cz-pricing-inner">
        <h2 id="prezzi-title">{t('site.pricing.title')}</h2>
        <div className="cz-price-views" role="group" aria-labelledby="prezzi-title">
          {(Object.keys(VIEWS) as PricingView[]).map(view => {
            const Icon = VIEWS[view];
            return (
              <button key={view} type="button" data-view={view} aria-pressed={view === active}
                onClick={() => { window.location.hash = view; }}>
                <Icon size={18} aria-hidden="true" />{t(`site.calc.views.${view}`)}
              </button>
            );
          })}
        </div>
        <div hidden={showTools}>
          <p className="cz-pricing-note">{t('site.pricing.intro')}</p>
          <ul className="cz-plans">
            {FIXED_PLANS.map((plan) => <PlanCard key={plan.id} plan={plan} legal={legal} onCalculate={calculate} />)}
          </ul>
          <AgencyPlan legal={legal} onCalculate={calculate} />
        </div>
        {active === 'confronto' && (
          <PlanComparison units={scenario.properties} onCalculate={calculate}
            onUnits={properties => setScenario(previous => ({ ...previous, properties }))} />
        )}
        {active === 'calcolatore' && (
          <SavingsCalculator scenario={scenario} update={setScenario} legal={legal} />
        )}
        {!legal.email && <p className="cz-pricing-note">{t('site.invite.notice')}</p>}
      </div>
    </section>
  );
}
