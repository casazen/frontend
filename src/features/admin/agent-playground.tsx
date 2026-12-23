import { useState, type ReactNode } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { FlaskConical, Plus, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ApiClient } from '@/api/client';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { PanelSection } from '@/components/shared/panel-section';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getProblemMessage } from '@/lib/api-errors';
import { getBookingSourceLabel, getBookingStatusLabel } from '@/lib/i18n-labels';
import { cn } from '@/lib/utils';
import { SettingsNotice } from './components/settings-notice';

const PLAYGROUND_PATH = '/app/admin/ai/playground';
const ROOT = '/admin/agent-playground';
const presets = {
  cleaning: 'cleaningTitle', 'arrival-instructions': 'instructionsTitle',
  review: 'reviewTitle', 'document-reminder': 'documentReminderTitle',
} as const;
type Preset = keyof typeof presets;
type Example = { channel: string; status: string; nights: number; guests: number; noShow: boolean; execute: boolean };
type Draft = { guidance: string; training: Example[]; evaluation: Example[] };
type Score = { execute: boolean | null; tokens: number; milliseconds: number; error?: string };
type Result = { example: Example; current: Score; candidate: Score };
type State = {
  revision: number; active: { version: number } | null; previous: { version: number } | null;
  candidate: { version: number } | null; draft: Draft | null; results: Result[] | null;
};
const channels = ['Direct', 'Airbnb', 'BookingCom', 'Expedia', 'Vrbo', 'TripAdvisor', 'Agoda', 'Local', 'Manual', 'OtherChannel'];
const statuses = ['Pending', 'Confirmed', 'CheckedIn', 'CheckedOut', 'Cancelled'];

function useAgentPlaygroundAccess() {
  return useQuery({ queryKey: ['agent-playground-access'], queryFn: () => ApiClient.get<{ allowed: boolean }>(ROOT + '/access'), retry: false });
}

export function AgentPlaygroundLink() {
  const { t } = useTranslation();
  const access = useAgentPlaygroundAccess();
  return access.data?.allowed ? <Button asChild variant="outline"><Link to={PLAYGROUND_PATH}>{t('agentPlayground.title')}</Link></Button> : null;
}

export function AgentPlaygroundCard() {
  const { t } = useTranslation();
  const access = useAgentPlaygroundAccess();
  if (!access.data?.allowed) return null;
  return (
    <PanelSection level={2} title={t('agentPlayground.title')} testId="agent-playground-card">
      <p className="text-[13px] max-md:hidden">{t('agentPlayground.cardDescription')}</p>
      <Button asChild variant="outline" size="sm" className="w-full max-md:min-h-12 pointer-coarse:min-h-11">
        <Link to={PLAYGROUND_PATH}><FlaskConical className="size-4" aria-hidden="true" />{t('agentPlayground.open')}</Link>
      </Button>
    </PanelSection>
  );
}

function emptyDraft(preset: Preset): Draft {
  const example: Example = { channel: 'Direct', status: preset === 'review' || preset === 'cleaning' ? 'CheckedOut' : 'Confirmed',
    nights: 2, guests: 2, noShow: false, execute: true };
  return {
    guidance: '',
    training: [example, { ...example, status: 'Cancelled', execute: false }],
    evaluation: [{ ...example, nights: 4 }, { ...example, nights: 5, status: 'Cancelled', execute: false }],
  };
}

const selectStyle = 'min-h-11 w-full rounded-md border border-input bg-card px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm';
// The table reads like text and each value can be changed in place.
const cell = 'h-9 w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 text-sm hover:border-input focus-visible:border-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-11 max-md:border-input max-md:bg-card max-md:text-base pointer-coarse:h-11';
const cellLabel = 'min-w-0 max-md:grid max-md:gap-1 max-md:text-xs max-md:text-muted-foreground';
const exampleColumns = ['scenario', 'channel', 'status', 'nights', 'guests', 'noShow', 'expected'] as const;
const rowGrid = 'grid items-center gap-x-1.5 md:grid-cols-[3.75rem_minmax(6rem,1fr)_minmax(7rem,1fr)_4rem_4rem_minmax(4.5rem,.6fr)_minmax(6rem,.8fr)_5.5rem]';

function Examples({ name, rows, onChange, limit }: { name: string; rows: Example[]; onChange: (rows: Example[]) => void; limit: number }) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  function update(index: number, values: Partial<Example>) {
    onChange(rows.map((row, position) => position === index ? { ...row, ...values } : row));
  }
  const field = (label: string, control: ReactNode) => <label className={cellLabel}><span className="md:sr-only">{label}</span>{control}</label>;
  const controls = (row: Example, index: number) => <>
    {field(t('agentPlayground.channel'), (
      <select className={cell} value={row.channel} onChange={e => update(index, { channel: e.target.value })}>
        {channels.map(channel => <option key={channel} value={channel}>{getBookingSourceLabel(channel, t)}</option>)}
      </select>
    ))}
    {field(t('agentPlayground.status'), (
      <select className={cell} value={row.status} onChange={e => update(index, { status: e.target.value })}>
        {statuses.map(status => <option key={status} value={status}>{getBookingStatusLabel(status, t)}</option>)}
      </select>
    ))}
    {field(t('agentPlayground.nights'), <input className={cell} required type="number" min={1} max={365} value={row.nights} onChange={e => update(index, { nights: Number(e.target.value) })} />)}
    {field(t('agentPlayground.guests'), <input className={cell} required type="number" min={1} max={100} value={row.guests} onChange={e => update(index, { guests: Number(e.target.value) })} />)}
    {field(t('agentPlayground.noShow'), (
      <select className={cell} value={String(row.noShow)} onChange={e => update(index, { noShow: e.target.value === 'true' })}>
        <option value="false">{t('agentPlayground.no')}</option><option value="true">{t('agentPlayground.yes')}</option>
      </select>
    ))}
    {field(t('agentPlayground.expected'), (
      <select className={cell} value={String(row.execute)} onChange={e => update(index, { execute: e.target.value === 'true' })}>
        <option value="true">{t('agentPlayground.execute')}</option><option value="false">{t('agentPlayground.skip')}</option>
      </select>
    ))}
  </>;
  const removeButton = (index: number) => (
    <Button type="button" variant="ghost" size="sm" className="pointer-coarse:min-h-11" disabled={rows.length <= 2}
      aria-label={t('agentPlayground.removeScenario', { number: index + 1 })} onClick={() => onChange(rows.filter((_, position) => position !== index))}>
      {t('agentPlayground.remove')}
    </Button>
  );

  return (
    <fieldset className="min-w-0 space-y-2.5">
      <legend className="mb-2.5 text-[13px] font-semibold max-md:text-[15px]">{name}</legend>
      {isPhone ? rows.map((row, index) => (
        <div key={index} className="flex items-start gap-2 rounded-lg border px-3 py-1.5">
          <details className="min-w-0 flex-1">
            <summary className="min-h-11 cursor-pointer list-none rounded-sm py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="block text-sm font-semibold text-primary-text">{t('agentPlayground.scenarioNumber', { number: index + 1 })}</span>
              <span className="block text-xs text-muted-foreground">{exampleText(row, t)} · {t(row.execute ? 'agentPlayground.execute' : 'agentPlayground.skip')}</span>
            </summary>
            <div className="grid grid-cols-2 gap-2 pb-2 pt-1">{controls(row, index)}</div>
          </details>
          {removeButton(index)}
        </div>
      )) : (
        <div>
          <div aria-hidden="true" className={cn(rowGrid, 'bg-surface-2 px-3 py-2.5 text-xs font-semibold text-muted-foreground')}>
            {exampleColumns.map(key => <span key={key} className={key === 'scenario' ? undefined : 'px-2'}>{t(`agentPlayground.${key}`)}</span>)}
          </div>
          {rows.map((row, index) => (
            <div key={index} role="group" aria-label={t('agentPlayground.scenarioNumber', { number: index + 1 })} className={cn(rowGrid, 'border-b px-3 py-2 text-sm')}>
              <span aria-hidden="true">{index + 1}</span>
              {controls(row, index)}
              {removeButton(index)}
            </div>
          ))}
        </div>
      )}
      <Button variant="outline" size="sm" type="button" className="w-full max-md:min-h-12 pointer-coarse:min-h-11" disabled={rows.length >= limit} onClick={() => onChange([...rows, { ...rows[0], nights: rows.length + 7 }])}>
        <Plus className="size-4" aria-hidden="true" />{t('agentPlayground.add')}
      </Button>
    </fieldset>
  );
}

function exampleText(example: Example, t: TFunction) {
  const text = t('agentPlayground.exampleDetail', { ...example, channel: getBookingSourceLabel(example.channel, t), status: getBookingStatusLabel(example.status, t) });
  return example.noShow ? `${text} · ${t('agentPlayground.noShow')}` : text;
}

function TrainingWorkspace({ preset, initial, selector }: { preset: Preset; initial: State; selector: ReactNode }) {
  const { t, i18n } = useTranslation();
  const [state, setState] = useState(initial);
  const [draft, setDraft] = useState(initial.draft ?? emptyDraft(preset));
  const [dirty, setDirty] = useState(false);
  const action = useMutation({
    mutationFn: (operation: 'train' | 'trainWithAi' | 'activate' | 'restore') => {
      const url = ROOT + '/' + preset;
      const { revision } = state;
      if (operation === 'trainWithAi') return ApiClient.post<State>(url + '/train-with-ai', { revision, prompt: draft.guidance.trim() }, { timeout: 240_000 });
      if (operation === 'train') return ApiClient.post<State>(url + '/train', { revision, draft }, { timeout: 240_000 });
      return ApiClient.put<State>(url + '/active', { revision, restore: operation === 'restore' });
    },
    onSuccess: (next, operation) => {
      setState(next);
      if (operation === 'trainWithAi' && next.draft) setDraft(next.draft);
      if (operation === 'train' || operation === 'trainWithAi') setDirty(false);
    },
  });
  const results = state.results ?? [];
  const correct = (key: 'current' | 'candidate') => results.filter(result => result[key].execute === result.example.execute).length;
  const label = (value: boolean | null) => t(value === null ? 'agentPlayground.failed' : value ? 'agentPlayground.execute' : 'agentPlayground.skip');
  const version = (candidate: { version: number } | null) => candidate ? 'v' + candidate.version : t('agentPlayground.base');
  const change = (patch: Partial<Draft>) => { setDraft({ ...draft, ...patch }); setDirty(true); };
  const total = (key: 'current' | 'candidate', field: 'tokens' | 'milliseconds') => results.reduce((sum, result) => sum + result[key][field], 0).toLocaleString(i18n.language, { useGrouping: 'always' });
  const spent = (key: 'current' | 'candidate') => t('agentPlayground.usage', { tokens: total(key, 'tokens'), milliseconds: total(key, 'milliseconds') });
  const box = 'text-[13px] max-md:flex max-md:justify-between max-md:gap-3 md:flex-1 md:basis-72 md:rounded-lg md:border md:px-3 md:py-2.5';
  return (
    <>
      <PanelSection level={2} title={t('agentPlayground.training')}>
        <form className="space-y-3.5" onSubmit={e => { e.preventDefault(); action.mutate('train'); }}>
          {selector}
          <fieldset disabled={action.isPending} className="min-w-0 space-y-3.5">
            <label className="grid gap-1.5 text-sm font-medium">{t('agentPlayground.guidance')}
              <textarea maxLength={800} rows={4} className="rounded-md border border-input bg-card p-3 text-base font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm" value={draft.guidance}
                onChange={e => change({ guidance: e.target.value })} />
            </label>
            <Examples name={t('agentPlayground.examples')} rows={draft.training} limit={40} onChange={training => change({ training })} />
            <Examples name={t('agentPlayground.evaluation')} rows={draft.evaluation} limit={12} onChange={evaluation => change({ evaluation })} />
            <div className="flex flex-wrap items-center gap-2 max-md:flex-col max-md:items-stretch">
              <Button type="submit" variant="ink" className="min-h-11 max-md:min-h-12">{t('agentPlayground.train')}</Button>
              <Button type="button" variant="outline" className="min-h-11 max-md:min-h-12" disabled={!draft.guidance.trim()} onClick={() => action.mutate('trainWithAi')}>
                <Sparkles className="size-4" aria-hidden="true" />{t('agentPlayground.trainWithAi')}
              </Button>
              <p className="min-w-0 flex-1 basis-60 text-xs text-muted-foreground max-md:basis-auto">{t('agentPlayground.trainWithAiHint')}</p>
            </div>
          </fieldset>
        </form>
        <p aria-live="polite" className="text-sm empty:hidden">{action.isPending && t(action.variables === 'trainWithAi' ? 'agentPlayground.generating' : 'agentPlayground.running')}</p>
        {action.isError && <SettingsNotice tone="danger">{getProblemMessage(action.error, t) ?? t('agentPlayground.failed')}</SettingsNotice>}
      </PanelSection>
      <PanelSection level={2} title={t('agentPlayground.versions')}>
        <div className="flex flex-wrap gap-3.5 max-md:flex-col max-md:gap-2">
          <p className={box}><strong className="font-semibold max-md:font-normal max-md:text-muted-foreground">{t('agentPlayground.active', { version: version(state.active) })}</strong>
            {results.length > 0 && <span> <span className="max-md:hidden">· </span>{t('agentPlayground.current', { score: correct('current'), total: results.length })}</span>}</p>
          {state.candidate && <p className={box}><strong className="font-semibold max-md:font-normal max-md:text-muted-foreground">{t('agentPlayground.proposal', { version: version(state.candidate) })}</strong>
            {results.length > 0 && <span className="max-md:text-end"> <span className="max-md:hidden">· </span>{t('agentPlayground.candidate', { score: correct('candidate'), total: results.length })} · {spent('candidate')}</span>}</p>}
        </div>
        <div className="flex flex-wrap gap-2 max-md:flex-col">
          {state.candidate && <Button size="sm" variant="ink" className="max-md:min-h-12 pointer-coarse:min-h-11" disabled={dirty || action.isPending || results.some(row => row.candidate.error) || correct('candidate') < correct('current')}
            onClick={() => action.mutate('activate')}>{t('agentPlayground.publish')}</Button>}
          {(state.active || state.previous) && <Button size="sm" variant="outline" className="max-md:min-h-12 pointer-coarse:min-h-11" disabled={action.isPending} onClick={() => action.mutate('restore')}>
            {t('agentPlayground.restore', { version: version(state.previous) })}
          </Button>}
        </div>
        {results.length > 0 && (
          <details>
            <summary className="flex min-h-9 w-fit cursor-pointer items-center rounded-sm text-[13px] font-semibold text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11">{t('agentPlayground.detail')}</summary>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('agentPlayground.detail')}>
              <table className="w-full text-start text-sm">
                <thead><tr className="border-b bg-surface-2 text-xs text-muted-foreground">
                  {[t('agentPlayground.scenario'), t('agentPlayground.expected'), t('agentPlayground.current', { score: correct('current'), total: results.length }),
                    t('agentPlayground.candidate', { score: correct('candidate'), total: results.length })].map(head => <th key={head} className="p-2 text-start font-semibold">{head}</th>)}
                </tr></thead>
                <tbody>{results.map(({ example, current, candidate }, index) => (
                  <tr key={index} className="border-b">
                    <td className="p-2">{exampleText(example, t)}</td>
                    <td className="p-2">{label(example.execute)}</td>
                    {[current, candidate].map((score, column) => (
                      <td key={column} className="p-2">{label(score.execute)}<br /><span className="text-xs text-muted-foreground">
                        {score.error ?? t('agentPlayground.usage', score)}
                      </span></td>
                    ))}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </details>
        )}
      </PanelSection>
    </>
  );
}

export function AgentPlaygroundPage() {
  const { t } = useTranslation();
  const access = useAgentPlaygroundAccess();
  const [preset, setPreset] = useState<Preset>('cleaning');
  const state = useQuery({ queryKey: ['agent-playground', preset], queryFn: () => ApiClient.get<State>(ROOT + '/' + preset),
    enabled: access.data?.allowed === true, staleTime: 0, refetchOnWindowFocus: false });
  const selector = (
    <label className="grid gap-1.5 text-sm font-medium">{t('agentPlayground.preset')}
      <select className={selectStyle} value={preset} onChange={e => setPreset(e.target.value as Preset)}>
        {(Object.keys(presets) as Preset[]).map(key => <option key={key} value={key}>{t('routines.library.' + presets[key])}</option>)}
      </select>
    </label>
  );
  return (
    <div className="space-y-5 max-md:space-y-3">
      <PageHeader title={t('agentPlayground.title')} description={t('agentPlayground.description')}
        crumbs={[{ label: t('admin.ai.title'), to: '/app/admin/ai' }, { label: t('agentPlayground.title') }]} />
      {access.isPending && <p role="status">{t('agentPlayground.running')}</p>}
      {!access.isPending && !access.data?.allowed && <SettingsNotice tone="danger">{t('agentPlayground.forbidden')}</SettingsNotice>}
      {access.data?.allowed && (state.data && !state.isFetching
        ? <TrainingWorkspace key={preset} preset={preset} initial={state.data} selector={selector} />
        : <PanelSection level={2} title={t('agentPlayground.training')}>
          {selector}
          {state.isFetching ? <p role="status" className="text-sm">{t('agentPlayground.running')}</p> : <SettingsNotice tone="danger">{t('agentPlayground.failed')}</SettingsNotice>}
        </PanelSection>)}
    </div>
  );
}
