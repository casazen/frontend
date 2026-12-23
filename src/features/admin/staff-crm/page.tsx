import { canOpenChat } from './chat-draft';
import { WhatsAppLink } from './whatsapp';
import { supplierStages } from './model';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Upload, Send, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { FilterRow, FilterSearchInput, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { ApiClient } from '@/api/client';
import { Editor } from './editor';
import { Composer } from './composer';
import {
  endpoint,
  initial,
  exclusion,
  states,
  stages,
  type Prospect,
  type Snapshot,
} from './model';

export function StaffCrmPage() {
  const [supplier, choose] = useState(false);
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label={t('supplierCrm.list')}
        className="inline-flex gap-1 rounded-xl bg-muted p-1"
      >
        {[false, true].map((value) => (
          <Button
            key={String(value)}
            aria-pressed={supplier === value}
            variant={supplier === value ? 'default' : 'ghost'}
            onClick={() => choose(value)}
          >
            {t(value ? 'supplierCrm.suppliers' : 'supplierCrm.agencies')}
          </Button>
        ))}
      </div>
      <Directory key={String(supplier)} supplier={supplier} />
    </div>
  );
}
function Directory({ supplier }: { supplier: boolean }) {
  const { t } = useTranslation();
  const query = useQuery({
    queryKey: ['admin', 'staff-crm'],
    queryFn: () => ApiClient.get<Snapshot>(endpoint),
    gcTime: 0,
    refetchInterval: (q) =>
      q.state.data?.history.some((h) => ['queued', 'sending'].includes(h.state)) ? 10000 : false,
  });
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<Record<string, string>>({});
  const [ids, setIds] = useState<string[]>([]);
  const [editing, edit] = useState<Prospect>();
  const [draft, compose] = useState<Prospect[]>();
  const [page, go] = useState(0);
  const [log, toggle] = useState(false);
  const snapshot = query.data;
  const records = snapshot?.prospects.filter((p) => !!p.supplier === supplier) ?? [];
  const keys = new Set(records.map((p) => p.id));
  const data = snapshot && {
    ...snapshot,
    prospects: records,
    history: snapshot.history.filter((h) => keys.has(h.prospect)),
  };
  const invites = new Map(snapshot?.invitations?.map((i) => [i.prospect, i]));
  const category = (code: string) =>
    supplier && code ? t('serviceRequest.categories.' + code, { defaultValue: code }) : code;
  const status = (p: Prospect) => invites.get(p.id)?.status ?? 'none';
  const update = (k: string, v: string) => {
    setFilter({ ...filter, [k]: v });
    go(0);
    setIds([]);
  };
  async function post(action: string, body: unknown) {
    setBusy(true);
    try {
      const result = await ApiClient.post<{ added?: number; count?: number }>(endpoint + '/' + action, body);
      toast.success(
        action === 'import'
          ? `Importate ${result.added} schede. Duplicati e schede esistenti ignorati.`
          : action === 'send'
            ? `Messaggi in coda: ${result.added}`
            : action === 'save'
              ? 'Scheda salvata'
              : `Annullati: ${result.count}`,
      );
      edit(undefined);
      compose(undefined);
      setIds([]);
      await query.refetch();
    } catch {
      toast.error(
        'Operazione non confermata. Controlla i dati, eventuali duplicati e lo storico prima di riprovare.',
      );
      await query.refetch();
    } finally {
      setBusy(false);
    }
  }
  if (!data)
    return (
      <div className="p-6">
        {query.isError ? (
          <Button onClick={() => query.refetch()}>CRM non disponibile · Riprova</Button>
        ) : (
          'Caricamento CRM…'
        )}
      </div>
    );
  const all = data.prospects;
  const options = (key: keyof Prospect) =>
    [...new Set(all.map((p) => String(p[key])).filter(Boolean))].sort();
  const filtered = all.filter((p) => {
    const q = filter.search?.trim().toLowerCase();
    if (
      q &&
      ![p.name, p.area, p.contact, p.role, p.email, p.id, p.phone, p.whatsapp]
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
      return false;
    if (
      ['country', 'segment', 'priority', 'stage', 'language'].some(
        (k) => filter[k] && p[k as keyof Prospect] !== filter[k],
      )
    )
      return false;
    if (filter.invitation && status(p) !== filter.invitation) return false;
    switch (filter.channel) {
      case 'Email':
        return !exclusion(p, 'email');
      case 'Chat WhatsApp disponibile':
        return canOpenChat(p);
      case 'WhatsApp autorizzato':
        return !exclusion(p, 'whatsapp');
      case 'Telefono':
        return !exclusion(p, 'call');
      case 'Non contattare':
        return p.blocked;
      default:
        return true;
    }
  });
  const selected = filtered.filter((p) => ids.includes(p.id));
  const clearFilters = () => {
    setFilter({});
    go(0);
    setIds([]);
  };
  const picker = (key: string, label: string, items: string[]) => (
    <Field label={label}>
      <Select value={filter[key] || ''} onChange={(e) => update(key, e.target.value)}>
        <option value="">{t('listView.filters.all')}</option>
        {items.map((x) => (
          <option key={x} value={x}>
            {key === 'invitation' ? t('supplierCrm.' + x) : key === 'segment' ? category(x) : x}
          </option>
        ))}
      </Select>
    </Field>
  );
  const current = Math.min(page, Math.max(0, Math.ceil(filtered.length / 25) - 1));
  const open = (p: Prospect) => {
    edit(undefined);
    compose([p]);
  };
  const queued = data.history.filter((h) => h.state === 'queued').length;
  return (
    <div className="space-y-5">
      <PageHeader
        title={supplier ? t('supplierCrm.title') : 'CRM commerciale'}
        description={supplier ? t('supplierCrm.description') : 'Console staff · Agenzie e gestori'}
        action={
          <Button onClick={() => edit({ ...initial, supplier, id: crypto.randomUUID() })}>
            <Plus size={16} />
            {supplier ? t('supplierCrm.new') : 'Nuovo prospect'}
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Prospect', all.length],
          ['Email autorizzate', all.filter((p) => !exclusion(p, 'email')).length],
          ['WhatsApp autorizzati', all.filter((p) => !exclusion(p, 'whatsapp')).length],
          supplier
            ? [t('supplierCrm.count'), all.filter((p) => status(p) === 'joined').length]
            : ['Demo fissate', all.filter((p) => p.stage === 'Demo fissata').length],
        ].map(([label, n]) => (
          <div key={label} className="rounded-xl border bg-card p-4">
            <div className="text-sm text-muted-foreground">{label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{n}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={!log ? 'soft' : 'ghost'} onClick={() => toggle(false)}>
          Prospect
        </Button>
        <Button variant={log ? 'soft' : 'ghost'} onClick={() => toggle(true)}>
          Storico · {queued} in coda
        </Button>
        <Button variant="outline" aria-label="Aggiorna" onClick={() => query.refetch()}>
          <RefreshCw size={15} />
        </Button>
        <label className="ml-auto flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm focus-within:ring-2">
          <Upload size={15} />
          Importa CRM
          <input
            className="sr-only"
            type="file"
            accept=".json"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try {
                const rows = JSON.parse(await file.text());
                if (!Array.isArray(rows) || rows.some((row) => !!row.supplier !== supplier)) throw Error();
                if (
                  window.confirm(
                    `Importare ${rows.length} schede? Le autorizzazioni non vengono importate. Le schede esistenti rimangono invariate.`,
                  )
                )
                  await post(
                    'import',
                    rows.map((row) => ({ ...row, supplier })),
                  );
              } catch {
                toast.error('Seleziona un file JSON CRM valido.');
              }
            }}
          />
        </label>
      </div>
      <p className="text-sm text-muted-foreground">
        {supplier && (
          <span>
            {t('supplierCrm.invite')} · {data.invite ? '✓' : '—'} ·{' '}
          </span>
        )}
        Invii server · Email {data.email ? 'attiva' : 'disattivata'} · WhatsApp{' '}
        {data.whatsapp ? 'attivo' : 'disattivato'}. I canali richiedono una verifica per ciascun contatto.
      </p>
      {log ? (
        <section className="divide-y rounded-xl border bg-card p-4">
          <h2 className="pb-3 font-semibold">Ultime attività · massimo 2.000</h2>
          {!data.history.length && <p className="py-4">Ancora nessuna attività.</p>}
          {data.history.map((h) => (
            <div key={h.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <span>{new Date(h.date).toLocaleString()}</span>
              <strong>{all.find((p) => p.id === h.prospect)?.name}</strong>
              <span>
                {h.channel} · {h.subject}
              </span>
              <span className="ml-auto">{states[h.state]}</span>
              {h.state === 'queued' && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm('Annullare tutti gli invii ancora in coda di questa campagna?'))
                      void post('cancel/' + h.batch, {});
                  }}
                >
                  Annulla campagna
                </Button>
              )}
            </div>
          ))}
        </section>
      ) : (
        <>
          <FilterRow
            label={t('listView.filters.title')}
            search={<FilterSearchInput label="Cerca prospect" placeholder="Cerca agenzia, zona o recapito" value={filter.search || ''} onChange={(e) => update('search', e.target.value)} />}
            end={
              <FiltersMenu
                count={Object.entries(filter).filter(([key, value]) => key !== 'search' && value).length}
                onClear={Object.values(filter).some(Boolean) ? clearFilters : undefined}
                triggerTestId="staff-crm-filters-button"
                panelTestId="staff-crm-filters-panel"
              >
                <FiltersFields>
            {picker('country', 'Paese', ['IT', 'CH'])}
            {picker('priority', 'Priorità', options('priority'))}
            {picker('segment', supplier ? t('supplierCrm.category') : 'Segmento', options('segment'))}
            {supplier &&
              picker('invitation', t('supplierCrm.status'), [
                'none',
                'pending',
                'joined',
                'expired',
                'revoked',
              ])}
            {picker('stage', 'Stato', supplier ? supplierStages : stages)}
            {picker('language', 'Lingua', options('language'))}
            {picker('channel', 'Canale', ['Email', 'Chat WhatsApp disponibile', 'WhatsApp autorizzato', 'Telefono', 'Non contattare'])}
                </FiltersFields>
              </FiltersMenu>
            }
          />
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>{filtered.length} risultati</span>
            <Button className="ml-auto" disabled={!selected.length} onClick={() => compose(selected)}>
              <Send size={16} />
              {supplier
                ? t('supplierCrm.send', { count: selected.length })
                : `Scrivi a ${selected.length} selezionati`}
            </Button>
          </div>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="p-3">
                    <input
                      type="checkbox"
                      aria-label="Seleziona tutti i risultati filtrati"
                      checked={!!filtered.length && selected.length === filtered.length}
                      onChange={(e) => setIds(e.target.checked ? filtered.map((x) => x.id) : [])}
                    />
                  </th>
                  {[
                    supplier ? t('supplierCrm.company') : 'Agenzia',
                    'Mercato',
                    supplier ? t('supplierCrm.category') : 'Segmento',
                    'Stato',
                    'Prossima attività',
                    'Canali verificati',
                    'WhatsApp',
                  ].map((label) => (
                    <th key={label} className="whitespace-nowrap p-3 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.slice(current * 25, current * 25 + 25).map((p) => (
                  <tr key={p.id} className="hover:bg-muted/40">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        aria-label={'Seleziona ' + p.name}
                        checked={ids.includes(p.id)}
                        onChange={(e) =>
                          setIds(e.target.checked ? [...ids, p.id] : ids.filter((i) => i !== p.id))
                        }
                      />
                    </td>
                    <td className="min-w-48 p-3">
                      <button
                        className="text-left font-semibold text-primary hover:underline"
                        onClick={() => edit(p)}
                      >
                        {p.name}
                      </button>
                      <p className="text-xs text-muted-foreground">{p.priority || p.id}</p>
                    </td>
                    <td className="p-3">
                      {p.country} · {p.area}
                    </td>
                    <td className="p-3">{category(p.segment) || '—'}</td>
                    <td className="p-3">
                      <span
                        className={
                          p.blocked ? 'text-destructive' : 'rounded-md bg-muted px-2 py-1 whitespace-nowrap'
                        }
                      >
                        {p.blocked ? 'Non contattare' : p.stage}
                        {supplier && (
                          <span className="block text-xs text-muted-foreground">
                            {t('supplierCrm.' + status(p))}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="p-3">{p.next || '—'}</td>
                    <td className="p-3">
                      {[
                        !exclusion(p, 'email') && 'Email',
                        !exclusion(p, 'whatsapp') && 'WhatsApp',
                        !exclusion(p, 'call') && 'Tel.',
                      ]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </td>
                    <td className="p-3">
                      <WhatsAppLink record={p} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && (
              <div className="p-10 text-center text-muted-foreground">
                {all.length
                  ? 'Nessun prospect corrisponde ai filtri.'
                  : supplier
                    ? t('supplierCrm.empty')
                    : 'Importa CasaZen-CRM-import.json oppure crea il primo prospect.'}
              </div>
            )}
          </div>
          <div className="flex items-center justify-end gap-3 text-sm">
            <Button size="sm" variant="outline" disabled={!current} onClick={() => go(current - 1)}>
              Indietro
            </Button>
            Pagina {current + 1} di {Math.max(1, Math.ceil(filtered.length / 25))}
            <Button
              size="sm"
              variant="outline"
              disabled={(current + 1) * 25 >= filtered.length}
              onClick={() => go(current + 1)}
            >
              Avanti
            </Button>
          </div>
        </>
      )}
      {editing && (
        <Editor
          record={editing}
          categories={data.categories ?? []}
          invitation={invites.get(editing.id)}
          close={() => edit(undefined)}
          save={(p) => void post(p.revision ? 'save' : 'import', p.revision ? p : [p])}
          busy={busy}
          compose={() => open(editing)}
          history={data.history.filter((h) => h.prospect === editing.id)}
        />
      )}
      {draft && (
        <Composer
          list={draft}
          config={data}
          busy={busy}
          close={() => compose(undefined)}
          submit={(body) => void post('send', body)}
        />
      )}
    </div>
  );
}
