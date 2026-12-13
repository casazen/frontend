import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, RefreshCw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AdminBillingApi, SDI_STATUSES, type PlatformInvoice } from '@/api/admin-billing.api';
import { PageHeader } from '@/components/layout/page-header';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { PlatformInvoiceDetail } from './components/platform-invoice-detail';
import { PlatformInvoiceStatus } from './components/platform-invoice-status';
import { awaitingTotals, invoiceMoney, invoiceNumber } from './lib/platform-invoice';

export function AdminBillingPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { flags } = useFeatureFlags();
  const provider = useQuery({
    queryKey: ['admin', 'sdi-config'],
    queryFn: AdminBillingApi.configuration,
  });
  const configured = provider.data?.configured === true && !provider.isError;
  const list = useMemo(() => {
    const kind = (row: PlatformInvoice) => t(row.automationKind === 'commission' ? 'platformFiscal.commission' : 'platformFiscal.subscription');
    const amount = (row: PlatformInvoice, value: number) => awaitingTotals(row)
      ? t('admin.billing.pendingTotal')
      : invoiceMoney(row, i18n.language, value);
    return defineList<PlatformInvoice>({
      key: 'platform-invoices',
      title: t('admin.billing.title'),
      rowKey: (row) => row.id,
      rowLabel: invoiceNumber,
      cardsUntil: 'xl',
      columns: [
        {
          id: 'invoice', label: t('admin.billing.invoice'), always: true, rowHeader: true, csv: invoiceNumber,
          render: (row, cell) => (
            <>
              {cell.open(invoiceNumber(row))}
              <span className="block text-xs font-normal text-muted-foreground">{kind(row)}</span>
            </>
          ),
        },
        { id: 'kind', label: t('platformFiscal.kind'), render: kind },
        {
          id: 'fiscalDate', label: t('admin.billing.fiscalDate'),
          render: (row) => row.fiscalDate ? formatStayDate(row.fiscalDate, i18n.language, { dateStyle: 'medium' }) : '—',
        },
        { id: 'workspace', label: t('admin.billing.workspace'), default: true, render: (row) => row.orgName, className: '[overflow-wrap:anywhere]' },
        { id: 'createdAt', label: t('admin.billing.date'), default: true, render: (row) => formatRomeDateTime(row.createdAt, i18n.language, { dateStyle: 'medium' }) },
        { id: 'net', label: t('admin.billing.net'), align: 'end', render: (row) => amount(row, row.amountExVat) },
        { id: 'vat', label: t('admin.billing.vat'), align: 'end', render: (row) => amount(row, row.vatAmount) },
        {
          id: 'total', label: t('admin.billing.total'), align: 'end', default: true,
          className: 'whitespace-nowrap font-semibold text-foreground',
          render: (row) => amount(row, row.totalAmount),
        },
        {
          id: 'sdi', label: t('admin.billing.sdiStatus'), always: true,
          render: (row) => <PlatformInvoiceStatus invoice={row} />,
          csv: (row) => t(`admin.billing.status.${row.sdiStatus}`) + (row.taxReviewReason ? ' · ' + t('admin.billing.taxReview') : ''),
        },
      ],
      search: { label: t('admin.billing.search'), placeholder: t('admin.billing.search') },
      chips: [
        { id: 'all', label: t('admin.billing.all') },
        ...SDI_STATUSES.map((status) => ({ id: status, label: t(`admin.billing.status.${status}`) })),
      ],
      filters: [{
        id: 'taxReview', label: t('admin.billing.taxReview'), type: 'select',
        options: [{ value: 'true', label: t('admin.billing.onlyReview') }],
      }],
      card: (row) => ({
        title: invoiceNumber(row),
        sub: [row.orgName, kind(row)].join(' · '),
        status: <strong className="text-sm tabular-nums">{amount(row, row.totalAmount)}</strong>,
        meta: [{ text: formatRomeDateTime(row.createdAt, i18n.language, { dateStyle: 'medium' }) }, { text: <PlatformInvoiceStatus invoice={row} /> }],
      }),
      detail: {
        title: (row) => t('admin.billing.detail', { number: invoiceNumber(row) }),
        description: (row) => [kind(row), formatRomeDateTime(row.createdAt, i18n.language, { dateStyle: 'medium' })].join(' · '),
        render: (row) => <PlatformInvoiceDetail key={row.id} invoice={row} configured={configured} />,
      },
      countLabel: (count) => t('admin.billing.count', { count }),
      empty: { icon: FileText, title: t('admin.billing.empty'), description: t('admin.billing.firstInvoice') },
    });
  }, [configured, t, i18n.language]);

  const { state } = useListState(list);
  const query = {
    page: state.page,
    pageSize: 20,
    orgId: params.get('orgId') || undefined,
    search: state.q.trim() || undefined,
    sdiStatus: SDI_STATUSES.find((status) => status === state.chip),
    taxReview: state.filters.taxReview === 'true' || undefined,
  };
  const invoices = useQuery({
    queryKey: ['admin', 'platform-invoices', query],
    queryFn: ({ signal }) => AdminBillingApi.list(query, signal),
    gcTime: 0,
    refetchInterval: flags.platformFiscalAutomation ? 15_000 : false,
  });
  const { data } = invoices;
  function clearWorkspace() {
    const next = new URLSearchParams(params);
    next.delete('orgId');
    next.delete('page');
    setParams(next);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('admin.billing.title')}
        description={t('admin.billing.description')}
        action={
          <>
            {flags.platformFiscalAutomation && (
              <Button asChild variant="soft">
                <Link to="/app/admin/platform-invoices">{t('admin.billing.openRegister')}</Link>
              </Button>
            )}
            <Button
              variant="outline"
              loading={provider.isRefetching}
              onClick={() => { void invoices.refetch(); void provider.refetch(); }}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              {t('admin.billing.refresh')}
            </Button>
          </>
        }
      />
      {provider.isError ? (
        <Alert variant="warning">{t('admin.billing.configError')}</Alert>
      ) : configured ? (
        <p className="text-sm text-muted-foreground">{t('admin.billing.provider', { name: provider.data?.providerName })}</p>
      ) : provider.data ? (
        <Alert>{t('admin.billing.noProvider')}</Alert>
      ) : null}
      {query.orgId && (
        <Button variant="secondary" size="sm" className="max-w-full" onClick={clearWorkspace}>
          <span className="truncate">{data?.items[0]?.orgName || t('admin.billing.workspaceFilter')}</span>
          <X aria-hidden="true" className="size-4 shrink-0" />
          <span className="sr-only">{t('admin.billing.removeWorkspace')}</span>
        </Button>
      )}
      <ListView
        list={list}
        mode="server"
        rows={data?.items ?? []}
        totalCount={data?.totalCount}
        pageSize={query.pageSize}
        isLoading={invoices.isLoading}
        isError={invoices.isError}
        error={invoices.error}
        errorTitle={t('admin.billing.loadError')}
        onRetry={() => void invoices.refetch()}
        className="[&_nav]:flex-wrap"
      />
    </div>
  );
}
