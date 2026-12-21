import { useState } from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { benefits, MODULE_IDS, EXTRA_HOME, MODULES, SITE_PLANS, formatEuro, type SitePlanId } from '../site-pricing';
import { MAX_APARTMENTS, quote } from '../site-estimate';
import type { SiteLegal } from '../site-config';
import { inviteHref } from '../site-links';
import { PlanComparison } from './plan-comparison';
import { SavingsCalculator } from './savings-calculator';

function Offer({ plan, units, legal }: { plan: SitePlanId; units: number; legal: SiteLegal }) {
  const { t, i18n } = useTranslation();
  const euro = (n: number) => formatEuro(n, i18n.language);
  const price = quote(plan, units);
  const name = t(`site.pricing.${plan}`);
  const href = inviteHref(legal.email, t('site.pricing.inviteSubject', { name }));
  return (
    <article className={plan === 'agency' ? 'cz-agency' : 'cz-agency cz-host-offer'} id={plan + '-extra'}>
      <div>
        <h3>{name}</h3>
        <p>{plan === 'agency' ? t('site.pricing.rateNote', { price: euro(SITE_PLANS[0].monthly) }) :
          t('site.pricing.hostRate', { first: euro(SITE_PLANS[1].monthly), extra: euro(EXTRA_HOME) })}</p>
        <p className="cz-base-sum">{price ? euro(price.base) : '—'} {t('site.pricing.perMonth')}</p>
        {href && <a className="cz-pricing-invite" href={href} aria-label={t('site.pricing.inviteLabel', { name })}>{t('site.invite.cta')}</a>}
      </div>
      <div>
        <h4>{t('site.pricing.base')}</h4>
        <ul className="cz-plan-features">
          {benefits(plan).map(key =>
            <li key={key}><Check size={16} aria-hidden="true" />{t(`site.pricing.benefits.${key}`)}</li>)}
        </ul>
      </div>
      <div className="cz-extras">
        <h4>{t('site.pricing.extras')}</h4>
        <ul>{MODULE_IDS.map(key =>
          <li key={key}><span>{t(`site.pricing.${key}`)}</span><strong>+ {euro(MODULES[key].monthly)}</strong></li>)}</ul>
        <div className="cz-all-in"><span>{t('site.calc.allIn')}</span>
          <strong>{price ? euro(price.total) : '—'}</strong>
        </div>
      </div>
    </article>
  );
}

export function PricingSection({ legal }: { legal: SiteLegal }) {
  const { t } = useTranslation();
  const [units, setUnits] = useState(10);
  const [homes, setHomes] = useState(1);
  return (
    <section className="cz-pricing" id="prezzi" aria-labelledby="prezzi-title" data-cz-reach-stop="">
      <div className="cz-pricing-inner">
        <h2 id="prezzi-title">{t('site.pricing.title')}</h2>
        <div className="cz-audience" id="calcolatore">
          <div><h3>{t('site.calc.agencyTitle')}</h3><p>{t('site.calc.agencyIntro')}</p></div>
          <a href="#host">{t('site.calc.toHost')} ↓</a>
        </div>
        <SavingsCalculator units={units} onUnits={setUnits} />
        <Offer plan="agency" units={units} legal={legal} />
        <div className="cz-audience" id="host">
          <div><h3>{t('site.calc.hostTitle')}</h3><p>{t('site.calc.hostIntro')}</p></div>
          <label>{t('site.calc.ownHomes')}
            <input type="number" min={1} max={MAX_APARTMENTS} inputMode="numeric" value={Number.isFinite(homes) ? homes : ''}
              aria-invalid={!quote('host', homes)} onChange={event => setHomes(event.target.valueAsNumber)} />
          </label>
        </div>
        {!quote('host', homes) && <p role="alert">{t('site.calc.invalidUnits')}</p>}
        <Offer plan="host" units={homes} legal={legal} />
        <PlanComparison units={units} homes={homes} />
        <p className="cz-pricing-note">{t('site.pricing.intro')}</p>
        {!legal.email && <p className="cz-pricing-note">{t('site.invite.notice')}</p>}
      </div>
    </section>
  );
}
