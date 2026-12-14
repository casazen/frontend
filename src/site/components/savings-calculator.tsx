import { ArrowRight, Check, ChevronDown, Clock3, Minus, Plus, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { estimate, EXAMPLE_ACTIVITY, MAX_APARTMENTS } from '../site-estimate';
import { formatEuro } from '../site-pricing';

export function SavingsCalculator({ units, onUnits }: { units: number; onUnits: (units: number) => void }) {
  const { t, i18n } = useTranslation();
  const result = estimate(units);
  const euro = (n: number) => formatEuro(n, i18n.language);
  const number = (n: number) => n.toLocaleString(i18n.language, { maximumFractionDigits: 1 });
  const { staysPerApartment, minutesPerStay, hourlyValue } = EXAMPLE_ACTIVITY;
  return (
    <div className="cz-calculator">
      <div className="cz-calc-entry">
        <label htmlFor="cz-apartments">{t('site.calc.heading')}</label>
        <div className="cz-quantity">
          <button type="button" disabled={units <= 1 || !result} aria-label={t('site.calc.less')} onClick={() => onUnits(units - 1)}>
            <Minus aria-hidden="true" size={20} />
          </button>
          <input type="number" id="cz-apartments" inputMode="numeric" min={1} max={MAX_APARTMENTS} step={1}
            value={Number.isFinite(units) ? units : ''} aria-invalid={!result}
            onChange={e => onUnits(e.target.valueAsNumber)} onFocus={e => e.target.select()} />
          <button type="button" disabled={units >= MAX_APARTMENTS} aria-label={t('site.calc.more')} onClick={() => onUnits(result ? units + 1 : 1)}>
            <Plus aria-hidden="true" size={20} />
          </button>
        </div>
        {!result && <p role="alert">{t('site.calc.invalidUnits')}</p>}
        {result && (
          <div className="cz-recommend">
            <p>{t('site.calc.best')}</p>
            <div>
              <h3>{t(`site.pricing.plans.${result.plan.id}.name`)}</h3>
              <span><strong>{euro(result.plan.monthly)}</strong> {t('site.pricing.perMonth')}</span>
            </div>
            <p>{t(`site.calc.why.${result.plan.id}`)}</p>
            <p><Check size={17} aria-hidden="true" />{t('site.calc.native')}</p>
            <button type="button" onClick={() => { window.location.hash = 'confronto'; }}>
              {t('site.calc.compare')} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <div className="cz-savings" aria-live="polite" aria-atomic="true">
        <h3><Sparkles size={21} aria-hidden="true" />{t('site.calc.benefit')}</h3>
        <strong className="cz-saving-amount">{result ? euro(result.savings) : '—'}</strong>
        {result && <>
          <p>{t('site.calc.afterFee', { fee: euro(result.plan.monthly) })}</p>
          <p className="cz-saved-hours"><Clock3 size={20} aria-hidden="true" />
            {t('site.calc.hours', { hours: number(result.hours), stays: number(result.stays) })}
          </p>
          <details>
            <summary>{t('site.calc.how')} <ChevronDown aria-hidden="true" size={17} /></summary>
            <p>{t('site.calc.formula', { staysPerApartment, minutesPerStay, hourly: euro(hourlyValue),
              value: euro(result.value), fee: euro(result.plan.monthly), net: euro(result.savings) })}</p>
          </details>
          <p className="cz-fine">{t('site.calc.illustration', { staysPerApartment, minutesPerStay, hourly: euro(hourlyValue) })}</p>
        </>}
      </div>
      {result && <p className="cz-mandates">
        <strong>{t('site.calc.agency')}</strong>{' '}
        {result.agency === null ? t('site.calc.quoteAgency') : t('site.calc.agencyFee', { fee: euro(result.agency) })}
      </p>}
    </div>
  );
}
