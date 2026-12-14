import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AGENCY_BANDS, AGENCY_MINIMUM_MONTHLY, AGENCY_QUOTE_FROM, SITE_PLANS, SITE_ADDON_RATES, formatEuro, type SitePlanId, type SitePlan } from '../site-pricing';
import { access, ADDONS, baseCost, fullCost, estimate, MAX_APARTMENTS } from '../site-estimate';
import type { SiteLegal } from '../site-config';
import { inviteHref } from '../site-links';
import { FullPrice, PlanComparison } from './plan-comparison';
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

function PlanExtras({ plan, units }: { plan: SitePlanId; units: number }) {
  const { t, i18n } = useTranslation();
  const euro = (n: number) => formatEuro(n, i18n.language);
  const extras = ADDONS.filter(id => access(plan, id) === 'extra');
  const base = baseCost(plan, units);
  const total = fullCost(plan, units);
  const fiscal = SITE_ADDON_RATES.fiscal.monthly + SITE_ADDON_RATES.sdi.monthly;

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
      {base !== null && total !== null && <p>{t('site.pricing.breakdown', {
        base: euro(base), extras: euro(Math.round((total - base) * 100) / 100),
      })}</p>}
      <div className="cz-all-in">
        <span>{t('site.calc.allIn')}</span>
        <strong><FullPrice plan={plan} units={units} /></strong>
      </div>
    </div>
  );
}

function PlanCard({ plan, legal, units }: { plan: SitePlan; units: number; legal: SiteLegal }) {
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
      <PlanExtras units={units} plan={plan.id} />
      <PlanInvite legal={legal} name={name} />
    </li>
  );
}

function AgencyPlan({ legal, units }: { legal: SiteLegal; units: number }) {
  const { t, i18n } = useTranslation();
  const name = t('site.pricing.plans.agency.name');
  const minimum = formatEuro(AGENCY_MINIMUM_MONTHLY, i18n.language);
  return (
    <div className="cz-agency" id="agency-extra">
      <div>
        <h3>{name}</h3>
        <strong>{t('site.pricing.base')}</strong>
        <p>{t('site.pricing.plans.agency.feature')}</p>
        <p>{t('site.pricing.rateNote')}</p>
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
      <PlanExtras units={units} plan="agency" />
    </div>
  );
}

export function PricingSection({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  const [units, setUnits] = useState(10);
  const [homes, setHomes] = useState(1);
  const host = estimate(homes);

  return (
    <section className="cz-pricing" id="prezzi" aria-labelledby="prezzi-title" data-cz-reach-stop="">
      <div className="cz-pricing-inner">
        <h2 id="prezzi-title">{t('site.pricing.title')}</h2>
        <div className="cz-audience" id="calcolatore">
          <div>
            <h3>{t('site.calc.agencyTitle')}</h3>
            <p>{t('site.calc.agencyIntro')}</p>
          </div>
          <a href="#host">{t('site.calc.toHost')} ↓</a>
        </div>
        <SavingsCalculator units={units} onUnits={setUnits} />
        <AgencyPlan legal={legal} units={units} />
        <p className="cz-pricing-note">{t('site.pricing.intro')}</p>
        <div className="cz-audience" id="host">
          <div>
            <h3>{t('site.calc.hostTitle')}</h3>
            <p>{t('site.calc.hostIntro')}</p>
            {host && <strong>{t('site.calc.best')} · {t(`site.pricing.plans.${host.plan.id}.name`)}</strong>}
          </div>
          <label>{t('site.calc.ownHomes')}
            <input type="number" min={1} max={MAX_APARTMENTS} inputMode="numeric"
              value={Number.isFinite(homes) ? homes : ''} aria-invalid={!host}
              onChange={event => setHomes(event.target.valueAsNumber)} />
          </label>
        </div>
        {!host && <p role="alert">{t('site.calc.invalidUnits')}</p>}
        <ul className="cz-plans">
          {FIXED_PLANS.map(plan => <PlanCard key={plan.id} plan={plan} legal={legal} units={homes} />)}
        </ul>
        <p className="cz-pricing-note">{t('site.pricing.exclusions')}</p>
        <PlanComparison units={homes} onUnits={setHomes} />
        {!legal.email && <p className="cz-pricing-note">{t('site.invite.notice')}</p>}
      </div>
    </section>
  );
}
