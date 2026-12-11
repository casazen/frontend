import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, ChevronDown, CircleCheck, FileText, FolderOpen, Layers3, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { CasaZenMark } from '@/components/brand/casazen-mark';
import { saveBlobAs } from '@/lib/file-download';
import { asCsv, asPdf, documentKinds, sheets, type DocumentKind } from './documents';
import { channels, demoTemplates, emptyRule, sampleStay, simulate, type Rule, type SampleStay, type Scenario } from './model';
import './studio.css';

type Tab = 'configuration' | 'simulation' | 'documents';
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="ss-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Numeric({
  value,
  onChange,
  label,
  max = 1000000,
  step = '0.01',
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  max?: number;
  step?: string;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        min="0"
        max={max}
        step={step}
        value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </Field>
  );
}
const newId = (prefix: string) => prefix + '-' + crypto.randomUUID().slice(0, 8);
export function SettlementStudio({ examples }: { examples?: Scenario[] }) {
  const { t, i18n } = useTranslation();
  const l = (k: string) => t('settlementStudio.' + k);
  const c = (k: string) => t('ownerSettlement.channels.' + k);
  const [profiles, setProfiles] = useState<Scenario[]>(() => examples ?? demoTemplates(l));
  const [index, setIndex] = useState(0);
  const [tab, setTab] = useState<Tab>('configuration');
  const [section, setSection] = useState<'rules' | 'allocations'>('rules');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [past, setPast] = useState(false);
  const [kind, setKind] = useState<DocumentKind>('statement');
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState(false);
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});
  const s = profiles[index];
  const r = simulate(s);
  const ready = !r.errors.length && (!s.note || accepted[s.id]);
  const docs = sheets(s, r, i18n.language, t);
  const money = (n: number) => new Intl.NumberFormat(i18n.language, { style: 'currency', currency: s.currency }).format(n);
  const update = (patch: Partial<Scenario>) => {
    setProfiles((all) => all.map((v, i) => (i === index ? { ...v, ...patch } : v)));
    setExportError(false);
  };
  const patchRule = (id: string, patch: Partial<Rule>) => update({ rules: s.rules.map((v) => (v.id === id ? { ...v, ...patch } : v)) });
  const patchStay = (id: string, patch: Partial<SampleStay>) => update({ stays: s.stays.map((v) => (v.id === id ? { ...v, ...patch } : v)) });
  function choice(key: string, value: string, values: readonly string[], onChange: (s: string) => void, getLabel = l) {
    return (
      <Field label={l(key)}>
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          {values.map((v) => (
            <option key={v} value={v}>
              {getLabel(v)}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  function date(key: string, value: string, onChange: (s: string) => void) {
    return (
      <Field label={l(key)}>
        <input type="date" value={value} onChange={(e) => onChange(e.target.value)} />
      </Field>
    );
  }
  function check(key: string, value: boolean, onChange: (v: boolean) => void) {
    return (
      <label className="ss-check">
        <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
        {l(key)}
      </label>
    );
  }
  const exportFile = async (format: 'pdf' | 'all' | 'csv') => {
    if (!ready || busy) return;
    setBusy(true);
    setExportError(false);
    try {
      const file = format === 'csv' ? asCsv(docs[kind]) : await asPdf(format === 'all' ? documentKinds.map((k) => docs[k]) : [docs[kind]], l('demo'));
      saveBlobAs(
        file,
        'CasaZen-DEMO-' + s.id + '-' + s.month + '-' + (format === 'all' ? 'dossier' : kind) + '.' + (format === 'csv' ? 'csv' : 'pdf'),
      );
    } catch {
      setExportError(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="ss-app" aria-label={l('title')}>
      <header className="ss-bar">
        <div className="ss-brand">
          <CasaZenMark size={24} />
          <b>casazen</b>
        </div>
        <span className="ss-divider" />
        <span>{l('administration')}</span>
        <span className="ss-demo">{l('workspace')}</span>
      </header>
      <div className="ss-main">
        <div className="ss-intro">
          <div>
            <div className="ss-path">
              {l('accounting')} <span> / </span> {l('owners')}
            </div>
            <h2>{l('title')}</h2>
          </div>
          <Field label={l('model')}>
            <select
              value={index}
              onChange={(e) => {
                setIndex(Number(e.target.value));
                setExpanded(null);
                setExportError(false);
              }}
            >
              {profiles.map((p, i) => (
                <option value={i} key={p.id}>
                  {p.name} · {p.country}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <nav className="ss-tabs" aria-label={l('title')}>
          {(['configuration', 'simulation', 'documents'] as Tab[]).map((v, i) => {
            const Icon = [SlidersHorizontal, Layers3, FolderOpen][i];
            return (
              <button key={v} type="button" aria-pressed={tab === v} onClick={() => setTab(v)}>
                <Icon size={16} />
                {l(v)}
              </button>
            );
          })}
        </nav>
        <div className="ss-layout">
          <div className="ss-content">
            {tab === 'configuration' && (
              <>
                <div className="ss-sectionhead">
                  <div>
                    <small>
                      {s.country} · {s.currency}
                    </small>
                    <h3>{s.name}</h3>
                  </div>
                  <Building2 size={26} />
                </div>
                <div className="ss-switch">
                  {(['rules', 'allocations'] as const).map((v) => (
                    <button type="button" key={v} aria-pressed={section === v} onClick={() => setSection(v)}>
                      {l(v === 'rules' ? 'ruleTab' : v)}
                    </button>
                  ))}
                </div>
                {section === 'rules' ? (
                  <>
                    <div className="ss-row">
                      <h4>{t('ownerSettlement.rules.title')}</h4>
                      {check('hidePast', !past, (v) => setPast(!v))}
                    </div>
                    {s.rules
                      .filter((v) => past || !v.end || v.end >= s.month + '-01')
                      .map((rule) => {
                        const open =
                          expanded === rule.id || (expanded === null && rule === s.rules.find((v) => past || !v.end || v.end >= s.month + '-01'));
                        const edit = (patch: Partial<Rule>) => patchRule(rule.id, patch);
                        return (
                          <article className="ss-rule" key={rule.id}>
                            <button className="ss-rulehead" type="button" aria-expanded={open} onClick={() => setExpanded(open ? '' : rule.id)}>
                              <b>{rule.id}</b>
                              <span>{rule.channels.length === channels.length ? l('allChannels') : rule.channels.map(c).join(' · ')}</span>
                              <strong>{rule.pm}%</strong>
                              <ChevronDown size={16} />
                            </button>
                            {open && (
                              <div className="ss-rulebody">
                                <fieldset>
                                  <legend>{l('channels')}</legend>
                                  <div className="ss-channels">
                                    {channels.map((ch) => (
                                      <label key={ch}>
                                        <input
                                          type="checkbox"
                                          checked={rule.channels.includes(ch)}
                                          onChange={(e) =>
                                            edit({ channels: e.target.checked ? [...rule.channels, ch] : rule.channels.filter((v) => v !== ch) })
                                          }
                                        />
                                        {c(ch)}
                                      </label>
                                    ))}
                                  </div>
                                </fieldset>
                                <div className="ss-grid">
                                  {date('from', rule.start, (start) => edit({ start }))}
                                  {date('until', rule.end, (end) => edit({ end }))}
                                  {choice(
                                    'reference',
                                    rule.reference,
                                    ['Departure', 'Arrival', 'Booking'],
                                    (v) => edit({ reference: v as Rule['reference'] }),
                                    (v) => t('ownerSettlement.dateReference.' + v),
                                  )}
                                </div>
                                {rule.monthly && (
                                  <div className="ss-detail">
                                    <b>{t('ownerSettlement.percentCharges.title')}</b>
                                    <span>{l('stayPmZero')}</span>
                                  </div>
                                )}
                                <div className="ss-grid">
                                  <Numeric label={l('pmRate')} value={rule.pm} max={100} step="0.0001" onChange={(pm) => edit({ pm })} />
                                  <Numeric label={l('pmVat')} value={rule.pmVat} max={100} onChange={(pmVat) => edit({ pmVat })} />
                                  {choice('mode', rule.monthly ? 'monthly' : 'perStay', ['perStay', 'monthly'], (v) =>
                                    edit({ monthly: v === 'monthly' }),
                                  )}
                                </div>
                                <details>
                                  <summary>{l('formula')}</summary>
                                  <div className="ss-grid">
                                    <Numeric label={l('otaRate')} value={rule.ota} max={100} step="0.0001" onChange={(ota) => edit({ ota })} />
                                    <Numeric label={l('otaVat')} value={rule.otaVat} max={100} onChange={(otaVat) => edit({ otaVat })} />
                                    <Field label={l('otaGross')}>
                                      <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        step="0.0001"
                                        placeholder={l('automatic')}
                                        value={rule.otaGross ?? ''}
                                        onChange={(e) => edit({ otaGross: e.target.value === '' ? null : e.target.valueAsNumber })}
                                      />
                                    </Field>
                                    {choice(
                                      'cleanGross',
                                      rule.cleaning,
                                      ['net', 'owner', 'supplier'],
                                      (v) => edit({ cleaning: v as Rule['cleaning'] }),
                                      (v) => l(v === 'net' ? 'managerNet' : v),
                                    )}
                                    {!rule.monthly &&
                                      choice('bearer', rule.portalBearer, ['manager', 'owner'], (v) =>
                                        edit({ portalBearer: v as Rule['portalBearer'] }),
                                      )}
                                    <Numeric label={l('stayVat')} value={rule.stayVat} max={100} onChange={(stayVat) => edit({ stayVat })} />
                                    {rule.monthly &&
                                      choice('basis', rule.basis, ['gross', 'residual', 'sequential'], (v) => edit({ basis: v as Rule['basis'] }))}
                                  </div>
                                  <div className="ss-checks">
                                    {check('withCleaning', rule.withCleaning, (withCleaning) => edit({ withCleaning }))}
                                    {!rule.monthly && (
                                      <>
                                        {check('deduct', rule.deduct, (deduct) => edit({ deduct }))}
                                        {check('excludeItem', rule.excludeItem, (excludeItem) => edit({ excludeItem }))}
                                        {check('withholdAfterFee', rule.withholdAfterFee, (withholdAfterFee) => edit({ withholdAfterFee }))}
                                      </>
                                    )}
                                  </div>
                                </details>
                                <details>
                                  <summary>{t('ownerSettlement.revenueItems.title')}</summary>
                                  <p className="ss-muted">{l('itemsHint')}</p>
                                  {rule.items.map((item) => {
                                    const patch = (change: Partial<typeof item>) =>
                                      edit({ items: rule.items.map((other) => (other.id === item.id ? { ...other, ...change } : other)) });
                                    return (
                                      <div key={item.id} className="ss-rule ss-rulebody">
                                        <div className="ss-grid">
                                          <Field label={l('description')}>
                                            <input maxLength={70} value={item.name} onChange={(e) => patch({ name: e.target.value })} />
                                          </Field>
                                          <Numeric label={l('itemGross')} value={item.amount} onChange={(amount) => patch({ amount })} />
                                          <Numeric label={l('vat')} value={item.vat} max={100} onChange={(vat) => patch({ vat })} />
                                          {choice('party', item.owner ? 'owner' : 'manager', ['owner', 'manager'], (v) =>
                                            patch({ owner: v === 'owner' }),
                                          )}
                                        </div>
                                        <div className="ss-checks">
                                          {check('perNight', item.perNight, (perNight) => patch({ perNight }))}
                                          {check('perGuest', item.perGuest, (perGuest) => patch({ perGuest }))}
                                          {check('inFee', item.inFee, (inFee) => patch({ inFee }))}
                                          {check('inWithholding', item.inWithholding, (inWithholding) => patch({ inWithholding }))}
                                        </div>
                                        <button
                                          type="button"
                                          className="ss-text"
                                          onClick={() => edit({ items: rule.items.filter((other) => other.id !== item.id) })}
                                        >
                                          {l('remove')}
                                        </button>
                                      </div>
                                    );
                                  })}
                                  <button
                                    type="button"
                                    className="ss-secondary"
                                    onClick={() =>
                                      edit({
                                        items: [
                                          ...rule.items,
                                          {
                                            id: newId('I'),
                                            name: l('newItem'),
                                            amount: 0,
                                            vat: 0,
                                            perNight: false,
                                            perGuest: false,
                                            owner: true,
                                            inFee: false,
                                            inWithholding: true,
                                          },
                                        ],
                                      })
                                    }
                                  >
                                    <Plus size={14} />
                                    {l('addItem')}
                                  </button>
                                </details>
                                <details>
                                  <summary>{l('routing')}</summary>
                                  <div className="ss-grid">
                                    {(['cleaning', 'extras', 'touristTax', 'commissions'] as const).map((key) => (
                                      <div key={key}>
                                        {choice('target.' + key, rule.documents[key], ['owner', 'manager', 'omitted'], (value) =>
                                          edit({ documents: { ...rule.documents, [key]: value } }),
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                  <div className="ss-checks">
                                    {check('splitReceipt', rule.documents.split, (split) => edit({ documents: { ...rule.documents, split } }))}
                                    {check('cedolare', rule.documents.cedolare, (cedolare) => edit({ documents: { ...rule.documents, cedolare } }))}
                                  </div>
                                </details>
                                <div className="ss-row">
                                  <span className="ss-muted">
                                    {l('grossPm')} ·{' '}
                                    {new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 4 }).format(rule.pm * (1 + rule.pmVat / 100))}%
                                  </span>
                                  <button
                                    type="button"
                                    className="ss-text"
                                    aria-label={l('remove') + ' ' + rule.id}
                                    onClick={() => update({ rules: s.rules.filter((v) => v.id !== rule.id) })}
                                  >
                                    <Trash2 size={14} />
                                    {l('remove')}
                                  </button>
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    <button
                      type="button"
                      className="ss-secondary"
                      onClick={() => {
                        const rule = emptyRule(newId('R'));
                        rule.start = s.month + '-01';
                        update({ rules: [...s.rules, rule] });
                        setExpanded(rule.id);
                      }}
                    >
                      <Plus size={15} />
                      {l('addRule')}
                    </button>
                  </>
                ) : (
                  <div className="ss-block">
                    <h4>{l('fixed')}</h4>
                    <div className="ss-grid">
                      <Field label={l('description')}>
                        <input maxLength={70} value={s.fixedName} onChange={(e) => update({ fixedName: e.target.value })} />
                      </Field>
                      <Numeric label={l('monthlyAmount')} value={s.fixed} onChange={(fixed) => update({ fixed })} />
                      <Numeric label={l('vat')} value={s.fixedVat} max={100} onChange={(fixedVat) => update({ fixedVat })} />
                      {date('from', s.fixedStart, (fixedStart) => update({ fixedStart }))}
                      {date('until', s.fixedEnd, (fixedEnd) => update({ fixedEnd }))}
                    </div>
                    <h4>{l('allocations')}</h4>
                    <div className="ss-grid">
                      {choice('extraGross', s.extrasOwner ? 'owner' : 'manager', ['owner', 'manager'], (v) => update({ extrasOwner: v === 'owner' }))}
                      <Numeric label={l('withholdingRate')} max={100} value={s.withholding} onChange={(withholding) => update({ withholding })} />
                    </div>
                    <p>{l('taxHint')}</p>
                  </div>
                )}
              </>
            )}
            {tab === 'simulation' && (
              <>
                <div className="ss-sectionhead">
                  <h3>{l('stays')}</h3>
                  <Field label={l('month')}>
                    <input type="month" value={s.month} onChange={(e) => update({ month: e.target.value })} />
                  </Field>
                </div>
                {s.stays.map((stay) => {
                  const edit = (patch: Partial<SampleStay>) => patchStay(stay.id, patch);
                  return (
                    <article className="ss-rule ss-rulebody" key={stay.id}>
                      <div className="ss-row">
                        <h4>{stay.id}</h4>
                        <button
                          type="button"
                          className="ss-text"
                          aria-label={l('remove') + ' ' + stay.id}
                          onClick={() => update({ stays: s.stays.filter((v) => v.id !== stay.id) })}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                      <div className="ss-grid">
                        {choice('channel', stay.channel, channels, (v) => edit({ channel: v as SampleStay['channel'] }), c)}
                        {date('arrival', stay.arrival, (arrival) => edit({ arrival }))}
                        {date('departure', stay.departure, (departure) => edit({ departure }))}
                        {date('booked', stay.booked, (booked) => edit({ booked }))}
                        {(['stay', 'cleaning', 'extras', 'touristTax'] as const).map((k, i) => (
                          <Numeric
                            key={k}
                            label={l(['stay', 'cleanGross', 'extraGross', 'touristTax'][i])}
                            value={stay[k]}
                            onChange={(v) => edit({ [k]: v })}
                          />
                        ))}
                        <Numeric label={l('guests')} max={1000} step="1" value={stay.guests} onChange={(guests) => edit({ guests })} />
                        <Field label={l('supplierInvoice')}>
                          <input maxLength={60} value={stay.supplierInvoice} onChange={(e) => edit({ supplierInvoice: e.target.value })} />
                        </Field>
                      </div>
                    </article>
                  );
                })}
                <button type="button" className="ss-secondary" onClick={() => update({ stays: [...s.stays, sampleStay(newId('S'), s.month)] })}>
                  <Plus size={15} />
                  {l('addStay')}
                </button>
                {r.lines.map((line) => (
                  <div className="ss-detail" key={line.stay.id}>
                    <b>
                      {line.stay.id} · {line.rule.id}
                    </b>
                    <span>
                      {l('basis')} {money(line.base)}
                    </span>
                  </div>
                ))}
              </>
            )}
            {tab === 'documents' && (
              <>
                <div className="ss-sectionhead">
                  <h3>{l('documents')}</h3>
                  <FileText size={23} />
                </div>
                {choice('document', kind, documentKinds, (v) => setKind(v as DocumentKind))}
                {ready && (
                  <div className="ss-paper">
                    <small>{l('demo')}</small>
                    <h3>{docs[kind].title}</h3>
                    <p>
                      {s.name} · {s.month} · {s.currency}
                    </p>
                    <dl>
                      {docs[kind].rows.map(([k, v], i) => (
                        <div key={i}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
                <div className="ss-actions">
                  {(['pdf', 'csv', 'all'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={f === 'all' ? 'ss-primary' : 'ss-secondary'}
                      disabled={!ready || busy}
                      onClick={() => void exportFile(f)}
                    >
                      {l(f)}
                    </button>
                  ))}
                </div>
                {exportError && <p role="alert">{l('exportError')}</p>}
              </>
            )}
          </div>
          <aside className="ss-aside">
            <div className="ss-summary">
              <small>{l('preview')}</small>
              <div className="ss-period">
                {s.month} <span>·</span> {s.currency}
              </div>
              <p>{l('net')}</p>
              <strong>{r.errors.length ? '—' : money(r.net)}</strong>
            </div>
            <dl className="ss-totals">
              {(['gross', 'ota', 'pm', 'cleaning', 'extras', 'fixed', 'withheld'] as const)
                .filter((k) => ['gross', 'ota', 'pm'].includes(k) || r[k] !== 0)
                .map((k) => (
                  <div key={k}>
                    <dt>{l(k)}</dt>
                    <dd>{r.errors.length ? '—' : money((k === 'gross' ? 1 : -1) * r[k])}</dd>
                  </div>
                ))}
            </dl>
            {r.errors.length ? (
              <div className="ss-alert" role="alert">
                {r.errors.map((e) => (
                  <p key={e}>{l('error.' + e)}</p>
                ))}
              </div>
            ) : (
              <div className="ss-status">
                <CircleCheck size={16} />
                {l('balanced')}
              </div>
            )}
            <button type="button" className="ss-primary" onClick={() => setTab(tab === 'configuration' ? 'simulation' : 'documents')}>
              {l(tab === 'configuration' ? 'simulate' : 'viewDocs')}
            </button>
            <p className="ss-hint">{l('scope')}</p>
          </aside>
        </div>
        {s.note && (
          <div className="ss-note">
            <b>{l('decision')}</b>
            <p>{s.note}</p>
            {check('confirm', !!accepted[s.id], (v) => setAccepted((old) => ({ ...old, [s.id]: v })))}
          </div>
        )}
      </div>
    </section>
  );
}
