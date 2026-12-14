import { useState } from 'react';
import { ArrowRight, Check, Minus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { access, ADDONS, addonCost, baseCost, EXAMPLE, LIMITS, validField, type AddonId } from '../site-estimate';
import { AGENCY_QUOTE_FROM, formatEuro, SITE_ADDON_RATES, SITE_PLANS, type SitePlanId } from '../site-pricing';

type ComparisonProps = {
  units: number;
  onUnits: (units: number) => void;
  onCalculate: (plan: SitePlanId) => void;
};

type Row = AddonId | 'pms' | 'ical' | 'owners';

function Availability({ plan, item, units }: Pick<ComparisonProps, 'units'> & { plan: SitePlanId; item: Row }) {
  const { t, i18n } = useTranslation();
  const euro = (amount: number) => formatEuro(amount, i18n.language);
  const included = <span className="cz-yes"><Check size={16} aria-hidden="true" />{t('site.calc.included')}</span>;
  const no = <span className="cz-no"><Minus size={16} aria-hidden="true" /><span>{t('site.calc.no')}</span></span>;
  if (item === 'pms' || item === 'ical') return included;
  if (item === 'owners') return plan === 'agency' ? included : no;
  const status = access(plan, item);
  if (status === 'included') return included;
  if (status === 'unavailable') return no;
  if (plan === 'agency' && units >= AGENCY_QUOTE_FROM) return <span>{t('site.pricing.quote')}</span>;
  if (item === 'identification') {
    const { perCheck, nfcSupplement } = SITE_ADDON_RATES.identification;
    return (
      <span className="cz-addon-rate">
        {t('site.calc.perCheck', { amount: euro(perCheck) })}
        <small>{t('site.calc.nfc', { amount: euro(nfcSupplement) })}</small>
      </span>
    );
  }
  const cost = addonCost({ ...EXAMPLE, plan, properties: units }, item);
  if (cost === null) return <span>—</span>;
  const tariff = SITE_ADDON_RATES[item as keyof typeof SITE_ADDON_RATES];
  const unitRate = plan === 'agency' && 'agencyPerProperty' in tariff ? tariff.agencyPerProperty :
    'perProperty' in tariff ? tariff.perProperty : null;
  return (
    <span className="cz-addon-rate">
      + {euro(cost)}
      {unitRate !== null && (
        <small>{'perProperty' in tariff ? `${euro(tariff.monthly)} + ` : ''}
          {t('site.calc.perUnit', { amount: euro(unitRate) })}
        </small>
      )}
    </span>
  );
}

const CAPACITY = ['properties', 'seats'] as const;
const ROWS: Row[] = ['pms', 'ical', 'owners', ...ADDONS];

export function PlanComparison({ units, onUnits, onCalculate }: ComparisonProps) {
  const { t, i18n } = useTranslation();
  const [pair, setPair] = useState<SitePlanId[]>(['pro', 'scale']);
  const valid = validField('properties', units);
  const choose = (index: number, plan: SitePlanId) => {
    const next = [...pair];
    if (pair.includes(plan)) next[1 - index] = pair[index];
    next[index] = plan;
    setPair(next);
  };
  const names = (id: SitePlanId) => t(`site.pricing.plans.${id}.name`);
  return (
    <div className="cz-compare-plans">
      <div className="cz-compare-controls">
        <div>
          <h3>{t('site.calc.compare')}</h3>
          <p>{t('site.calc.compareIntro')}</p>
        </div>
        <label>{t('site.calc.fields.properties')}
          <input type="number" inputMode="numeric" min={LIMITS.properties[0]} max={LIMITS.properties[1]}
            value={Number.isFinite(units) ? units : ''} onChange={event => onUnits(event.target.valueAsNumber)} aria-invalid={!valid} />
        </label>
      </div>
      {!valid && <p role="alert">{t('site.calc.invalidUnits')}</p>}
      <div className="cz-mobile-plans">
        {pair.map((id, index) => (
          <label key={index}>{t(index ? 'site.calc.right' : 'site.calc.left')}
            <select value={id} onChange={e => choose(index, e.target.value as SitePlanId)}>
              {SITE_PLANS.map(p => <option key={p.id} value={p.id}>{names(p.id)}</option>)}
            </select>
          </label>
        ))}
      </div>
      <table>
        <caption className="sr-only">{t('site.calc.compare')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('site.calc.monthly')}</th>
            {SITE_PLANS.map(({ id, monthly }) => {
              const amount = baseCost(id, units);
              return (
                <th scope="col" key={id} data-slot={pair.indexOf(id)}>
                  <button type="button" onClick={() => onCalculate(id)} aria-label={t('site.calc.choose', { name: names(id) })}>
                    {names(id)}<ArrowRight size={14} aria-hidden="true" />
                  </button>
                  <span>{amount !== null ? formatEuro(amount, i18n.language) : !valid ? '—' :
                    id === 'agency' ? t('site.pricing.quote') : t('site.calc.limit', { amount: formatEuro(monthly, i18n.language) })}</span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {CAPACITY.map(field => (
            <tr key={field}>
              <th scope="row">{t(`site.calc.features.${field}`)}</th>
              {SITE_PLANS.map(p => (
                <td key={p.id} data-slot={pair.indexOf(p.id)}>{p[field] ?? t('site.calc.unlimited')}</td>
              ))}
            </tr>
          ))}
          {ROWS.map(id => (
            <tr key={id} data-highlight={id === 'ai' || undefined}>
              <th scope="row">
                {t(`site.calc.features.${id}`)}
                {id === 'sdi' && <small>{t('site.calc.dependency')}</small>}
              </th>
              {SITE_PLANS.map(plan => (
                <td key={plan.id} data-slot={pair.indexOf(plan.id)}>
                  <Availability item={id} plan={plan.id} units={units} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="cz-calc-foot">{t('site.calc.fineprint')}</p>
    </div>
  );
}
