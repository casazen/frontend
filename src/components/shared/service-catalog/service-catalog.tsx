import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutGrid, Search, SlidersHorizontal, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ServiceCover } from './service-cover';

export interface CatalogCard {
  id: string;
  name: string;
  category?: string;
  seller?: string;
  photo?: string | null;
  summary?: string | null;
  price?: number | null;
  priceLabel?: string;
  status?: string;
  active?: boolean;
  testId?: string;
}
export function ServiceCatalog({ items, renderAction, language, search = true, searchLabel, empty, testId }: {
  items: CatalogCard[];
  renderAction?: (id: string) => ReactNode;
  language?: string;
  search?: boolean;
  searchLabel?: string;
  empty?: string;
  testId?: string;
}) {
  const { t } = useTranslation(undefined, { lng: language });
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('');
  const [seller, setSeller] = useState('');
  const [status, setStatus] = useState('');
  const [max, setMax] = useState('');
  const [sort, setSort] = useState('');
  const [filters, setFilters] = useState(false);
  const categories = [...new Set(items.map(item => item.category).filter((x): x is string => !!x))];
  const sellers = [...new Set(items.map(item => item.seller).filter((x): x is string => !!x))];
  const states = [...new Set(items.map(item => item.status).filter((x): x is string => !!x))];
  const query = term.trim().toLocaleLowerCase();
  const rows = items.filter(item => (!query || [item.name, item.seller, item.summary, item.category].join(' ').toLocaleLowerCase().includes(query))
    && (!category || item.category === category) && (!seller || item.seller === seller)
    && (!status || item.status === status) && (!max || (item.price != null && item.price <= Number(max))));
  if (sort === 'az') rows.sort((a, b) => a.name.localeCompare(b.name, language));
  if (sort === 'low' || sort === 'high') rows.sort((a, b) => {
    if (a.price == null || b.price == null) return Number(a.price == null) - Number(b.price == null);
    return sort === 'low' ? a.price - b.price : b.price - a.price;
  });
  const selectStyle = 'min-h-11 max-w-full rounded-lg border bg-background px-3 text-sm';
  const activeFilters = [seller, status, max].filter(Boolean).length;
  function reset() { setTerm(''); setCategory(''); setSeller(''); setStatus(''); setMax(''); setSort(''); }
  return <section className="grid min-w-0 gap-3">
    <div className="service-catalog-toolbar flex flex-wrap gap-2">
      {search && <label className="flex min-h-11 min-w-[min(100%,12rem)] flex-1 items-center gap-2 rounded-lg border bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
        <Search className="size-4 shrink-0" aria-hidden="true" /><input type="search" aria-label={searchLabel ?? t('serviceCatalog.search')} placeholder={searchLabel ?? t('serviceCatalog.search')}
          className="min-w-0 flex-1 bg-transparent py-2" value={term} onChange={e => setTerm(e.target.value)} /></label>}
      <Button variant="outline" type="button" aria-expanded={filters} onClick={() => setFilters(!filters)}><SlidersHorizontal />{t('serviceCatalog.filters')}{activeFilters > 0 && ` (${activeFilters})`}</Button>
      <select className={selectStyle} aria-label={t('serviceCatalog.sort')} value={sort} onChange={e => setSort(e.target.value)}>
        {['','low','high','az'].map(k => <option key={k} value={k}>{t('serviceCatalog.' + (k || 'sort'))}</option>)}
      </select>
    </div>
    {filters && <div className="flex flex-wrap gap-3 rounded-xl border bg-card p-3">
      {sellers.length > 1 && <label className="grid gap-1 text-sm">{t('serviceCatalog.seller')}<select className={selectStyle} value={seller} onChange={e => setSeller(e.target.value)}><option value="">{t('serviceCatalog.any')}</option>{sellers.map(s => <option key={s}>{s}</option>)}</select></label>}
      {states.length > 0 && <label className="grid gap-1 text-sm">{t('serviceCatalog.visibility')}<select className={selectStyle} value={status} onChange={e => setStatus(e.target.value)}><option value="">{t('serviceCatalog.any')}</option>{states.map(s => <option key={s}>{s}</option>)}</select></label>}
      <label className="grid gap-1 text-sm">{t('serviceCatalog.max')}<input className={selectStyle} type="number" min="0" step="any" value={max} onChange={e => setMax(e.target.value)} /></label>
    </div>}
    {categories.length > 0 && <div className="service-catalog-chips flex flex-wrap gap-2">{['', ...categories].map(c => <button type="button" key={c} aria-pressed={c === category}
      className="min-h-11 rounded-full border bg-card px-3 text-sm font-medium aria-pressed:bg-foreground aria-pressed:text-background" onClick={() => setCategory(c)}>{c || <><LayoutGrid className="mr-1 inline size-4" />{t('serviceCatalog.all')}</>}</button>)}</div>}
    <div className="flex items-center justify-between text-sm text-muted-foreground"><span role="status">{t('serviceCatalog.results', { count: rows.length })}</span>
      {(query || category || activeFilters > 0) && <button type="button" className="service-catalog-reset min-h-11 underline" onClick={reset}>{t('serviceCatalog.reset')}</button>}</div>
    {rows.length === 0 && <p>{empty && items.length === 0 ? empty : t('serviceCatalog.none')}</p>}
    <ul data-testid={testId} className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] items-stretch gap-4">
      {rows.map(item => {
        const action = renderAction?.(item.id);
        return <li key={item.id} className="flex min-w-0"><article data-testid={item.testId} aria-label={item.name} className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-sm">
        <div className="relative"><ServiceCover name={item.name} photo={item.photo} category={item.category} />
          {item.status && <span className={'absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm '+(item.active?'bg-success-soft text-success-foreground':'bg-card text-card-foreground')}>{item.status}</span>}</div>
        <div className="flex flex-1 flex-col gap-1.5 p-4">{item.category && <small className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{item.category}</small>}
          <h3 className="break-words text-lg font-semibold leading-tight">{item.name}</h3>
          {item.seller && <p className="text-sm text-muted-foreground"><Store aria-hidden="true" className="mr-1 inline size-4" />{item.seller}</p>}
          {item.summary && <p className="break-words text-sm">{item.summary}</p>}
          {item.priceLabel && <strong className="mt-auto pt-2">{item.priceLabel}</strong>}</div>
        {action && <div className="border-t px-4 py-2">{action}</div>}
      </article></li>;
      })}
    </ul>
  </section>;
}
