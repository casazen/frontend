import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, FileText, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PLATFORM_INVOICE_ORIGINS } from '@/api/admin-billing.api';
import { platformFiscalApi as api, type PlatformBill } from '@/api/platform-fiscal.api';
import { PageHeader } from '@/components/layout/page-header';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ListRowBody } from '@/components/shared/list-view/list-card';
import { FilterBar } from '@/components/shared/list-view/filter-bar';
import { ListPagination } from '@/components/shared/list-view/list-pagination';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DataView } from '@/components/ui/data-view';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { PlatformBillingHeader } from '@/features/admin/components/platform-billing-header';
import { PlatformInvoiceStatus } from '@/features/admin/components/platform-invoice-status';
import { PlatformPanelFooter } from '@/features/admin/components/platform-panel-actions';
import { invoiceKind, invoiceOrigin, STATE_FILTERS, stateQuery } from '@/features/admin/lib/platform-invoice';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { formatRomeDateTime, todayInRome, utcStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useSupplierProfile } from '@/queries/supplier/use-profile';
import { billMoney } from './bill-money';
import { PilotPreview, PlatformFiscalDetail, SaveXml } from './platform-bill-detail';

const PAGE_SIZE = 25;
const NO_FILTERS = { origin: '', status: '' };

function billAmount(bill: PlatformBill) {
  return bill.commissionAmount !== null && bill.status === 'review' && !bill.total ? bill.commissionAmount : bill.total;
}

function previousMonth() {
  const [year, month] = todayInRome(new Date()).split('-').map(Number);
  return utcStayDate(new Date(Date.UTC(year, month - 2, 1))).slice(0, 7);
}

function MonthlyClose() {
  const { t, i18n } = useTranslation();
  const cache = useQueryClient();
  const [month, setMonth] = useState(previousMonth);
  const [confirming, setConfirming] = useState(false);
  const close = useMutation({
    mutationFn: () => api.closeMonth(month),
    onSettled: () => setConfirming(false),
    onSuccess: () => Promise.all([
      cache.invalidateQueries({ queryKey: ['platform-fiscal'] }),
      cache.invalidateQueries({ queryKey: ['admin', 'platform-invoices'] }),
      cache.invalidateQueries({ queryKey: ['admin', 'overview'] }),
      cache.invalidateQueries({ queryKey: ['admin', 'workspaces'] }),
    ]),
  });
  const monthName = month && new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));
  return (
    <section aria-labelledby="monthly-close-title" className="min-w-0 rounded-lg border bg-card">
      <div className="flex items-center gap-3 border-b px-5 py-3 max-md:border-0 max-md:px-4 max-md:pb-0">
        <span className="cz-icon-tile size-8 bg-primary-soft text-primary-text max-md:hidden" aria-hidden="true"><CalendarCheck className="size-4" /></span>
        <h2 id="monthly-close-title" className="text-base font-semibold">{t('platformFiscal.monthly')}</h2>
      </div>
      <div className="space-y-3 px-5 py-4 max-md:px-4 max-md:pt-2">
        <p className="text-sm">{t('platformFiscal.monthlyHint')}</p>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); setConfirming(true); }}>
          <Field label={t('platformFiscal.period')} className="w-55 max-md:w-full">
            <Input type="month" value={month} max={previousMonth()} disabled={close.isPending} required
              onChange={(event) => { setMonth(event.target.value); close.reset(); }} />
          </Field>
          <Button type="submit" variant="ink" className="max-md:w-full" loading={close.isPending} disabled={!month || close.isPending}>
            {t('platformFiscal.runClose')}
          </Button>
        </form>
        {close.data && <Alert variant="success">{t('platformFiscal.created', { count: close.data.created })}</Alert>}
        {close.isError && <Alert variant="danger">{t('platformFiscal.error')}</Alert>}
      </div>
      <ConfirmationDialog
        open={confirming}
        variant="ink"
        title={t('platformFiscal.confirmClose.title', { month: monthName })}
        description={t('platformFiscal.confirmClose.description')}
        confirmLabel={t('platformFiscal.runClose')}
        isLoading={close.isPending}
        onOpenChange={(open) => { if (!open && !close.isPending) setConfirming(false); }}
        onConfirm={async () => { await close.mutateAsync(); }}
      />
    </section>
  );
}

function RegisterFilters({ value, onApply }: { value: typeof NO_FILTERS; onApply: (next: typeof NO_FILTERS) => void }) {
  const { t } = useTranslation();
  const [next, setNext] = useState(value);
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onApply(next); }}>
      <Field label={t('platformFiscal.kind')}>
        <Select value={next.origin} onChange={(event) => setNext({ ...next, origin: event.target.value })}>
          <option value="">{t('platformFiscal.allKinds')}</option>
          {PLATFORM_INVOICE_ORIGINS.map((origin) => <option key={origin} value={origin}>{t('platformFiscal.' + invoiceOrigin(origin))}</option>)}
        </Select>
      </Field>
      <Field label={t('platformFiscal.status')}>
        <Select value={next.status} onChange={(event) => setNext({ ...next, status: event.target.value })}>
          <option value="">{t('platformFiscal.allStatuses')}</option>
          {STATE_FILTERS.map((status) => <option key={status} value={status}>{statusName(status, t)}</option>)}
        </Select>
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => onApply(NO_FILTERS)}>{t('listView.filters.clear')}</Button>
        <Button type="submit" variant="ink" size="sm">{t('listView.filters.show')}</Button>
      </div>
    </form>
  );
}

function statusName(status: string, t: (key: string) => string) {
  return status === 'review' ? t('admin.billing.draftFilter') : t('admin.billing.status.' + status);
}

function StaffRegister() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null);
  const origin = PLATFORM_INVOICE_ORIGINS.find((value) => value === filters.origin);
  const result = useQuery({
    queryKey: ['platform-fiscal', 'staff', page, filters.origin, filters.status],
    queryFn: () => api.list('staff', page, { origin, ...stateQuery(filters.status) }),
    refetchInterval: 15000,
    gcTime: 0,
    refetchOnMount: 'always',
  });
  const rows = result.data?.items ?? [];
  const at = rows.findIndex((row) => row.id === selected);
  const bill = rows[at];
  const kindOf = (row: PlatformBill) => t('platformFiscal.' + invoiceOrigin(row.source, row.kind));
  const nameOf = (row: PlatformBill) => row.number || row.origin || kindOf(row);
  const amountOf = (row: PlatformBill) => billMoney(billAmount(row), row.currency, i18n.language);
  const onlyRejected = filters.status === 'rejected' && !filters.origin;
  const filtered = Boolean(filters.origin || filters.status);
  const apply = (next: typeof NO_FILTERS) => {
    setFilters(next);
    setPage(1);
    setSelected(null);
    setFiltering(false);
  };
  const rejections = (className: string) => (
    <Button size="sm" variant={onlyRejected ? 'ink' : 'outline'} aria-pressed={onlyRejected} className={className}
      onClick={() => apply(onlyRejected ? NO_FILTERS : { origin: '', status: 'rejected' })}>
      <TriangleAlert className="size-4" aria-hidden="true" />{t('platformFiscal.rejections')}
    </Button>
  );
  const opener = (row: PlatformBill) => (
    <button type="button" onClick={() => setSelected(row.id)}
      className="max-w-full rounded-sm text-start font-semibold [overflow-wrap:anywhere] hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {nameOf(row)}
    </button>
  );

  return (
    <section aria-labelledby="register-title" className="min-w-0 rounded-lg border bg-card max-md:space-y-3 max-md:border-0 max-md:bg-transparent">
      <div className="flex items-center justify-between gap-3 border-b px-5 py-3 max-md:hidden">
        <h2 id="register-title" className="text-base font-semibold">{t('platformFiscal.register')}</h2>
        {rejections('')}
      </div>
      <div className="px-5 py-3 max-md:p-0">
        <FilterBar
          testId="register-filters"
          search={(
            <p className="min-w-0 text-sm text-muted-foreground">
              {t('platformFiscal.' + (origin ? invoiceOrigin(origin) : 'allKinds'))} · {filters.status ? statusName(filters.status, t) : t('platformFiscal.allStatuses').toLocaleLowerCase(i18n.language)}
            </p>
          )}
          filterCount={Number(Boolean(filters.origin)) + Number(Boolean(filters.status))}
          open={filtering}
          onOpenChange={setFiltering}
          panel={<RegisterFilters key={String(filtering)} value={filters} onApply={apply} />}
        />
      </div>
      {rejections('h-12 w-full md:hidden')}
      <div className="overflow-clip border-t max-md:rounded-lg max-md:border max-md:bg-card [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th[scope=row]]:py-2">
        <DataView<PlatformBill>
          label={t('platformFiscal.register')}
          bare
          rows={rows}
          rowKey={(row) => row.id}
          rowLabel={nameOf}
          onRowClick={(row) => setSelected(row.id)}
          isLoading={result.isLoading}
          isError={result.isError}
          error={result.error}
          errorTitle={t('platformFiscal.loadError')}
          onRetry={() => void result.refetch()}
          empty={{
            icon: FileText, title: t('platformFiscal.noDocuments'), description: t('platformFiscal.empty'),
            action: filtered ? { label: t('listView.clear'), onClick: () => apply(NO_FILTERS) } : undefined,
          }}
          cardClassName="p-0"
          renderCard={(row) => (
            <ListRowBody title={opener(row)} actions={null}
              content={{ title: nameOf(row), sub: [row.party, kindOf(row), amountOf(row)].join(' · '), status: <PlatformInvoiceStatus invoice={row} environment="trials" /> }} />
          )}
          columns={[
            {
              key: 'document', header: t('platformFiscal.document'), rowHeader: true, className: 'w-2/5',
              cell: (row) => <>{opener(row)}<span className="block text-xs font-normal text-muted-foreground">{row.party}</span></>,
            },
            { key: 'kind', header: t('platformFiscal.kind'), cell: kindOf },
            { key: 'status', header: t('platformFiscal.status'), cell: (row) => <PlatformInvoiceStatus invoice={row} /> },
            { key: 'total', header: t('platformFiscal.total'), align: 'end', className: 'whitespace-nowrap', cell: amountOf },
          ]}
        />
        {(result.data?.total ?? 0) > PAGE_SIZE && (
          <div className="flex border-t px-4 py-2.5 text-[13px] text-muted-foreground">
            <ListPagination page={page} pageSize={PAGE_SIZE} totalCount={result.data?.total ?? 0} total={t('platformFiscal.documents', { count: result.data?.total ?? 0 })} onPageChange={(next) => { setPage(next); setSelected(null); }} />
          </div>
        )}
      </div>
      {bill && (
        <ListPanel
          open
          nav
          eyebrow={t('platformFiscal.recordEyebrow')}
          onOpenChange={(open) => { if (!open) setSelected(null); }}
          title={nameOf(bill)}
          status={<PlatformInvoiceStatus invoice={bill} environment="always" />}
          description={[bill.party, kindOf(bill), formatRomeDateTime(bill.createdAt, i18n.language, { dateStyle: 'short' })].join(' · ')}
          onPrevious={at > 0 ? () => setSelected(rows[at - 1].id) : undefined}
          onNext={at < rows.length - 1 ? () => setSelected(rows[at + 1].id) : undefined}
          footer={<PlatformPanelFooter onClose={() => setSelected(null)} slotRef={setFooterSlot} />}
        >
          <PlatformFiscalDetail key={bill.id} id={bill.id} footerSlot={footerSlot} />
        </ListPanel>
      )}
    </section>
  );
}

export function PlatformFiscalPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const cache = useQueryClient();
  const refresh = useMutation({ mutationFn: () => cache.refetchQueries({ queryKey: ['platform-fiscal'], type: 'active' }) });
  return (
    <div className="space-y-4">
      {flags.staffConsole
        ? <PlatformBillingHeader refreshing={refresh.isPending} onRefresh={() => refresh.mutate()} />
        : <PageHeader title={t('platformFiscal.title')} description={t('platformFiscal.intro')} crumbs="auto" />}
      <MonthlyClose />
      <StaffRegister />
    </div>
  );
}

function Registry({ scope, orgKey }: { scope: 'customer' | 'supplier'; orgKey: string }) {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const result = useQuery({
    queryKey: ['platform-fiscal', scope, orgKey, page],
    queryFn: () => api.list(scope, page),
    gcTime: 0,
    refetchOnMount: 'always',
  });
  const customer = scope === 'customer';
  return (
    <section className={cn('min-w-0 border bg-card [overflow-wrap:anywhere]', customer ? 'space-y-3 rounded-lg px-4 pb-4 sm:px-5' : 'space-y-4 rounded-xl p-4 sm:p-6')}>
      <h2 className={cn('flex items-center gap-2', customer ? '-mx-4 border-b px-4 py-3.5 text-base font-semibold sm:-mx-5 sm:px-5' : 'text-xl font-semibold')}>
        <FileText aria-hidden size={20} />
        {t(scope === 'supplier' ? 'platformFiscal.supplierInvoices' : 'platformFiscal.mine')}
      </h2>
      {scope === 'supplier' && <p className="text-sm text-muted-foreground">{t('platformFiscal.supplierHint')}</p>}
      {result.isError ? (
        <p role="alert">
          {t('platformFiscal.error')}{' '}
          <Button variant="outline" onClick={() => void result.refetch()}>{t('platformFiscal.reload')}</Button>
        </p>
      ) : result.isLoading ? (
        <p>{t('platformFiscal.loading')}</p>
      ) : result.data?.items.length ? (
        <ul>
          {result.data.items.map((bill) => bill.status === 'pilot_preview' ? (
            <li key={bill.id} className="border-b py-3"><PilotPreview bill={bill} /></li>
          ) : (
            <li key={bill.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3">
              <div className="min-w-0">
                <strong>{bill.number || bill.origin || t('platformFiscal.' + invoiceKind(bill.kind))}</strong>
                <p className="break-all text-sm text-muted-foreground">
                  CasaZen · {t('platformFiscal.' + invoiceKind(bill.kind))} · {bill.issueDate || formatRomeDateTime(bill.createdAt, i18n.language, { dateStyle: 'medium' })}
                </p>
              </div>
              <span className="text-sm">{t('platformFiscal.states.' + bill.status)}</span>
              <span className="font-semibold">{billMoney(billAmount(bill), bill.currency, i18n.language)}</span>
              {bill.automated && <SaveXml scope={scope} id={bill.id} />}
            </li>
          ))}
        </ul>
      ) : (
        <p>{t('platformFiscal.empty')}</p>
      )}
      {(page > 1 || (result.data?.total ?? 0) > PAGE_SIZE) && (
        <div className="flex gap-3">
          <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>{t('platformFiscal.previous')}</Button>
          <Button variant="outline" disabled={page * PAGE_SIZE >= (result.data?.total ?? 0)} onClick={() => setPage(page + 1)}>{t('platformFiscal.next')}</Button>
        </div>
      )}
    </section>
  );
}

export function SupplierPlatformInvoices() {
  const { data: supplier } = useSupplierProfile();
  if (!supplier?.orgId) return null;
  return <Registry key={supplier.orgId} scope="supplier" orgKey={supplier.orgId} />;
}

export function CustomerPlatformInvoices({ orgKey }: { orgKey?: string }) {
  const { flags } = useFeatureFlags();
  return flags.platformFiscalAutomation && orgKey ? (
    <Registry key={orgKey} scope="customer" orgKey={orgKey} />
  ) : null;
}
