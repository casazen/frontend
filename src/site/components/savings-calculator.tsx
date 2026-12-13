import { useState } from 'react';
import { ArrowDown, ArrowRight, ChevronDown, RotateCcw, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { access, ADDONS, addonCost, changePlan, estimate, EXAMPLE, LIMITS, suggestPlan, toggleAddon, validField, withRequired,
  type Scenario } from '../site-estimate';
import { interpretNeeds } from '../site-needs';
import { formatEuro, SITE_ADDON_RATES, SITE_PLANS, type SitePlanId } from '../site-pricing';
import type { SiteLegal } from '../site-config';
import { inviteHref } from '../site-links';

interface Props {
  scenario: Scenario;
  update: (next: Scenario) => void;
  legal: SiteLegal;
}

function AddonPicker({ scenario: s, update }: Omit<Props, 'legal'>) {
  const { t, i18n } = useTranslation();
  const options = ADDONS.filter(id => access(s.plan, id) === 'extra');
  const selected = options.filter(id => s.modules.includes(id));
  return (
    <details className="cz-picker" key={s.plan} open={selected.length > 0}>
      <summary>{t('site.calc.selectExtras', { count: selected.length })}<ChevronDown size={18} aria-hidden="true" /></summary>
      {options.map(id => {
        const name = t(`site.calc.features.${id}`);
        const price = addonCost(s, id);
        const checked = selected.includes(id);
        return (
          <div className="cz-picker-item" key={id}>
            <label>
              <input type="checkbox" checked={checked} aria-label={name}
                onChange={event => update({ ...s, modules: toggleAddon(s.modules, id, event.target.checked) })} />
              <span>{name}{id === 'sdi' && <small>{t('site.calc.dependency')}</small>}</span>
              <strong>{id === 'identification' && !checked
                ? t('site.calc.perCheck', { amount: formatEuro(SITE_ADDON_RATES.identification.perCheck, i18n.language) })
                : price === null ? '—' : `+ ${formatEuro(price, i18n.language)}`}</strong>
            </label>
            {checked && id === 'identification' && (
              <div className="cz-checks">
                <label>{t('site.calc.checks', { price: formatEuro(SITE_ADDON_RATES.identification.perCheck, i18n.language) })}
                  <input type="number" step={1} min={0} max={LIMITS.checks[1]} inputMode="numeric"
                    value={Number.isFinite(s.checks) ? s.checks : ''}
                    onChange={e => update({ ...s, checks: e.target.valueAsNumber })} />
                </label>
                <label>
                  <input type="checkbox" checked={s.nfc} onChange={e => update({ ...s, nfc: e.target.checked })} />
                  {t('site.calc.nfc', { amount: formatEuro(SITE_ADDON_RATES.identification.nfcSupplement, i18n.language) })}
                </label>
              </div>
            )}
          </div>
        );
      })}
      <p className="cz-calc-foot">{t('site.calc.fineprint')}</p>
    </details>
  );
}

function SavingsResult({ scenario: s, result, legal }: Pick<Props, 'scenario' | 'legal'> & { result: ReturnType<typeof estimate> }) {
  const { t, i18n } = useTranslation();
  const [yearly, setYearly] = useState(false);
  const { base, monthly, hours, timeValue, cash, benefit, extras } = result;
  const name = t(`site.pricing.plans.${s.plan}.name`);
  const factor = yearly ? 12 : 1;
  const amount = (cost: number | null) => cost === null ? '—' :
    formatEuro(Math.round(cost * factor * 100) / 100, i18n.language);
  const priceError = !validField('properties', s.properties) ? t('site.calc.invalidUnits') :
    s.plan === 'agency' ? t('site.calc.quoteAgency') :
      t('site.calc.overLimit', { name, count: SITE_PLANS.find(p => p.id === s.plan)?.properties });
  const href = inviteHref(legal.email, t('site.pricing.inviteSubject', { name }));
  return (
    <aside className="cz-balance" id="cz-balance" tabIndex={-1}>
      <div className="cz-balance-top">
        <h3>{t('site.calc.estimate')}</h3>
        <div>
          {[false, true].map(annual => (
            <button type="button" key={String(annual)} aria-pressed={yearly === annual} onClick={() => setYearly(annual)}>
              {t(annual ? 'site.calc.year' : 'site.calc.month')}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <p className="cz-amount">{t('site.calc.price')}<strong>{amount(monthly)}</strong></p>
        <dl>
          <div><dt>{t('site.calc.planName', { name })}</dt><dd>{amount(base)}</dd></div>
          {extras.map(e => <div key={e.id}>
            <dt>{t(`site.calc.features.${e.id}`)}</dt>
            <dd>{e.price === null ? '—' : amount(e.price)}</dd>
          </div>)}
        </dl>
        {monthly === null && <p className="cz-price-alert">
          {base === null ? priceError : t('site.calc.invalidChecks')}
        </p>}
        <dl className="cz-saving-details">
          <div><dt>{t('site.calc.cash')}</dt><dd>{amount(cash)}</dd></div>
          <div><dt>{t('site.calc.hours')}</dt><dd>{hours === null ? '—' : t('site.calc.time', {
            hours: Number((hours * factor).toFixed(2)).toLocaleString(i18n.language),
          })}</dd></div>
          <div><dt>{t('site.calc.value')}</dt><dd>{amount(timeValue)}</dd></div>
        </dl>
        <div className="cz-benefit" data-negative={benefit !== null && benefit < 0 || undefined}>
          <div>{t('site.calc.benefit')}<strong>{amount(benefit)}</strong></div>
          <p>{t(benefit !== null && benefit < 0 ? 'site.calc.loss' : 'site.calc.explain')}</p>
        </div>
      </div>
      <p>{t(yearly ? 'site.calc.annualNote' : 'site.calc.monthlyNote')}</p>
      {href && <a className="cz-pricing-invite" href={href}>{t('site.invite.cta')}</a>}
    </aside>
  );
}

const NUMERIC_FIELDS = ['properties', 'tools', 'hourly', 'bookings', 'minutes'] as const;

export function SavingsCalculator({ scenario: s, update, legal }: Props) {
  const { t, i18n } = useTranslation();
  const [description, setDescription] = useState('');
  const [feedback, setFeedback] = useState('');
  const result = estimate(s);
  const numberField = (id: keyof typeof LIMITS, disabled = false) => {
    const decimal = id === 'tools' || id === 'hourly';
    return (
      <label className="cz-calc-field" key={id}>
        {t(`site.calc.fields.${id}`)}
        <input type="number" inputMode={decimal ? 'decimal' : 'numeric'} min={LIMITS[id][0]} max={LIMITS[id][1]}
          disabled={disabled} step={decimal ? 0.01 : 1} aria-invalid={!disabled && !validField(id, s[id])}
          value={Number.isFinite(s[id]) ? s[id] : ''}
          onChange={e => update({ ...s, [id]: e.target.valueAsNumber })} />
      </label>
    );
  };
  function suggest() {
    const phrase = description.trim() || t('site.calc.sample');
    if (!description.trim()) setDescription(phrase);
    const { modules, owners, seats, ...numbers } = interpretNeeds(phrase);
    const keys = Object.keys(numbers) as (keyof typeof numbers)[];
    if ((!keys.length && !modules.length && !owners && !seats) || keys.some(k => !validField(k, numbers[k]!))) {
      setFeedback('unrecognized');
      return;
    }
    const plan = suggestPlan(numbers.properties ?? s.properties, modules, owners, seats);
    update({ ...s, ...numbers, modules: withRequired(modules), plan });
    setFeedback('suggested');
  }

  return (
    <div className="cz-calculator">
      <div className="cz-inputs">
        <button type="button" className="cz-quick-total" onClick={() => {
          const balance = document.getElementById('cz-balance');
          balance?.focus({ preventScroll: true });
          balance?.scrollIntoView();
        }}>
          <span>{t('site.calc.monthly')}<strong>{result.monthly === null ? '—' : formatEuro(result.monthly, i18n.language)}</strong></span>
          <span>{t('site.calc.cash')}<strong>{result.cash === null ? '—' : formatEuro(result.cash, i18n.language)}</strong></span>
          <ArrowDown size={18} aria-hidden="true" />
        </button>
        <div className="cz-calc-heading">
          <h3>{t('site.calc.heading')}</h3>
          <button type="button" className="cz-reset" onClick={() => { update(EXAMPLE); setDescription(''); setFeedback(''); }}>
            <RotateCcw size={15} aria-hidden="true" />{t('site.calc.reset')}
          </button>
        </div>
        <p className="cz-calc-foot">{t('site.calc.instructions')}</p>
        <div className="cz-ai-entry">
          <textarea maxLength={400} rows={2} placeholder={t('site.calc.sample')} aria-label={t('site.calc.describe')}
            value={description} onChange={e => { setDescription(e.target.value); setFeedback(''); }} />
          <button type="button" onClick={suggest}>
            <Sparkles size={16} aria-hidden="true" />{t(description.trim() ? 'site.calc.suggest' : 'site.calc.try')}
          </button>
        </div>
        {feedback && <p role="status" className="cz-calc-feedback">{t(`site.calc.${feedback}`)}
          {feedback === 'suggested' && <strong>{[t(`site.pricing.plans.${s.plan}.name`),
            ...s.modules.map(id => t(`site.calc.features.${id}`))].join(' · ')}</strong>}</p>}
        <div className="cz-calc-grid">
          <label className="cz-calc-field">{t('site.calc.plan')}
            <select value={s.plan} onChange={e => {
              const plan = e.target.value as SitePlanId;
              update(changePlan(s, plan));
              setFeedback('');
            }}>
              {SITE_PLANS.map(p => <option value={p.id} key={p.id}>{t(`site.pricing.plans.${p.id}.name`)}</option>)}
            </select>
          </label>
          {NUMERIC_FIELDS.map(id => numberField(id, !result.ai && id !== 'properties' && id !== 'tools'))}
        </div>
        {!result.ai && s.plan !== 'starter' && (
          <button className="cz-choose-plan" type="button" onClick={() => update({ ...s, modules: toggleAddon(s.modules, 'ai', true) })}>
            <Sparkles size={17} aria-hidden="true" />{t('site.calc.addAi')} <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
        <AddonPicker scenario={s} update={update} />
        {s.plan === 'starter' && <p className="cz-calc-foot">{t('site.calc.starter')}</p>}
        <details className="cz-calc-help">
          <summary>{t('site.calc.how')}<ChevronDown size={18} aria-hidden="true" /></summary>
          <p className="cz-calc-foot">{t('site.calc.formula')}</p>
        </details>
      </div>
      <SavingsResult scenario={s} result={result} legal={legal} />
    </div>
  );
}
