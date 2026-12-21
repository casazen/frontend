import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { getPublicSiteHost } from '@/config/public-site';
import { formatStayDate } from '@/lib/stay-dates';
import type { SearchReport } from '@/types/seo.types';
import { columns, evidence, exportCsv, metrics, previewCsv, type Evidence } from '../seo-evidence';
import { PageRow } from './search-visibility';

const field = 'block w-full min-w-0 rounded-md border bg-background px-2 py-2';
const formFields = ['question', 'topic', 'platform', 'start', 'language', 'domain', 'path', 'intent', 'correct'];
const choices: Record<string, string[]> = { intent: ['generic', 'brand'], correct: ['unknown', 'yes', 'no'] };
const pageSize = 10;

export function EvidencePanel({ report }: { report?: SearchReport }) {
  const { t, i18n } = useTranslation();
  const [rows, setRows] = useState<Evidence[]>([]);
  const [preview, setPreview] = useState<Evidence[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [topic, setTopic] = useState('');
  const [offset, setOffset] = useState(0);
  const site = (getPublicSiteHost(report?.origin ?? undefined) ?? '').replace(/^www\./, '');
  const topics = [...new Set(rows.map(r => r.topic))].sort();
  const visible = preview.length ? preview : rows.filter(r => !topic || r.topic === topic);
  const manual = visible.filter(r => r.metric === 'manual');
  const date = (d: string) => formatStayDate(d, i18n.language);
  function stage(csv: string) {
    setError('');
    setOffset(0);
    setPreview([]);
    try { setPreview(previewCsv(csv, rows)); }
    catch (e) {
      const [code, line] = e instanceof Error ? e.message.split('-') : ['schema'];
      setError(t(code === 'duplicate' ? 'admin.seo.growth.duplicateRow' : 'admin.seo.growth.invalid') + (line ? ' · ' + line : ''));
    }
  }
  async function load(file: File) {
    setBusy(true);
    try {
      if (file.size > 1000000) throw new Error();
      stage(await file.text());
    } catch { setError(t('admin.seo.growth.invalid')); }
    finally { setBusy(false); }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (k: string) => String(data.get(k) ?? '');
    try {
      const entry = evidence(columns.map(k => k === 'metric' ? 'manual' : k === 'end' ? get('start') : get(k)));
      stage(exportCsv([entry]));
    } catch { setError(t('admin.seo.growth.invalid')); }
  }
  function download(data: Evidence[]) {
    const file = URL.createObjectURL(new Blob([exportCsv(data)], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.download = 'casazen-geo.csv';
    anchor.href = file;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(file), 1000);
  }
  return <div className="space-y-4 [overflow-wrap:anywhere]">
    <p>{t('admin.seo.growth.privacy')}</p>
    <details>
      <summary className="cursor-pointer font-semibold">{t('admin.seo.growth.instructions')}</summary>
      <p className="my-2">{t('admin.seo.growth.format')}</p>
      <ul className="list-inside list-disc">{metrics.map(k => <li key={k}><code>{k}</code> · {t('admin.seo.growth.' + k)}</li>)}</ul>
    </details>
    <div className="flex flex-wrap items-end gap-3">
      <label className="min-w-0">{t('admin.seo.growth.import')}<input className={field} type="file" accept=".csv,text/csv" disabled={busy || !!preview.length}
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void load(f); }} /></label>
      <Button variant="outline" onClick={() => download([])}>{t('admin.seo.growth.template')}</Button>
      <Button variant="outline" disabled={!rows.length} onClick={() => download(rows)}>{t('admin.seo.growth.export')}</Button>
    </div>
    <details>
      <summary className="cursor-pointer font-semibold">{t('admin.seo.growth.manual')}</summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={submit}>
        {formFields.map(k => <label key={k} className="min-w-0">{t('admin.seo.growth.' + k)}
          {choices[k] ? <select name={k} className={field}>{choices[k].map(v => <option key={v} value={v}>{t('admin.seo.growth.' + v)}</option>)}</select>
            : <input name={k} className={field} type={k === 'start' ? 'date' : 'text'} required={k !== 'domain' && k !== 'path'} maxLength={280}
                defaultValue={k === 'language' ? i18n.language.slice(0,2) : ''} />}
        </label>)}
        <Button type="submit" disabled={busy || !!preview.length}>{t('admin.seo.growth.preview')}</Button>
      </form>
    </details>
    {error && <p role="alert">{error}</p>}
    {preview.length > 0 ? <div className="flex flex-wrap items-center gap-3 rounded-lg bg-surface-2 p-3">
      <strong>{t('admin.seo.growth.preview')} · {preview.length}</strong>
      <Button onClick={() => { setRows([...preview, ...rows]); setTopic(''); setPreview([]); setOffset(0); }}>{t('admin.seo.growth.confirm')}</Button>
      <Button variant="outline" onClick={() => { setPreview([]); setOffset(0); }}>{t('admin.seo.growth.cancel')}</Button>
    </div> : <label className="block">{t('admin.seo.growth.topic')}<select className={field} value={topic}
      onChange={e => { setTopic(e.target.value); setOffset(0); }}><option value="">{t('admin.seo.growth.all')}</option>
      {topics.map(name => <option key={name}>{name}</option>)}</select></label>}
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {metrics.map(m => <div key={m} className="rounded-md bg-surface-2 p-3">
        <strong>{t('admin.seo.growth.' + m)}</strong>
        <p>{visible.some(r => r.metric === m) ? t('admin.seo.growth.samples') + ' ' + visible.filter(r => r.metric === m).length : t('admin.seo.growth.absent')}</p>
        {m === 'manual' && manual.length > 0 && <p>{t('admin.seo.growth.generic')} {manual.filter(r => r.intent === 'generic').length} · {t('admin.seo.growth.brand')} {manual.filter(r => r.intent === 'brand').length}</p>}
      </div>)}
    </div>
    {visible.slice(offset, offset + pageSize).map((r, i) => {
      const page = report?.pages.find(p => p.path === r.path);
      const mismatch = r.domain && site && site !== r.domain.replace(/^www\./, '');
      return <div key={offset+i} className="space-y-1 border-t pt-3">
        <strong>{t('admin.seo.growth.' + r.metric)} · {r.platform} · {r.topic}</strong>
        <p>{date(r.start)}{r.end !== r.start && ' – ' + date(r.end)} · {r.value == null ? t('admin.seo.growth.' + r.intent) : r.value.toLocaleString(i18n.language) + (r.metric === 'google_ai_ctr' ? '%' : '')}</p>
        {r.metric === 'manual' && <>
          <p lang={r.language}>{r.language} · {r.question}</p>
          <p>{r.domain || t('admin.seo.growth.missing')} · {t('admin.seo.growth.correct')} {t('admin.seo.growth.' + r.correct)} {mismatch && t('admin.seo.growth.homonym')}</p>
        </>}
        {page ? <PageRow page={page} origin={report?.origin ?? null} clicks="—" impressions="—" />
          : <p>{r.path} · {t(!r.path ? 'admin.seo.growth.missing' : report?.pages.length ? 'admin.seo.growth.wrong' : 'admin.seo.growth.unverified')}</p>}
      </div>;
    })}
    {visible.length > pageSize && <div className="flex items-center justify-between">
      <Button disabled={!offset} onClick={() => setOffset(offset-pageSize)}>{t('admin.seo.visibility.prev')}</Button>
      <span>{offset+1}–{Math.min(offset+pageSize, visible.length)} / {visible.length}</span>
      <Button disabled={offset+pageSize >= visible.length} onClick={() => setOffset(offset+pageSize)}>{t('admin.seo.visibility.next')}</Button>
    </div>}
  </div>;
}
