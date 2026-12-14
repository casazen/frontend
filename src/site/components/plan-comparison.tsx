import { useTranslation } from 'react-i18next';
import { MODULE_IDS, SITE_PLANS, MODULES, formatEuro } from '../site-pricing';
import { quote } from '../site-estimate';

export function PlanComparison({ units, homes }: { units: number; homes: number }) {
  const { t, i18n } = useTranslation();
  const euro = (n: number) => formatEuro(n, i18n.language);
  const plans = [quote('agency', units), quote('host', homes)];
  return (
    <div className="cz-compare-plans" id="confronto">
      <div className="cz-compare-controls"><h3>{t('site.calc.compare')}</h3></div>
      <table>
        <thead><tr>
          <th scope="col">{t('site.calc.monthly')}</th>
          {SITE_PLANS.map(({ id }, i) => <th scope="col" key={id}>{t(`site.pricing.${id}`)}
            <span>{plans[i] ? t('site.pricing.units', { count: i === 0 ? units : homes }) : '—'}</span>
          </th>)}
        </tr></thead>
        <tbody>
          <tr><th scope="row">{t('site.pricing.baseFee')}</th>{plans.map((p,i) => <td key={i}>{p ? euro(p.base) : '—'}</td>)}</tr>
          <tr><th scope="row">{t('site.pricing.benefits.owners')}</th><td>{t('site.calc.included')}</td><td>{t('site.calc.no')}</td></tr>
          {MODULE_IDS.map(key => <tr key={key}><th scope="row">{t(`site.pricing.${key}`)}</th>
            {plans.map((_,i) => <td key={i}>+ {euro(MODULES[key].monthly)}</td>)}</tr>)}
        </tbody>
        <tfoot><tr><th scope="row">{t('site.calc.allIn')}</th>
          {plans.map((p,i) => <td key={i}>{p ? euro(p.total) : '—'}</td>)}</tr></tfoot>
      </table>
      <p className="cz-calc-foot">{t('site.pricing.exclusions', { ai: euro(MODULES.ai.refill), sdi: euro(MODULES.sdi.refill) })}</p>
    </div>
  );
}
