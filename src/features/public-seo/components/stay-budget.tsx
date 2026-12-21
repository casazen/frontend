import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/utils';

interface Props {
  nights: number;
  tax: number;
  price: string;
  adults: number;
}

function cents(value: string) {
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(value)) return null;
  return Math.round(Number(value.replace(',', '.')) * 100);
}

export function StayBudget({ nights, tax, price, adults }: Props) {
  const { t, i18n } = useTranslation();
  const [nightly, setNightly] = useState(price);
  const [extra, setExtra] = useState('');
  const [people, setPeople] = useState(String(adults));
  const perNight = cents(nightly);
  const fees = cents(extra || '0');
  const count = Number(people);
  const valid = perNight !== null && fees !== null && Number.isInteger(count) && count >= 1 && count <= 200;
  const total = valid ? perNight * nights + fees + Math.round(tax * 100) : 0;
  const base = Math.floor(total / count);
  const remainder = total % count;
  const amount = (value: number) => formatCurrency(value / 100, 'EUR', i18n.language);
  return (
    <details className="public-site-card mt-5 p-4">
      <summary className="cursor-pointer font-semibold">{t('publicSeo.costs.title')}</summary>
      <p className="my-3 text-sm">{t('publicSeo.costs.hint')}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">{t('publicSeo.costs.price')}
          <Input className="mt-1" inputMode="decimal" value={nightly} readOnly={price !== ''} onChange={event => setNightly(event.target.value)} />
        </label>
        <label className="text-sm">{t('publicSeo.costs.extra')}
          <Input className="mt-1" inputMode="decimal" value={extra} onChange={event => setExtra(event.target.value)} />
        </label>
        <label className="text-sm">{t('publicSeo.costs.people')}
          <Input className="mt-1" type="number" min={1} max={200} value={people} onChange={event => setPeople(event.target.value)} />
        </label>
      </div>
      <div aria-live="polite" className="mt-4 space-y-1 tabular-nums">
        {valid ? <>
          <p className="text-lg font-semibold">{t('publicSeo.costs.total', { amount: amount(total) })}</p>
          <p>{t('publicSeo.costs.average', { amount: amount(Math.round(total / nights)) })}</p>
          <p>{t('publicSeo.costs.shares', { people: count - remainder, amount: amount(base) })}</p>
          {remainder > 0 && <p>{t('publicSeo.costs.shares', { people: remainder, amount: amount(base + 1) })}</p>}
        </> : <p>{t('publicSeo.costs.invalid')}</p>}
      </div>
    </details>
  );
}
