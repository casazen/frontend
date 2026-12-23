import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FilterRow, FilterSearchInput, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { useSeoGrowth } from '@/queries/use-seo-growth';
import { useSearchConsole } from '@/queries/use-admin-seo';
import { EvidencePanel } from './seo-evidence-panel';

const panels = ['sitemaps', 'reviews', 'bing', 'evidence', 'actions'] as const;
const field = 'block w-full rounded-md border bg-background px-2 py-2';
const maps = ['book', 'supplier'] as const;
const counts = ['candidates', 'ineligible', 'ownDomain', 'duplicate', 'overLimit', 'emitted'] as const;
const crawlKeys = ['crawled', 'errors', 'clientErrors', 'serverErrors', 'blocked'] as const;
const stamp = { dateStyle: 'medium', timeStyle: 'short' } as const;

export function SeoGrowth({ onReview }: { onReview: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const time = (value?: string) => value ? formatRomeDateTime(value, i18n.language, stamp) : '—';
  const date = (value?: string) => value ? formatStayDate(value.slice(0,10), i18n.language) : '—';
  const [panel, setPanel] = useState<(typeof panels)[number] | ''>('');
  const [days, setDays] = useState(28);
  const [source, setSource] = useState('');
  const [group, setGroup] = useState('');
  const [path, setPath] = useState('');
  const queries = useSeoGrowth(panel, days);
  const { data: report } = useSearchConsole();
  const current = panel && panel !== 'evidence' ? queries[panel] : null;
  const { actions: { data: actions }, reviews: { data: reviews }, bing: { data: bing }, sitemaps: { data: sitemaps } } = queries;
  const matches = (url: string) => url.toLowerCase().includes(path.toLowerCase().trim());
  const filtered = actions?.rows.filter(r => (!group || r.group === group) && (!source || r.source === source) && matches(r.path));
  return <Card>
    <CardContent className="space-y-4 p-4 text-sm [overflow-wrap:anywhere] sm:p-5">
      <h2 className="font-sans text-base font-semibold tracking-normal">{t('admin.seo.growth.title')}</h2>
      <div className="flex flex-wrap gap-2">
        {panels.map(k => <Button key={k} aria-expanded={panel === k} aria-controls="seo-reports" size="sm" variant={panel === k ? 'ink' : 'outline'}
          onClick={() => { setPanel(panel === k ? '' : k); setPath(''); }}>{t('admin.seo.growth.' + k)}</Button>)}
      </div>
      <div id="seo-reports" hidden={!panel} className="space-y-3">
        {current?.isPending && <p role="status">{t('admin.seo.growth.loading')}</p>}
        {current?.isError && <p role="alert">{t('admin.seo.visibility.network')} <Button variant="outline" onClick={() => void current.refetch()}>{t('admin.seo.visibility.refresh')}</Button></p>}
        <div hidden={panel !== 'evidence'}><EvidencePanel report={report} /></div>
        {panel === 'sitemaps' && sitemaps && <div className="grid gap-3 md:grid-cols-2">{maps.map(key => {
          const info = sitemaps[key];
          return <div key={key} className="space-y-2 rounded-lg bg-surface-2 p-4">
            <strong>{t('admin.seo.growth.' + key)}</strong>
            {info ? <>
              <p>{t(info.emitted ? 'admin.seo.growth.available' : 'admin.seo.growth.empty')}</p>
              <dl>{counts.map(k => <div key={k} className="flex justify-between gap-2"><dt>{t('admin.seo.growth.' + k)}</dt><dd>{info[k]}</dd></div>)}</dl>
            </> : <p>{t('admin.seo.growth.retry')}</p>}
          </div>;
        })}</div>}
        {(panel === 'actions' || panel === 'bing' || panel === 'reviews') &&
          <FilterRow label={t('listView.filters.title')}
            search={<FilterSearchInput label={t('admin.seo.growth.pathFilter')} placeholder={t('admin.seo.growth.pathFilter')} value={path} onChange={e => setPath(e.target.value)} />}
            end={panel === 'actions' && <FiltersMenu count={[days !== 28, source, group].filter(Boolean).length} triggerTestId="seo-growth-filters-button" panelTestId="seo-growth-filters-panel"
              onClear={days !== 28 || source || group ? () => { setDays(28); setSource(''); setGroup(''); } : undefined}>
              <FiltersFields>
                <label className="block">{t('admin.seo.growth.days')}<select className={field} value={days} onChange={e => setDays(Number(e.target.value))}>
                  {[7,14,28,90].map(d => <option key={d}>{d}</option>)}</select></label>
                <label className="block">{t('admin.seo.growth.source')}<select value={source} className={field} onChange={e => setSource(e.target.value)}>
                  <option value="">{t('admin.seo.growth.all')}</option>{[...new Set(actions?.rows.map(r => r.source))].map(s => <option key={s} value={s}>{t('admin.seo.growth.channels.' + s)}</option>)}
                </select></label>
                <label className="block">{t('admin.seo.growth.group')}<select value={group} className={field} onChange={e => setGroup(e.target.value)}>
                  <option value="">{t('admin.seo.growth.all')}</option>{[...new Set(actions?.rows.map(r => r.group))].map(g => <option key={g} value={g}>{t('admin.seo.growth.groups.' + g)}</option>)}
                </select></label>
              </FiltersFields>
            </FiltersMenu>} />}
        {panel === 'reviews' && reviews && <>
          <p>{t('admin.seo.growth.reviewNote')}</p>
          {!reviews.length && <p>{t('admin.seo.growth.clear')}</p>}
          {reviews.filter(r => matches(r.path)).map(r => <details key={r.id} className="border-t py-2">
            <summary className="cursor-pointer py-2">{r.path} · <strong>{t('admin.seo.growth.reason.' + r.reason)}</strong></summary>
            <p>{t('admin.seo.growth.reviewer')} {r.reviewer ?? '—'} · {time(r.reviewed)} · {t('admin.seo.growth.until')} {date(r.end)}</p>
            {r.counselRequired && <p>{t('admin.seo.growth.legal')}</p>}
            {r.rates.map((rate,i) => <div key={i} className="my-2 rounded-lg bg-surface-2 p-3">
              <p>{rate.accommodationCategory ?? r.comune} · {date(rate.effectiveFrom)} – {date(rate.effectiveTo)}</p>
              <p>{t('admin.seo.growth.season')} {rate.seasonStart ?? '—'} / {rate.seasonEnd ?? '—'} · {t('admin.seo.growth.age')} {rate.minimumAge} · {t('admin.seo.growth.nights')} {rate.maxNights ?? '—'}</p>
              {rate.sourceUrl?.startsWith('https://') ? <a href={rate.sourceUrl} className="text-primary underline" target="_blank" rel="noopener noreferrer">{rate.sourceAuthority || rate.sourceUrl}</a> : t('admin.seo.growth.missing')}
              {' · '}{time(rate.sourceRetrievedAt)}
            </div>)}
            <Button className="mt-2" variant="outline" onClick={() => onReview(r.id)}>{t('admin.seo.growth.review')}</Button>
          </details>)}
        </>}
        {panel === 'bing' && bing && <>
          <p><strong>{t('admin.seo.growth.bing')}</strong> · {t('admin.seo.growth.state.' + bing.state)}</p>
          <p>{t('admin.seo.growth.attempt')} {time(bing.attempt)} · {t('admin.seo.visibility.updated')} {time(bing.updated)}</p>
          <p>{t('admin.seo.growth.notifications')} · {t('admin.seo.growth.state.' + bing.notification)} · {t('admin.seo.growth.accepted')} {bing.accepted}</p>
          <p className="text-muted-foreground">{t('admin.seo.growth.bingNote')}</p>
          <details><summary className="cursor-pointer">{t('admin.seo.growth.crawl')} ({bing.crawl.length})</summary>
            {bing.crawl.map((r,i) => <p key={i} className="border-t py-2">{date(r.date)}{crawlKeys.map(k => <span key={k}> · {t('admin.seo.growth.' + k)} {r[k] ?? '—'}</span>)}</p>)}
          </details>
          {bing.issues.filter(r => matches(r.path)).map((r,i) => <p key={i}>{r.path} · {t('admin.seo.growth.http')} {r.httpCode ?? '—'} · {t('admin.seo.growth.issue')} {r.issues ?? '—'}</p>)}
          {!bing.pages.length && <p>{t('admin.seo.growth.absent')}</p>}
          {bing.pages.filter(r => matches(r.path)).map((r,i) => <p key={i} className="border-t py-2">{r.path} · {date(r.date)} · {t('admin.seo.visibility.clicks')} {r.clicks ?? '—'} · {t('admin.seo.visibility.impressions')} {r.impressions ?? '—'}</p>)}
        </>}
        {panel === 'actions' && <>
          {actions && <>
            <p>{time(actions.from)} – {time(actions.to)} · {t('admin.seo.growth.consent', { days: actions.retention })}</p>
            <p className="rounded-lg bg-surface-2 p-3">{t('admin.seo.growth.confirmed')} · {actions.confirmed ?? t('admin.seo.growth.unmeasured')}</p>
            {!filtered?.length && <p>{t('admin.seo.growth.absent')}</p>}
            {filtered?.map(r => <div key={r.path+r.source} className="border-t py-2">
              <strong>{r.path} · {t('admin.seo.growth.channels.' + r.source)}</strong>
              <p>{t('admin.seo.growth.guides')} {r.guides} · {t('admin.seo.growth.demos')} {r.demos} · {t('admin.seo.growth.invites')} {r.invites}</p>
            </div>)}
          </>}
        </>}
      </div>
    </CardContent>
  </Card>;
}
