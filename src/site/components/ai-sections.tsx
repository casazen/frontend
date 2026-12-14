import { useState, useSyncExternalStore } from 'react';
import { Check, ChevronDown, Columns3, LayoutGrid, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AGENCY_BANDS, AGENCY_MINIMUM_MONTHLY, AGENCY_QUOTE_FROM, SITE_PLANS, SITE_ADDON_RATES, formatEuro, type SitePlanId, type SitePlan } from '../site-pricing';
import { access, ADDONS } from '../site-estimate';
import type { SiteLegal } from '../site-config';
import { inviteHref } from '../site-links';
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

function PlanExtras({ plan }: { plan: SitePlanId }) {
  const { t, i18n } = useTranslation();
  const euro = (n: number) => formatEuro(n, i18n.language);
  const extras = ADDONS.filter(id => access(plan, id) === 'extra');
  const fiscal = SITE_ADDON_RATES.fiscal.monthly + SITE_ADDON_RATES.sdi.monthly;
  const base = SITE_PLANS.find(p => p.id === plan)!.monthly;
  return (
    <div className="cz-extras">
      <h4>{t(plan === 'agency' ? 'site.pricing.agencyExtras' : 'site.pricing.extras')}</h4>
      <ul>
        {extras.map(id => {
          const rate = SITE_ADDON_RATES[id as keyof typeof SITE_ADDON_RATES];
          const price = plan === 'agency' && 'agencyPerProperty' in rate ? rate.agencyPerProperty : rate.monthly;
          return (
            <li key={id}>
              <span>{t(`site.calc.features.${id}`)}</span>
              <strong>+ {euro(price)}</strong>
              {'perProperty' in rate && <small>+ {t('site.calc.perUnit', { amount: euro(rate.perProperty) })}</small>}
            </li>
          );
        })}
      </ul>
      {plan !== 'agency' && <p>{t('site.pricing.sdiTotal', { amount: euro(fiscal) })}</p>}
      {plan === 'starter' && <p>{t('site.pricing.starterTotal', { total: euro(base + fiscal) })}</p>}
    </div>
  );
}

function PlanCard({ plan, legal }: { plan: SitePlan; legal: SiteLegal }) {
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
    <li className="cz-plan">
      <div className="cz-plan-name">
        <h3>{name}</h3>
      </div>
      <p className="cz-plan-price">
        <strong>{formatEuro(plan.monthly, i18n.language)}</strong> {t('site.pricing.perMonth')}
      </p>
      <h4>{t('site.pricing.base')}</h4>
      <ul className="cz-plan-features">
        {features.map((feature) => (
          <li key={feature}>
            <Check aria-hidden="true" size={18} strokeWidth={2.5} />
            {feature}
          </li>
        ))}
      </ul>
      <PlanExtras plan={plan.id} />
      <PlanInvite legal={legal} name={name} />
    </li>
  );
}

function AgencyPlan({ legal }: { legal: SiteLegal }) {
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
      <div className="cz-agency-actions"><PlanInvite legal={legal} name={name} /></div>
      <PlanExtras plan="agency" />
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
  const [units, setUnits] = useState(10);
  const showTools = active !== 'prezzi';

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
          <AgencyPlan legal={legal} />
          <ul className="cz-plans">
            {FIXED_PLANS.map((plan) => <PlanCard key={plan.id} plan={plan} legal={legal} />)}
          </ul>
        </div>
        {active === 'confronto' && (
          <PlanComparison units={units} onUnits={setUnits} />
        )}
        {active === 'calcolatore' && (
          <SavingsCalculator units={units} onUnits={setUnits} />
        )}
        {!legal.email && <p className="cz-pricing-note">{t('site.invite.notice')}</p>}
      </div>
    </section>
  );
}
