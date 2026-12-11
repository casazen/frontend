import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Download, FileText, FolderOpen, Layers3, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { saveBlobAs } from '@/lib/file-download';
import { asCsv, asPdf, documentKinds, sheets, type DocumentKind } from './documents';
import { channels, demoTemplates, emptyRule, sampleStay, simulate, type Rule, type SampleStay, type Scenario } from './model';

const sections = [
  { value: 'configuration', icon: SlidersHorizontal },
  { value: 'simulation', icon: Layers3 },
  { value: 'documents', icon: FolderOpen },
] as const;
type Tab = (typeof sections)[number]['value'];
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
      <Input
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
  const [showAmounts, setShowAmounts] = useState(false);
  const amountsId = useId();
  const [past, setPast] = useState(false);
  const [kind, setKind] = useState<DocumentKind>('statement');
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState(false);
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});
  const s = profiles[index];
  const r = simulate(s);
  const ready = !r.errors.length && (!s.note || accepted[s.id]);
  const docs = sheets(s, r, i18n.language, t);
  const money = (n: number) =>
    new Intl.NumberFormat(i18n.language, {
      style: 'currency',
      currency: s.currency,
    }).format(n);
  const update = (patch: Partial<Scenario>) => {
    setProfiles((all) => all.map((v, i) => (i === index ? { ...v, ...patch } : v)));
    setExportError(false);
  };
  const patchRule = (id: string, patch: Partial<Rule>) =>
    update({
      rules: s.rules.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    });
  const patchStay = (id: string, patch: Partial<SampleStay>) =>
    update({
      stays: s.stays.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    });
  function choice(key: string, value: string, values: readonly string[], onChange: (s: string) => void, getLabel = l) {
    return (
      <Field label={l(key)}>
        <Select value={value} onChange={(e) => onChange(e.target.value)}>
          {values.map((v) => (
            <option key={v} value={v}>
              {getLabel(v)}
            </option>
          ))}
        </Select>
      </Field>
    );
  }
  function date(key: string, value: string, onChange: (s: string) => void) {
    return (
      <Field label={l(key)}>
        <Input type="date" value={value} onChange={(e) => onChange(e.target.value)} />
      </Field>
    );
  }
  function check(key: string, value: boolean, onChange: (v: boolean) => void) {
    return (
      <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm">
        <input className="size-4 shrink-0 accent-primary" type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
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
    <section className="min-w-0 space-y-5" aria-label={l('studioTab')}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Field label={l('model')} className="w-full sm:max-w-sm">
          <Select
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
          </Select>
        </Field>
        <Select aria-label={l('studioSection')} wrapperClassName="sm:hidden" value={tab} onChange={(e) => setTab(e.target.value as Tab)}>
          {sections.map(({ value }) => (
            <option key={value} value={value}>
              {l(value)}
            </option>
          ))}
        </Select>
        <Segmented<Tab>
          className="hidden sm:inline-flex"
          label={l('studioSection')}
          value={tab}
          onValueChange={setTab}
          options={sections.map(({ value, icon }) => ({ value, icon, label: l(value) }))}
        />
      </div>
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.45fr)]">
        <Card className="min-w-0 space-y-5 p-4 sm:p-6">
          {tab === 'configuration' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="mb-1 text-xs font-medium text-muted-foreground">
                    {s.country} · {s.currency}
                  </p>
                  <CardTitle>{s.name}</CardTitle>
                </div>
                <Badge variant="outline">{l('workspace')}</Badge>
              </div>
              <Segmented
                className="flex-wrap"
                label={l('configuration')}
                value={section}
                onValueChange={setSection}
                options={[
                  { value: 'rules', label: l('ruleSettings') },
                  { value: 'allocations', label: l('allocations') },
                ]}
              />
              {section === 'rules' ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h4 className="text-sm font-semibold">{t('ownerSettlement.rules.title')}</h4>
                    {check('hidePast', !past, (v) => setPast(!v))}
                  </div>
                  {s.rules
                    .filter((v) => past || !v.end || v.end >= s.month + '-01')
                    .map((rule) => {
                      const open =
                        expanded === rule.id || (expanded === null && rule === s.rules.find((v) => past || !v.end || v.end >= s.month + '-01'));
                      const edit = (patch: Partial<Rule>) => patchRule(rule.id, patch);
                      return (
                        <article className="min-w-0 rounded-lg border" key={rule.id}>
                          <button
                            className="flex w-full items-center gap-3 rounded-lg p-4 text-left text-sm hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring"
                            type="button"
                            aria-expanded={open}
                            onClick={() => setExpanded(open ? '' : rule.id)}
                          >
                            <b>{rule.id}</b>
                            <span className="min-w-0 flex-1 break-words text-muted-foreground">
                              {rule.channels.length === channels.length ? l('allChannels') : rule.channels.map(c).join(' · ')}
                            </span>
                            <Badge variant="secondary">{rule.pm}%</Badge>
                            <ChevronDown aria-hidden="true" size={16} className={open ? 'rotate-180' : undefined} />
                          </button>
                          {open && (
                            <div className="space-y-5 border-t p-4">
                              <fieldset className="min-w-0 space-y-2">
                                <legend className="text-sm font-medium">{l('channels')}</legend>
                                <div className="flex flex-wrap gap-2">
                                  {channels.map((ch) => (
                                    <label
                                      key={ch}
                                      className="inline-flex min-h-9 items-center gap-2 rounded-md border px-3 text-sm has-checked:border-primary has-checked:bg-primary-soft"
                                    >
                                      <input
                                        className="size-4 shrink-0 accent-primary"
                                        type="checkbox"
                                        checked={rule.channels.includes(ch)}
                                        onChange={(e) =>
                                          edit({
                                            channels: e.target.checked ? [...rule.channels, ch] : rule.channels.filter((v) => v !== ch),
                                          })
                                        }
                                      />
                                      {c(ch)}
                                    </label>
                                  ))}
                                </div>
                              </fieldset>
                              <div className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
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
                                <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-muted px-4 py-3 text-sm">
                                  <b>{t('ownerSettlement.percentCharges.title')}</b>
                                  <span>{l('stayPmZero')}</span>
                                </div>
                              )}
                              <div className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                                <Numeric label={l('pmRate')} value={rule.pm} max={100} step="0.0001" onChange={(pm) => edit({ pm })} />
                                <Numeric label={l('pmVat')} value={rule.pmVat} max={100} onChange={(pmVat) => edit({ pmVat })} />
                                {choice('mode', rule.monthly ? 'monthly' : 'perStay', ['perStay', 'monthly'], (v) =>
                                  edit({ monthly: v === 'monthly' }),
                                )}
                              </div>
                              <details className="space-y-4 border-t pt-3">
                                <summary className="cursor-pointer rounded-sm py-1 text-sm font-semibold focus-visible:outline-ring">
                                  {l('formula')}
                                </summary>
                                <div className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                                  <Numeric label={l('otaRate')} value={rule.ota} max={100} step="0.0001" onChange={(ota) => edit({ ota })} />
                                  <Numeric label={l('otaVat')} value={rule.otaVat} max={100} onChange={(otaVat) => edit({ otaVat })} />
                                  <Field label={l('otaGross')}>
                                    <Input
                                      type="number"
                                      min="0"
                                      max="100"
                                      step="0.0001"
                                      placeholder={l('automatic')}
                                      value={rule.otaGross ?? ''}
                                      onChange={(e) =>
                                        edit({
                                          otaGross: e.target.value === '' ? null : e.target.valueAsNumber,
                                        })
                                      }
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
                                      edit({
                                        portalBearer: v as Rule['portalBearer'],
                                      }),
                                    )}
                                  <Numeric label={l('stayVat')} value={rule.stayVat} max={100} onChange={(stayVat) => edit({ stayVat })} />
                                  {rule.monthly &&
                                    choice('basis', rule.basis, ['gross', 'residual', 'sequential'], (v) => edit({ basis: v as Rule['basis'] }))}
                                </div>
                                <div className="flex flex-wrap gap-x-5 gap-y-1">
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
                              <details className="space-y-4 border-t pt-3">
                                <summary className="cursor-pointer rounded-sm py-1 text-sm font-semibold focus-visible:outline-ring">
                                  {t('ownerSettlement.revenueItems.title')}
                                </summary>
                                <p className="text-sm text-muted-foreground">{l('itemsHint')}</p>
                                {rule.items.map((item) => {
                                  const patch = (change: Partial<typeof item>) =>
                                    edit({
                                      items: rule.items.map((other) => (other.id === item.id ? { ...other, ...change } : other)),
                                    });
                                  return (
                                    <div key={item.id} className="min-w-0 space-y-4 rounded-lg border p-4">
                                      <div className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                                        <Field label={l('description')}>
                                          <Input maxLength={70} value={item.name} onChange={(e) => patch({ name: e.target.value })} />
                                        </Field>
                                        <Numeric label={l('itemGross')} value={item.amount} onChange={(amount) => patch({ amount })} />
                                        <Numeric label={l('vat')} value={item.vat} max={100} onChange={(vat) => patch({ vat })} />
                                        {choice('party', item.owner ? 'owner' : 'manager', ['owner', 'manager'], (v) =>
                                          patch({ owner: v === 'owner' }),
                                        )}
                                      </div>
                                      <div className="flex flex-wrap gap-x-5 gap-y-1">
                                        {check('perNight', item.perNight, (perNight) => patch({ perNight }))}
                                        {check('perGuest', item.perGuest, (perGuest) => patch({ perGuest }))}
                                        {check('inFee', item.inFee, (inFee) => patch({ inFee }))}
                                        {check('inWithholding', item.inWithholding, (inWithholding) => patch({ inWithholding }))}
                                      </div>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() =>
                                          edit({
                                            items: rule.items.filter((other) => other.id !== item.id),
                                          })
                                        }
                                      >
                                        {l('remove')}
                                      </Button>
                                    </div>
                                  );
                                })}
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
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
                                </Button>
                              </details>
                              <details className="space-y-4 border-t pt-3">
                                <summary className="cursor-pointer rounded-sm py-1 text-sm font-semibold focus-visible:outline-ring">
                                  {l('routing')}
                                </summary>
                                <div className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                                  {(['cleaning', 'extras', 'touristTax', 'commissions'] as const).map((key) => (
                                    <div key={key}>
                                      {choice('target.' + key, rule.documents[key], ['owner', 'manager', 'omitted'], (value) =>
                                        edit({
                                          documents: {
                                            ...rule.documents,
                                            [key]: value,
                                          },
                                        }),
                                      )}
                                    </div>
                                  ))}
                                </div>
                                <div className="flex flex-wrap gap-x-5 gap-y-1">
                                  {check('splitReceipt', rule.documents.split, (split) =>
                                    edit({
                                      documents: { ...rule.documents, split },
                                    }),
                                  )}
                                  {check('cedolare', rule.documents.cedolare, (cedolare) =>
                                    edit({
                                      documents: {
                                        ...rule.documents,
                                        cedolare,
                                      },
                                    }),
                                  )}
                                </div>
                              </details>
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <span className="text-sm text-muted-foreground">
                                  {l('grossPm')} ·{' '}
                                  {new Intl.NumberFormat(i18n.language, {
                                    maximumFractionDigits: 4,
                                  }).format(rule.pm * (1 + rule.pmVat / 100))}
                                  %
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-label={l('remove') + ' ' + rule.id}
                                  onClick={() =>
                                    update({
                                      rules: s.rules.filter((v) => v.id !== rule.id),
                                    })
                                  }
                                >
                                  <Trash2 size={14} />
                                  {l('remove')}
                                </Button>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const rule = emptyRule(newId('R'));
                      rule.start = s.month + '-01';
                      update({ rules: [...s.rules, rule] });
                      setExpanded(rule.id);
                    }}
                  >
                    <Plus size={15} />
                    {l('addRule')}
                  </Button>
                </>
              ) : (
                <div className="space-y-4">
                  <h4 className="text-sm font-semibold">{l('fixed')}</h4>
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                    <Field label={l('description')}>
                      <Input maxLength={70} value={s.fixedName} onChange={(e) => update({ fixedName: e.target.value })} />
                    </Field>
                    <Numeric label={l('monthlyAmount')} value={s.fixed} onChange={(fixed) => update({ fixed })} />
                    <Numeric label={l('vat')} value={s.fixedVat} max={100} onChange={(fixedVat) => update({ fixedVat })} />
                    {date('from', s.fixedStart, (fixedStart) => update({ fixedStart }))}
                    {date('until', s.fixedEnd, (fixedEnd) => update({ fixedEnd }))}
                  </div>
                  <h4 className="text-sm font-semibold">{l('allocations')}</h4>
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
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
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>{l('stays')}</CardTitle>
                <Field label={l('month')}>
                  <Input type="month" value={s.month} onChange={(e) => update({ month: e.target.value })} />
                </Field>
              </div>
              {s.stays.map((stay) => {
                const edit = (patch: Partial<SampleStay>) => patchStay(stay.id, patch);
                return (
                  <article className="min-w-0 space-y-4 rounded-lg border p-4" key={stay.id}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h4 className="text-sm font-semibold">{stay.id}</h4>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={l('remove') + ' ' + stay.id}
                        onClick={() =>
                          update({
                            stays: s.stays.filter((v) => v.id !== stay.id),
                          })
                        }
                      >
                        <Trash2 size={15} />
                      </Button>
                    </div>
                    <div className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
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
                        <Input maxLength={60} value={stay.supplierInvoice} onChange={(e) => edit({ supplierInvoice: e.target.value })} />
                      </Field>
                    </div>
                  </article>
                );
              })}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  update({
                    stays: [...s.stays, sampleStay(newId('S'), s.month)],
                  })
                }
              >
                <Plus size={15} />
                {l('addStay')}
              </Button>
              {r.lines.map((line) => (
                <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-muted px-4 py-3 text-sm" key={line.stay.id}>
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
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>{l('documents')}</CardTitle>
                <FileText size={23} />
              </div>
              {choice('document', kind, documentKinds, (v) => setKind(v as DocumentKind))}
              {ready && (
                <div className="min-w-0 space-y-3 rounded-lg border bg-background p-4 sm:p-6">
                  <p className="text-xs font-medium text-muted-foreground">{l('demo')}</p>
                  <h3 className="text-lg font-semibold">{docs[kind].title}</h3>
                  <p>
                    {s.name} · {s.month} · {s.currency}
                  </p>
                  <dl className="divide-y border-t">
                    {docs[kind].rows.map(([k, v], i) => (
                      <div key={i} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2 text-sm">
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd className="min-w-0 break-words font-medium tabular-nums">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {(['pdf', 'csv', 'all'] as const).map((f) => (
                  <Button
                    key={f}
                    type="button"
                    variant={f === 'all' ? 'default' : 'outline'}
                    disabled={!ready || busy}
                    onClick={() => void exportFile(f)}
                  >
                    <Download aria-hidden="true" />
                    {l(f)}
                  </Button>
                ))}
              </div>
              {exportError && <Alert variant="danger">{l('exportError')}</Alert>}
            </>
          )}
        </Card>
        <aside className="order-first min-w-0 lg:sticky lg:top-4 lg:order-last">
          <Card className="overflow-hidden">
            <div className="space-y-4 border-b bg-muted/50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{l('preview')}</h3>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{s.currency}</Badge>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="lg:hidden"
                    aria-expanded={showAmounts || !!r.errors.length}
                    aria-controls={amountsId}
                    disabled={!!r.errors.length}
                    onClick={() => setShowAmounts(!showAmounts)}
                  >
                    {l('amountDetails')} <ChevronDown aria-hidden="true" className={showAmounts || r.errors.length ? 'rotate-180' : undefined} />
                  </Button>
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{l('net')}</p>
                <strong className="text-3xl font-semibold tracking-tight tabular-nums" aria-live="polite" data-testid="simulated-owner-balance">
                  {r.errors.length ? '—' : money(r.net)}
                </strong>
                <p className="mt-1 text-xs text-muted-foreground">{s.month}</p>
              </div>
            </div>
            <div id={amountsId} className={'space-y-4 p-5 ' + (showAmounts || r.errors.length ? '' : 'hidden lg:block')}>
              <dl className="space-y-2.5 text-sm">
                {(['gross', 'ota', 'pm', 'cleaning', 'extras', 'fixed', 'withheld'] as const)
                  .filter((k) => ['gross', 'ota', 'pm'].includes(k) || r[k] !== 0)
                  .map((k) => (
                    <div key={k} className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{l(k)}</dt>
                      <dd className="shrink-0 font-medium tabular-nums">{r.errors.length ? '—' : money((k === 'gross' ? 1 : -1) * r[k])}</dd>
                    </div>
                  ))}
              </dl>
              {r.errors.length ? (
                <Alert variant="danger">
                  {r.errors.map((e) => (
                    <p key={e}>{l('error.' + e)}</p>
                  ))}
                </Alert>
              ) : (
                <Badge variant="success">{l('balanced')}</Badge>
              )}
              {tab !== 'documents' && (
                <Button type="button" className="w-full" onClick={() => setTab(tab === 'configuration' ? 'simulation' : 'documents')}>
                  {l(tab === 'configuration' ? 'simulate' : 'viewDocs')}
                </Button>
              )}
              <p className="text-xs leading-relaxed text-muted-foreground">{l('scope')}</p>
            </div>
          </Card>
        </aside>
      </div>
      {s.note && (
        <Alert
          variant="warning"
          title={l('decision')}
          action={check('confirm', !!accepted[s.id], (v) => setAccepted((old) => ({ ...old, [s.id]: v })))}
        >
          {s.note}
        </Alert>
      )}
    </section>
  );
}
