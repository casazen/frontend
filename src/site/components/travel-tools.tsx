import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { hostQuote, rates, visitorQuote, type Category } from '../travel-math';

const input = 'mt-2 block min-h-12 w-full rounded-xl border border-ink-700/30 bg-white px-3 text-base text-ink-900 focus:ring-2 focus:ring-terra-500';
const box = 'grid min-w-0 gap-5 rounded-3xl border border-ink-700/15 bg-cream-50 p-5 sm:p-7 lg:grid-cols-2';
const fields = 'grid min-w-0 content-start gap-4 sm:grid-cols-2';
const panel = 'min-w-0 space-y-3 rounded-2xl bg-ink-800 p-5 text-white [overflow-wrap:anywhere]';
const row = 'flex flex-wrap justify-between gap-2 border-b border-white/25 pb-2 tabular-nums';
const currency = 'CHF';
const taxStart = { nights: '3', people: '3', young: '1', local: '0', other: '0', paid: '0' };
const hostStart = { nightly: '120', sold: '15', fixed: '500', variable: '20', first: '15', second: '3' };

function useNumbers() {
  const { t, i18n } = useTranslation();
  const money = (amount: number) => (amount / 100).toLocaleString(i18n.language === 'it' ? 'it-IT' : 'en-GB', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  return { t, money };
}

function Inputs<T extends typeof taxStart | typeof hostStart>({ data, update }: { data: T; update: (next: T) => void }) {
  const { t } = useTranslation();
  return <>{(Object.keys(data) as (keyof T & string)[]).map(key => (
    <label key={key} className="min-w-0 text-sm font-semibold text-ink-800">{t(`site.tools.${key}`)}
      <input className={input} inputMode={['nights', 'people', 'young', 'local', 'other', 'sold'].includes(key) ? 'numeric' : 'decimal'}
        value={String(data[key])} onChange={e => update({ ...data, [key]: e.target.value })} />
    </label>
  ))}</>;
}

export function TicinoTax() {
  const { t, money } = useNumbers();
  const [category, setCategory] = useState<Category>('apartment');
  const [data, update] = useState(taxStart);
  const quote = visitorQuote(category, data);
  return <div className={box}>
    <div className={fields}>
      <label className="min-w-0 text-sm font-semibold text-ink-800 sm:col-span-2">{t('site.tools.category')}
        <select className={input} value={category} onChange={e => setCategory(e.target.value as Category)}>
          {(Object.keys(rates) as Category[]).map(key => <option key={key} value={key}>{t(`site.tools.${key}`)} · {money(rates[key])} {currency}</option>)}
        </select>
      </label>
      <Inputs data={data} update={update} />
      <button type="button" className="cz-guide-index" onClick={() => { setCategory('apartment'); update(taxStart); }}>{t('site.tools.reset')}</button>
    </div>
    <div className={panel} aria-live="polite" data-testid="visitor-quote">
      {quote ? <>
        <p>{t('site.tools.total')}</p>
        <p className="text-3xl font-bold">CHF {money(quote.total)}</p>
        <p>{t('site.tools.basis', { guests: quote.taxable, nights: data.nights, rate: money(rates[category]) })}</p>
        {quote.balance < 0 ? <p>{t('site.tools.overpaid')}</p> :
          <p className={row}>{t('site.tools.due')} <strong>CHF {money(quote.balance)}</strong></p>}
        <p>{t('site.tools.check')}</p>
      </> : <p role="alert">{t('site.tools.invalidTax')}</p>}
    </div>
  </div>;
}

export function HostComparison() {
  const { t, money } = useNumbers();
  const [data, update] = useState(hostStart);
  const q = hostQuote(data);
  const [unit, setUnit] = useState('CHF');
  const cash = (n: number) => unit + ' ' + money(n);
  const channels = ['first', 'second'] as const;
  return <div className={box}>
    <div className={fields}>
      <label className="sm:col-span-2">{t('site.tools.unit')}
        <select className={input} value={unit} onChange={e => setUnit(e.target.value)}>
          {['CHF', 'EUR'].map(code => <option key={code}>{code}</option>)}
        </select>
      </label>
      <Inputs data={data} update={update} />
      <button type="button" className="cz-guide-index" onClick={() => { setUnit('CHF'); update(hostStart); }}>{t('site.tools.reset')}</button>
    </div>
    <div className={panel} aria-live="polite" data-testid="host-quote">
      {q ? <>
        <p className={row}>{t('site.tools.gross')} <strong>{cash(q.gross)}</strong></p>
        <p className={row}>{t('site.tools.costs')} <strong>{cash(q.costs)}</strong></p>
        {channels.map(key => <div key={key} className="space-y-2">
          <h3 className="text-lg font-semibold">{t(`site.tools.${key}`)} · {data[key]}%</h3>
          <p className={row}>{t('site.tools.fee')} <strong>{cash(q[key].commission)}</strong></p>
          <p className={row}>{t('site.tools.margin')} <strong>{cash(q[key].margin)}</strong></p>
          <p className={row}>{t('site.tools.even')} <strong>{q[key].breakEven ?? t('site.tools.unreachable')}</strong></p>
        </div>)}
      </> : <p role="alert">{t('site.tools.invalidHost')}</p>}
    </div>
  </div>;
}
