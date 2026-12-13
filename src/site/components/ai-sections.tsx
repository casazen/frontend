import { Check, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AGENCY_BANDS, AGENCY_MINIMUM_MONTHLY, AGENCY_QUOTE_FROM, SITE_PLANS, formatEuro, type SitePlan } from '../site-pricing';
import type { SiteLegal } from '../site-config';
import { inviteHref } from '../site-links';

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
      <PlanInvite name={name} legal={legal} />
    </div>
  );
}

export function PricingSection({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  return (
    <section className="cz-pricing" id="prezzi" aria-labelledby="prezzi-title" data-cz-reach-stop="">
      <div className="cz-pricing-inner">
        <h2 id="prezzi-title">{t('site.pricing.title')}</h2>
        <p className="cz-pricing-note">{t('site.pricing.intro')}</p>
        <ul className="cz-plans">
          {FIXED_PLANS.map((plan) => <PlanCard key={plan.id} plan={plan} legal={legal} />)}
        </ul>
        <AgencyPlan legal={legal} />
        <details className="cz-pricing-extras">
          <summary>
            {t('site.pricing.modulesTitle')}
            <ChevronDown aria-hidden="true" size={18} />
          </summary>
          <p>{t('site.pricing.modulesText')}</p>
        </details>
        {!legal.email && <p className="cz-pricing-note">{t('site.invite.notice')}</p>}
      </div>
    </section>
  );
}
