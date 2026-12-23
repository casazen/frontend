import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, ExternalLink } from 'lucide-react';
import { FilterRow, FilterSearchInput, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { isDemoMode } from '@/config/demo.config';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { useSearchConsole } from '@/queries/use-admin-seo';
import type { SearchPage, SearchReport, SearchWindow } from '@/types/seo.types';
import { searchExample } from './search-example';

const timestampStyle = { dateStyle: 'medium', timeStyle: 'short' } as const;
const metricNames = ['impressions', 'clicks', 'ctr'];
const filterNames = ['status', 'group', 'comune'] as const;
const states = ['unknown', 'lost', 'crawled', 'discovered', 'redirect', 'excluded', 'indexed', 'unavailable', 'failed'];
const groups = ['product', 'manual', 'local', 'tax', 'stays'];
const intents = ['brand', 'software', 'guides', 'stays', 'other'];
const field = 'min-h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground';
const size = 8;
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const statusOf = (p: SearchPage) => p.inspection?.status ?? 'unavailable';

function priority(page: SearchPage) {
  if (page.group === 'product' && statusOf(page) === 'unknown') return 0;
  if (page.lostIndex) return 1;
  if (page.error || page.inSitemap === false) return 2;
  return statusOf(page) === 'indexed' ? 4 : 3;
}

function safeLink(value?: string | null, inspection = false) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password &&
      (!inspection || url.origin === 'https://search.google.com')) return url.href;
  } catch { return; }
}

export function SearchVisibility() {
  const { t, i18n } = useTranslation();
  const { data, isPending, isError, refetch, isFetching } = useSearchConsole();
  const [preview, setPreview] = useState(false);
  const example = isDemoMode || (preview && data?.state === 'disconnected');
  const report = example ? searchExample : data;
  return (
    <Card role="region" aria-labelledby="search-title">
      <CardContent className="space-y-4 p-4 text-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="search-title" className="font-sans text-base font-semibold tracking-normal">{t('admin.seo.visibility.title')}</h2>
            {report?.updatedAt && <p className="text-muted-foreground">{t('admin.seo.visibility.updated')} {formatRomeDateTime(report.updatedAt, i18n.language, timestampStyle)}</p>}
          </div>
          <a className="text-primary underline underline-offset-4" href="#seo-editor">{t('admin.seo.visibility.editor')}</a>
        </div>
        {!example && <div role="status" className="flex flex-wrap items-center justify-between gap-2">
          <span>{isPending ? t('admin.seo.visibility.loading') : isError ? t('admin.seo.visibility.network') : t('admin.seo.visibility.state.' + data?.state, { defaultValue: t('admin.seo.visibility.state.error') })}</span>
          <Button size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>{t('admin.seo.visibility.refresh')}</Button>
        </div>}
        {!example && data?.stale && <p role="alert">{t('admin.seo.visibility.stale')}</p>}
        {example && <p role="status" className="rounded-lg bg-surface-2 p-3 font-semibold">{t('admin.seo.visibility.sample')}</p>}
        {!isDemoMode && data?.state === 'disconnected' && <Button variant="outline" onClick={() => setPreview(!preview)}>{t(example ? 'admin.seo.visibility.close' : 'admin.seo.visibility.preview')}</Button>}
        {report && report.pages.length > 0 && <Inventory key={example ? 'demo' : 'live'} report={report} />}
      </CardContent>
    </Card>
  );
}

function Inventory({ report }: { report: SearchReport }) {
  const { t, i18n } = useTranslation();
  const [market, setMarket] = useState('ita');
  const [intent, setIntent] = useState('');
  const [filters, setFilters] = useState({ group: '', status: '', text: '', comune: '' });
  const [offset, setOffset] = useState(0);
  const number = (n?: number) => n == null ? '—' : n.toLocaleString(i18n.language);
  const date = (d: string) => formatStayDate(d, i18n.language, { day: 'numeric', month: 'short', year: 'numeric' });
  const [current, previous] = report.windows.filter(w => w.market === market).sort((a,b) => b.end.localeCompare(a.end));
  function metrics(w?: SearchWindow) {
    const c = intent ? w?.byIntent[intent] : w?.total;
    return [number(c?.impressions), number(c?.clicks), c?.impressions ?
      (c.clicks / c.impressions).toLocaleString(i18n.language, { style: 'percent', maximumFractionDigits: 2 }) : '—'];
  }
  const values = metrics(current);
  const prior = metrics(previous);
  const inspected = report.pages.filter(p => statusOf(p) !== 'unavailable').length;
  const indexed = report.pages.filter(p => statusOf(p) === 'indexed').length;
  const comuni = [...new Set(report.pages.flatMap(p => p.comune ? [p.comune] : []))].sort();
  const rows = report.pages.filter(p =>
    (!filters.group || filters.group === p.group) && (!filters.comune || filters.comune === p.comune) &&
    (!filters.status || (filters.status === 'lost' ? p.lostIndex : filters.status === 'failed' ? p.error : filters.status === statusOf(p))) &&
    fold(p.path + ' ' + (p.comune ?? '')).includes(fold(filters.text))).sort((a,b) => priority(a) - priority(b));
  const start = offset >= rows.length ? 0 : offset;
  function change(name: string, value: string) {
    setFilters({ ...filters, [name]: value });
    setOffset(0);
  }
  const truncated = [current, previous].some(w => w?.pagesTruncated || w?.queriesTruncated);
  return <>
    <div className="grid gap-3 sm:grid-cols-2">
      <label>{t('admin.seo.visibility.market')}<select className={field} value={market} onChange={e => setMarket(e.target.value)}>
        <option value="ita">{t('admin.seo.visibility.italy')}</option><option value="all">{t('admin.seo.visibility.world')}</option>
      </select></label>
      <label>{t('admin.seo.visibility.segment')}<select className={field} value={intent} onChange={e => setIntent(e.target.value)}>
        <option value="">{t('admin.seo.visibility.total')}</option>{intents.map(k => <option key={k} value={k}>{t('admin.seo.visibility.intent.' + k)}</option>)}
      </select></label>
    </div>
    {current && <p>{date(current.start)} – {date(current.end)} {previous && <span className="text-muted-foreground"> · {t('admin.seo.visibility.vs')} {date(previous.start)} – {date(previous.end)}</span>}</p>}
    <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      <div className="rounded-lg bg-surface-2 p-3"><dt>{t('admin.seo.visibility.index')}</dt><dd className="text-xl font-semibold tabular-nums">{inspected ? indexed : '—'} / {report.pages.length}</dd><dd className="text-xs">{t('admin.seo.visibility.inventory', { n: inspected })}</dd></div>
      {metricNames.map((k,i) => <div key={k} className="rounded-lg bg-surface-2 p-3">
        <dt>{t('admin.seo.visibility.' + k)}</dt><dd className="text-xl font-semibold tabular-nums">{values[i]}</dd><dd className="text-xs">{t('admin.seo.visibility.vs')} {prior[i]}</dd>
      </div>)}
    </dl>
    <p className="text-xs text-muted-foreground">{t('admin.seo.visibility.privacy')}</p>
    {truncated && <p role="alert">{t('admin.seo.visibility.truncated')}</p>}
    <h3 className="border-t pt-4 font-semibold">{t('admin.seo.visibility.pages')}</h3>
    <FilterRow
      label={t('listView.filters.title')}
      search={<FilterSearchInput label={t('admin.seo.visibility.text')} placeholder={t('admin.seo.visibility.text')} value={filters.text} onChange={(event) => change('text', event.target.value)} />}
      end={
        <FiltersMenu
          count={filterNames.filter((name) => filters[name]).length}
          onClear={filterNames.some((name) => filters[name]) ? () => {
            setFilters({ ...filters, group: '', status: '', comune: '' });
            setOffset(0);
          } : undefined}
          triggerTestId="seo-visibility-filters-button"
        >
          <FiltersFields>
            {filterNames.map(name => <label key={name} className="block text-sm font-medium">{t('admin.seo.visibility.' + name)}
              <select className={field + ' mt-1.5 font-normal'} value={filters[name]} onChange={e => change(name, e.target.value)}>
                <option value="">{t('admin.seo.visibility.all')}</option>
                {(name === 'status' ? states : name === 'group' ? groups : comuni).map(v =>
                  <option key={v} value={v}>{name === 'comune' ? v : t('admin.seo.visibility.' + name + 'Labels.' + v)}</option>)}
              </select>
            </label>)}
          </FiltersFields>
        </FiltersMenu>
      }
    />
    <p role="status">{t('admin.seo.visibility.found', { n: rows.length, total: report.pages.length })}</p>
    <div className="divide-y border-y">{rows.slice(start, start+size).map(p =>
      <PageRow key={p.path} page={p} origin={report.origin} clicks={number(current?.byPath[p.path]?.clicks)} impressions={number(current?.byPath[p.path]?.impressions)} />)}
    </div>
    {rows.length > size && <div className="flex items-center justify-between gap-2">
      <Button variant="outline" disabled={!start} onClick={() => setOffset(start-size)}>{t('admin.seo.visibility.prev')}</Button>
      <span aria-live="polite">{start+1}–{Math.min(rows.length, start+size)} / {rows.length}</span>
      <Button variant="outline" disabled={start+size >= rows.length} onClick={() => setOffset(start+size)}>{t('admin.seo.visibility.next')}</Button>
    </div>}
  </>;
}

export function PageRow({ page, origin, clicks, impressions }: { page: SearchPage; origin: string | null; clicks: string; impressions: string }) {
  const { t, i18n } = useTranslation();
  const status = statusOf(page);
  const info = page.inspection;
  const stamp = (value?: string | null) => value ? formatRomeDateTime(value, i18n.language, timestampStyle) : '—';
  const flag = (value?: boolean | null) => value == null ? '—' : t(value ? 'admin.seo.visibility.yes' : 'admin.seo.visibility.no');
  const url = origin && safeLink(origin + page.path);
  const inspection = safeLink(info?.inspectionUrl, true);
  const mismatch = info?.canonical && info.declaredCanonical && info.canonical !== info.declaredCanonical;
  const action = page.error ? 'failed' : page.published === false ? 'unpublished' : page.inSitemap === false ? 'missing' : mismatch ? 'canonical' : status;
  return <details className="group">
    <summary className="grid min-h-12 cursor-pointer items-center gap-2 py-3 md:grid-cols-[minmax(0,1fr)_auto_auto]">
      <span className="flex items-center gap-2 font-medium [overflow-wrap:anywhere]"><ChevronRight aria-hidden className="size-4 shrink-0 group-open:rotate-90" />{page.path}</span>
      <span className="text-muted-foreground">{t('admin.seo.visibility.groupLabels.' + page.group)}</span>
      <Badge className="w-fit whitespace-normal" variant={page.error || page.lostIndex ? 'destructive' :
        status === 'indexed' ? 'success' : status === 'unavailable' ? 'secondary' : 'warning'}>{t('admin.seo.visibility.statusLabels.' + status)}{page.lostIndex && ' · ' + t('admin.seo.visibility.statusLabels.lost')}{page.error && ' · ' + t('admin.seo.visibility.statusLabels.failed')}</Badge>
    </summary>
    <div className="space-y-3 pb-4 [overflow-wrap:anywhere]">
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries({ published: flag(page.published), sitemap: flag(page.inSitemap), checked: stamp(info?.checkedAt),
          crawl: stamp(info?.lastCrawl), canonical: info?.canonical ?? '—', declared: info?.declaredCanonical ?? '—',
          clicks, impressions, reason: info?.reason ?? '—' }).map(([key,value]) =>
          <div key={key}><dt className="text-xs text-muted-foreground">{t('admin.seo.visibility.' + key)}</dt><dd>{value}</dd></div>)}
      </dl>
      {mismatch && <p>{t('admin.seo.visibility.mismatch')}</p>}
      <p className="rounded-md bg-surface-2 p-3"><strong>{t('admin.seo.visibility.action')} </strong>{t('admin.seo.visibility.steps.' + action)}</p>
      {url && <div className="flex flex-wrap gap-4 text-primary underline">
        <a href={url} target="_blank" rel="noopener noreferrer">{t('admin.seo.visibility.open')} <ExternalLink aria-hidden className="inline size-4" /></a>
        <a href={inspection ?? 'https://search.google.com/search-console'} target="_blank" rel="noopener noreferrer">{t(inspection ? 'admin.seo.visibility.inspect' : 'admin.seo.visibility.console')} <ExternalLink aria-hidden className="inline size-4" /></a>
      </div>}
    </div>
  </details>;
}
