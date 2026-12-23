import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FileText, Inbox, CalendarCheck } from 'lucide-react';
import { platformFiscalApi as api, type PlatformBill, type PlatformScope } from '@/api/platform-fiscal.api';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { PlatformIssuanceActions } from '@/features/admin/components/platform-issuance-actions';
import { PlatformInvoiceStatus } from '@/features/admin/components/platform-invoice-status';
import { invoiceKind } from '@/features/admin/lib/platform-invoice';
import { FilterPill, FilterRow, FiltersItem, FiltersMenu, FiltersSection } from '@/components/shared/filter-row';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { saveBlobAs } from '@/lib/file-download';
import { formatRomeDateTime, todayInRome, utcStayDate } from '@/lib/stay-dates';
import { useSupplierProfile } from '@/queries/supplier/use-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { SdiActionDialog } from '@/features/admin/components/sdi-action-dialog';
import { ConfirmAdminActionDialog } from '@/features/admin/components/confirm-admin-action-dialog';

const baseKey = ['platform-fiscal'] as const;
const field = 'rounded-md border border-input bg-background px-3 py-2 text-sm';
const section = 'min-w-0 space-y-4 rounded-xl border bg-card p-4 [overflow-wrap:anywhere] sm:p-6';
const totals = (doc: PlatformBill) => [['base', doc.net], ['vat', doc.vat], ['total', doc.total]] as const;
const kinds = ['', 'subscription', 'commission', 'manual', 'credit'];
const dateOnly = { dateStyle: 'medium' } as const;
const dateAndTime = { ...dateOnly, timeStyle: 'short' } as const;
const statuses = [
  'queued',
  'ready',
  'submitted',
  'delivered',
  'rejected',
  'review',
  'failed',
  'manual_required',
  'manual_issued',
  'pending',
];
function money(value: number, currency: string | null, lang: string) {
  if (!currency || !/^[a-z]{3}$/i.test(currency)) return new Intl.NumberFormat(lang).format(value);
  return new Intl.NumberFormat(lang, { style: 'currency', currency }).format(value);
}
function PilotPreview({ bill }: { bill: PlatformBill }) {
  const { t, i18n } = useTranslation();
  return (
    <div className="space-y-1 text-sm">
      <strong>{t('platformFiscal.pilotTitle')}</strong>
      <p>{bill.party} · {formatRomeDateTime(bill.createdAt, i18n.language, dateOnly)}</p>
      {bill.pilotListAmount != null && (
        <p>{t('platformFiscal.pilotDiscount', { amount: money(bill.pilotListAmount, bill.currency, i18n.language) })}</p>
      )}
      <p className="font-semibold">{t('platformFiscal.pilotTotal', { amount: money(bill.total, bill.currency, i18n.language) })}</p>
      <p className="text-muted-foreground">{t('platformFiscal.pilotNote')}</p>
    </div>
  );
}

function previousMonth() {
  const [year, month] = todayInRome(new Date()).split('-').map(Number);
  return utcStayDate(new Date(Date.UTC(year, month - 2, 1))).slice(0, 7);
}
function SaveXml({ scope, id, revision }: { scope: PlatformScope; id: string; revision?: number }) {
  const { t } = useTranslation();
  const download = useMutation({
    mutationFn: () => api.xml(scope, id, revision),
    onSuccess: (file) => saveBlobAs(file, 'fattura-' + id + (revision ? '-v' + revision : '') + '.xml'),
  });
  return (
    <span>
      <Button variant="outline" size="sm" loading={download.isPending} disabled={download.isPending} onClick={() => download.mutate()}>
        {t('platformFiscal.xml')}
      </Button>
      {download.isError && <small role="alert">{t('platformFiscal.error')}</small>}
    </span>
  );
}
export function PlatformFiscalDetail({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const cache = useQueryClient();
  const [manual, setManual] = useState(false);
  const { flags } = useFeatureFlags();
  const [input, setInput] = useState('');
  const [vatNumber, setVatNumber] = useState('');
  const [fiscalCode, setFiscalCode] = useState('');
  const detail = useQuery({
    queryKey: [...baseKey, 'detail', id],
    queryFn: () => api.detail(id),
    refetchInterval: 15000,
    gcTime: 0,
  });
  const action = useMutation({
    mutationFn: (op: 'claim' | 'correct' | 'retry') =>
      api.action(id, op, input.trim().toUpperCase(), vatNumber.trim(), fiscalCode.trim()),
    onSuccess: async () => {
      setInput('');
      setVatNumber('');
      setFiscalCode('');
      await Promise.all([
        cache.invalidateQueries({ queryKey: baseKey }),
        cache.invalidateQueries({ queryKey: ['admin', 'platform-invoices'] }),
        cache.invalidateQueries({ queryKey: ['admin', 'overview'] }),
      ]);
    },
  });
  const doc = detail.data?.invoice;
  if (doc?.status === 'pilot_preview') return <PilotPreview bill={doc} />;
  const issuing = flags.platformFiscalAutomation || doc?.hasDraft;
  return (
    <section className={section} aria-label={t('platformFiscal.detail')}>
      {detail.isError && <p role="alert">{t('platformFiscal.error')}</p>}
      {detail.isLoading && <p role="status">{t('platformFiscal.loading')}</p>}
      {doc && detail.data && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 break-words">{doc.party} · {t('platformFiscal.' + invoiceKind(doc.kind))}</span>
            <PlatformInvoiceStatus invoice={doc} />
          </div>
          {doc.commissionAmount != null && !doc.total && ['review', 'queued'].includes(doc.status) ? (
            <p>{t('admin.billing.pendingTotal')}</p>
          ) : (
            <dl className="grid gap-2 sm:grid-cols-3">
              {totals(doc).map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-sm text-muted-foreground">{t('platformFiscal.' + label)}</dt>
                  <dd className="font-semibold">{money(value, doc.currency, i18n.language)}</dd>
                </div>
              ))}
            </dl>
          )}
          {!issuing && doc.status === 'delivered' && doc.sdiPreservationReceipt?.trim() && doc.sdiPreservedAt && (
            <p className="break-all text-sm">
              {t('eInvoice.receipt', { receipt: doc.sdiPreservationReceipt })} ·{' '}
              {formatRomeDateTime(doc.sdiPreservedAt, i18n.language, dateAndTime)}
            </p>
          )}
          {doc.origin && (
            <p className="break-all text-sm">
              {t('platformFiscal.origin')} · {doc.origin}
            </p>
          )}
          {doc.problem && (
            <p className="rounded-lg bg-muted p-3" role="status">
              {t('platformFiscal.problem')} ·{' '}
              {t([`platformFiscal.problems.${doc.problem}`, `admin.billing.tax.${doc.problem}`, `admin.fiscalSettings.results.${doc.problem}`], {
                defaultValue: doc.problem,
              })}
            </p>
          )}
          {issuing && <PlatformIssuanceActions invoice={doc} />}
          {!issuing && doc.status === 'rejected' && !doc.assigned && (
            <Button disabled={action.isPending} onClick={() => action.mutate('claim')}>
              {t('platformFiscal.claim')}
            </Button>
          )}
          {!issuing && doc.status === 'rejected' && doc.assigned && !detail.data.assignedToMe && (
            <p>{t('platformFiscal.assigned')}</p>
          )}
          {!issuing && doc.status === 'rejected' && detail.data.assignedToMe && (
            <form
              className="space-y-2"
              onSubmit={(ev) => {
                ev.preventDefault();
                action.mutate('correct');
              }}
            >
              <label className="block" htmlFor="correct-code">
                {t('platformFiscal.code')}
              </label>
              <input
                id="correct-code"
                className={field}
                value={input}
                onChange={(ev) => setInput(ev.target.value.toUpperCase())}
                pattern="[A-Z0-9]{7}"
                maxLength={7}
              />
              <label className="block" htmlFor="correct-vat">
                {t('platformFiscal.vatNumber')}
              </label>
              <input
                id="correct-vat"
                className={field}
                value={vatNumber}
                onChange={(ev) => setVatNumber(ev.target.value.toUpperCase())}
                pattern="(IT)?[0-9]{11}"
                maxLength={13}
              />
              <label className="block" htmlFor="correct-cf">
                {t('platformFiscal.fiscalCode')}
              </label>
              <input
                id="correct-cf"
                className={field}
                value={fiscalCode}
                onChange={(ev) => setFiscalCode(ev.target.value.toUpperCase())}
                pattern="([0-9]{11}|[A-Z0-9]{16})"
                maxLength={16}
              />
              <p className="text-sm">{t('platformFiscal.sameNumber')}</p>
              <Button type="submit" disabled={action.isPending || !(input || fiscalCode || vatNumber)}>
                {t('platformFiscal.resend')}
              </Button>
            </form>
          )}
          {!issuing && doc.automated && ['review', 'failed'].includes(doc.status) && (
            <Button disabled={action.isPending} onClick={() => action.mutate('retry')}>
              {t('platformFiscal.retry')}
            </Button>
          )}
          {doc.automated === false && !doc.hasDraft && !doc.number && !doc.dispatchState && !detail.data.attempts.length && ['manual_required', 'pending', 'failed'].includes(doc.status) && (
            <>
              <Button variant="outline" onClick={() => setManual(true)}>{t(issuing ? 'admin.billing.reconcile' : 'platformFiscal.manual')}</Button>
              {manual && (
                <SdiActionDialog
                  invoiceId={id}
                  description={[doc.party, doc.number || doc.origin, money(doc.total, doc.currency, i18n.language)].join(' · ')}
                  action="manual"
                  onClose={() => setManual(false)}
                />
              )}
            </>
          )}
          {action.isError && <p role="alert">{t('platformFiscal.actionError')}</p>}
          {detail.data.movements.length > 0 && (
            <details>
              <summary className="cursor-pointer">
                {t('platformFiscal.movements')} ({detail.data.movements.length})
              </summary>
              <ul>
                {detail.data.movements.map((m, i) => (
                  <li key={i} className="break-all border-b py-2 text-sm">
                    {m.date} · {t('platformFiscal.sources.' + m.source)} · {m.reference} ·{' '}
                    {money(m.commissionCents / 100, m.currency, i18n.language)}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {detail.data.attempts.length > 0 && (
            <div>
              <h3 className="font-semibold">{t('platformFiscal.history')}</h3>
              <ul>
                {detail.data.attempts.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3">
                    <div>
                      <b>{t('platformFiscal.version', { revision: a.revision })}</b> · {t(
                        doc.approvedSandbox && a.status === 'delivered' ? 'admin.billing.status.simulated' : 'platformFiscal.states.' + a.status,
                      )}
                      <p className="break-all text-sm">
                        {[
                          t('platformFiscal.prepared', { time: formatRomeDateTime(a.createdAt, i18n.language, dateAndTime) }),
                          a.submittedAt && t('platformFiscal.sent', { time: formatRomeDateTime(a.submittedAt, i18n.language, dateAndTime) }),
                          a.transmissionId,
                          a.errorCode,
                          a.outcomeAt && formatRomeDateTime(a.outcomeAt, i18n.language, dateAndTime),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <SaveXml scope="staff" id={id} revision={a.revision} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
function MonthlyClose() {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const [month, setMonth] = useState(previousMonth);
  const [confirming, setConfirming] = useState(false);
  const close = useMutation({
    mutationFn: () => api.closeMonth(month),
    onSettled: () => setConfirming(false),
    onSuccess: () => Promise.all([
      cache.invalidateQueries({ queryKey: baseKey }),
      cache.invalidateQueries({ queryKey: ['admin', 'platform-invoices'] }),
      cache.invalidateQueries({ queryKey: ['admin', 'overview'] }),
      cache.invalidateQueries({ queryKey: ['admin', 'workspaces'] }),
    ]),
  });
  return (
    <details className={section}>
      <summary className="cursor-pointer rounded font-semibold focus-visible:ring-2 focus-visible:ring-ring">
        <CalendarCheck className="mx-2 inline size-5 text-primary-text" aria-hidden />{t('platformFiscal.monthly')}
      </summary>
      <p>{t('platformFiscal.monthlyHint')}</p>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          setConfirming(true);
        }}
      >
        <label className="min-w-0 text-sm font-medium">
          {t('platformFiscal.period')}
          <input
            className={'mt-1 block max-w-full ' + field}
            type="month"
            value={month}
            max={previousMonth()}
            disabled={close.isPending}
            required
            onChange={(ev) => {
              setMonth(ev.target.value);
              close.reset();
            }}
          />
        </label>
        <Button type="submit" loading={close.isPending} disabled={!month || close.isPending}>
          {t('platformFiscal.runClose')}
        </Button>
      </form>
      {confirming && (
        <ConfirmAdminActionDialog
          title={t('platformFiscal.confirmClose.title', { month })}
          description={t('platformFiscal.confirmClose.description')}
          confirmLabel={t('platformFiscal.runClose')}
          isPending={close.isPending}
          onCancel={() => setConfirming(false)}
          onConfirm={() => close.mutate()}
        />
      )}
      {close.data && <p role="status">{t('platformFiscal.created', { count: close.data.created })}</p>}
      {close.isError && <p role="alert">{t('platformFiscal.error')}</p>}
    </details>
  );
}
function Registry({ scope, orgKey }: { scope: PlatformScope; orgKey?: string }) {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1),
    [kind, setKind] = useState(''),
    [status, setStatus] = useState(''),
    [selected, setSelected] = useState<string | null>(null);
  const staff = scope === 'staff';
  const result = useQuery({
    queryKey: [...baseKey, scope, orgKey, page, kind, status],
    queryFn: () => api.list(scope, page, kind, status),
    refetchInterval: staff ? 15000 : false,
    gcTime: 0,
    refetchOnMount: 'always',
  });
  function filter(k: string, s: string) {
    setKind(k);
    setStatus(s);
    setPage(1);
    setSelected(null);
  }
  function row(b: PlatformBill) {
    if (b.status === 'pilot_preview') {
      return <li key={b.id} className="border-b py-3"><PilotPreview bill={b} /></li>;
    }
    return (
      <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3">
        <div className="min-w-0">
          <strong>{b.number || b.origin || t('platformFiscal.' + invoiceKind(b.kind))}</strong>
          <p className="break-all text-sm text-muted-foreground">
            {staff ? b.party : 'CasaZen'} · {t('platformFiscal.' + invoiceKind(b.kind))} ·{' '}
            {b.issueDate || formatRomeDateTime(b.createdAt, i18n.language, dateOnly)}
          </p>
        </div>
        {staff ? <PlatformInvoiceStatus invoice={b} /> : <span className="text-sm">{t('platformFiscal.states.' + b.status)}</span>}
        <span className="font-semibold">
          {money(
            b.commissionAmount !== null && b.status === 'review' && !b.total ? b.commissionAmount : b.total,
            b.currency,
            i18n.language,
          )}
        </span>
        {staff ? (
          <Button size="sm" variant="outline" onClick={() => setSelected(b.id)}>
            {t('platformFiscal.open')}
          </Button>
        ) : (
          b.automated && <SaveXml scope={scope} id={b.id} />
        )}
      </li>
    );
  }
  return (
    <div className="space-y-4">
      <section className={section}>
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <FileText aria-hidden size={20} />
          {t(scope === 'supplier' ? 'platformFiscal.supplierInvoices' : staff ? 'platformFiscal.register' : 'platformFiscal.mine')}
        </h2>
        {scope === 'supplier' && <p className="text-sm text-muted-foreground">{t('platformFiscal.supplierHint')}</p>}
        {staff && (
          <FilterRow
            label={t('listView.filters.title')}
            pillsLabel={t('platformFiscal.status')}
            pillsTestId="platform-fiscal-status"
            pills={['', ...statuses].map((value) => (
              <FilterPill key={value || 'all'} aria-pressed={status === value} onClick={() => filter(kind, value)} data-testid={`platform-fiscal-status-${value || 'all'}`}>
                {t(value === '' ? 'platformFiscal.allStatuses' : value === 'review' ? 'admin.billing.draftFilter' : 'admin.billing.status.' + value)}
              </FilterPill>
            ))}
            end={
              <FiltersMenu count={kind ? 1 : 0} onClear={kind || status ? () => filter('', '') : undefined} triggerTestId="platform-fiscal-filters-button" panelTestId="platform-fiscal-filters-panel">
                <Field label={t('platformFiscal.kind')}>
                  <Select value={kind} onChange={(e) => filter(e.target.value, status)}>
                    {kinds.map((k) => (
                      <option key={k} value={k}>
                        {t('platformFiscal.' + (k ? invoiceKind(k) : 'allKinds'))}
                      </option>
                    ))}
                  </Select>
                </Field>
                <FiltersSection title={t('listView.views.button')}>
                  <FiltersItem icon={Inbox} aria-pressed={status === 'rejected' && kind === ''} onClick={() => filter('', 'rejected')}>
                    {t('platformFiscal.rejections')}
                  </FiltersItem>
                </FiltersSection>
              </FiltersMenu>
            }
          />
        )}
        {result.isError ? (
          <p role="alert">
            {t('platformFiscal.error')}{' '}
            <Button variant="outline" onClick={() => void result.refetch()}>
              {t('platformFiscal.reload')}
            </Button>
          </p>
        ) : result.isLoading ? (
          <p>{t('platformFiscal.loading')}</p>
        ) : result.data?.items.length ? (
          <ul>{result.data.items.map(row)}</ul>
        ) : (
          <p>{t('platformFiscal.empty')}</p>
        )}
        {(page > 1 || (result.data?.total ?? 0) > 25) && (
          <div className="flex gap-3">
            <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
              {t('platformFiscal.previous')}
            </Button>
            <Button
              variant="outline"
              disabled={page * 25 >= (result.data?.total ?? 0)}
              onClick={() => setPage(page + 1)}
            >
              {t('platformFiscal.next')}
            </Button>
          </div>
        )}
      </section>
      {staff && selected && (
        <ListPanel
          open
          wide
          onOpenChange={open => { if (!open) setSelected(null); }}
          title={result.data?.items.find(row => row.id === selected)?.number ?? t('platformFiscal.detail')}
          description={t('platformFiscal.register')}
        >
          <PlatformFiscalDetail key={selected} id={selected} />
        </ListPanel>
      )}
    </div>
  );
}
export function PlatformFiscalPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  return (
    <div className="space-y-5">
      {flags.staffConsole
        ? <PageHeader title={t('admin.billing.title')} description={t('admin.billing.description')} />
        : <PageHeader title={t('platformFiscal.title')} description={t('platformFiscal.intro')} crumbs="auto" />}
      <MonthlyClose />
      <Registry scope="staff" />
    </div>
  );
}
export function SupplierPlatformInvoices() {
  const { data: supplier } = useSupplierProfile();
  if (!supplier?.orgId) return null;
  return <Registry scope="supplier" orgKey={supplier.orgId} key={supplier.orgId} />;
}

export function CustomerPlatformInvoices({ orgKey }: { orgKey?: string }) {
  const { flags } = useFeatureFlags();
  return flags.platformFiscalAutomation && orgKey ? (
    <Registry key={orgKey} scope="customer" orgKey={orgKey} />
  ) : null;
}
