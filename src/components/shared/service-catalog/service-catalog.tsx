import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutGrid, Search, SlidersHorizontal, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ServiceCover } from './service-cover';

const SORT_OPTIONS = ['', 'low', 'high', 'az'] as const;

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
export function ServiceCatalog({ items, renderAction, language, search = true, compact = false, searchLabel, empty, testId }: {
  items: CatalogCard[];
  renderAction?: (id: string) => ReactNode;
  language?: string;
  search?: boolean;
  compact?: boolean;
  searchLabel?: string;
  empty?: string;
  testId?: string;
}) {
  const { t } = useTranslation('catalog', { lng: language });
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
  const activeFilters = [seller, status, max, !compact && sort].filter(Boolean).length;
  function reset() { setTerm(''); setCategory(''); setSeller(''); setStatus(''); setMax(''); setSort(''); }
  const sortSelect = <select className={selectStyle} aria-label={t('sort')} value={sort} onChange={e => setSort(e.target.value)}>
    {SORT_OPTIONS.map(k => <option key={k} value={k}>{t(k || 'sort')}</option>)}
  </select>;
  return <section className="grid min-w-0 gap-3">
    <div className={cn('service-catalog-toolbar flex flex-wrap items-center gap-2', !compact && 'md:flex-nowrap')}>
      {search && <label className={cn('flex min-h-11 flex-1 items-center gap-2 rounded-lg border bg-background px-3 focus-within:ring-2 focus-within:ring-ring', compact ? 'min-w-[min(100%,12rem)]' : 'min-w-0 md:w-70 md:flex-none')}>
        <Search className="size-4 shrink-0" aria-hidden="true" /><input type="search" aria-label={searchLabel ?? t('search')} placeholder={searchLabel ?? t('search')}
          className="min-w-0 flex-1 bg-transparent py-2" value={term} onChange={e => setTerm(e.target.value)} /></label>}
      {categories.length > (compact ? 1 : 0) && <div className={cn('service-catalog-chips -m-1 flex min-w-0 gap-2 overflow-x-auto p-1', compact ? 'order-last basis-full' : 'max-md:order-last max-md:basis-full md:flex-1')}>{['', ...categories].map(c => <button type="button" key={c} aria-pressed={c === category}
      className="min-h-11 shrink-0 whitespace-nowrap rounded-full border bg-card px-3 text-sm font-medium aria-pressed:bg-foreground aria-pressed:text-background" onClick={() => setCategory(c)}>{c || <><LayoutGrid className="mr-1 inline size-4" />{t('all')}</>}</button>)}</div>}
      <Button variant="outline" type="button" className={cn('shrink-0', !compact && 'ms-auto')} aria-expanded={filters} onClick={() => setFilters(!filters)}><SlidersHorizontal />{t('filters')}{activeFilters > 0 && ` (${activeFilters})`}</Button>
      {compact && sortSelect}
    </div>
    {filters && <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
      {!compact && sortSelect}
      {sellers.length > 1 && <label className="grid gap-1 text-sm">{t('seller')}<select className={selectStyle} value={seller} onChange={e => setSeller(e.target.value)}><option value="">{t('any')}</option>{sellers.map(s => <option key={s}>{s}</option>)}</select></label>}
      {states.length > 0 && <label className="grid gap-1 text-sm">{t('visibility')}<select className={selectStyle} value={status} onChange={e => setStatus(e.target.value)}><option value="">{t('any')}</option>{states.map(s => <option key={s}>{s}</option>)}</select></label>}
      <label className="grid gap-1 text-sm">{t('max')}<input className={selectStyle} type="number" min="0" step="any" value={max} onChange={e => setMax(e.target.value)} /></label>
    </div>}
    <div className="flex items-center justify-between text-sm text-muted-foreground"><span role="status">{t('results', { count: rows.length })}</span>
      {(query || category || sort || activeFilters > 0) && <button type="button" className="service-catalog-reset min-h-11 underline" onClick={reset}>{t('reset')}</button>}</div>
    {rows.length === 0 && <p>{empty && items.length === 0 ? empty : t('none')}</p>}
    <ul data-testid={testId} className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] items-stretch gap-4">
      {rows.map(item => {
        const action = renderAction?.(item.id);
        return <li key={item.id} className="flex min-w-0"><article data-testid={item.testId} aria-label={item.name} className="service-catalog-item flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg border bg-card text-card-foreground">
        <div className="relative"><ServiceCover name={item.name} photo={item.photo} category={item.category} />
          {item.status && <span className={'absolute bottom-2 left-2 rounded-sm px-2 py-1 text-xs font-medium '+(item.active?'bg-success-soft text-success-foreground':'bg-card text-card-foreground')}>{item.status}</span>}</div>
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
