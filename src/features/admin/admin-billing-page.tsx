import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FilePenLine, FileText, Plus, RefreshCw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AdminBillingApi, PLATFORM_INVOICE_ORIGINS, SDI_STATUSES, type PlatformInvoice } from '@/api/admin-billing.api';
import { PlatformIssuanceApi } from '@/api/platform-issuance.api';
import { PageHeader } from '@/components/layout/page-header';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { useStaffAccess } from './use-staff-access';
import { PlatformEnvironmentPill } from './components/platform-environment-pill';
import { PlatformChannelSummary } from './components/platform-channel-summary';
import { PlatformDraftDialog } from './components/platform-draft-dialog';
import { PlatformInvoiceDetail } from './components/platform-invoice-detail';
import { PlatformInvoiceStatus } from './components/platform-invoice-status';
import { awaitingTotals, canPrepare, invoiceMoney, invoiceNumber, invoiceOrigin, invoiceStatus, invoiceStep } from './lib/platform-invoice';

export function AdminBillingPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { flags } = useFeatureFlags();
  const canManage = useStaffAccess()('/app/admin/workspaces');
  const issuing = flags.platformFiscalAutomation;
  const [draft, setDraft] = useState<{ invoiceId?: string; orgId?: string } | null>(null);
  const channel = useQuery({
    queryKey: ['platform-issuance', 'settings'],
    queryFn: PlatformIssuanceApi.setup,
    enabled: issuing,
    gcTime: 0,
  });
  const provider = useQuery({
    queryKey: ['admin', 'sdi-config'],
    queryFn: AdminBillingApi.configuration,
    enabled: !issuing,
  });
  const configured = provider.data?.configured === true && !provider.isError;
  const list = useMemo(() => {
    const kind = (row: PlatformInvoice) => t(`platformFiscal.${invoiceOrigin(row.origin, row.automationKind)}`);
    const caption = (row: PlatformInvoice) => [
      kind(row),
      row.fiscalNumber ? t('admin.billing.fiscalNumber') : row.stripeInvoiceNumber || row.stripeInvoiceId ? t('admin.billing.stripeRef') : '',
    ].filter(Boolean).join(' · ');
    const title = (row: PlatformInvoice) => row.fiscalNumber || row.stripeInvoiceNumber || row.stripeInvoiceId || row.id.slice(0, 8);
    const amount = (row: PlatformInvoice, value: number) => awaitingTotals(row)
      ? t('admin.billing.pendingTotal')
      : invoiceMoney(row, i18n.language, value);
    return defineList<PlatformInvoice>({
      key: 'platform-invoices',
      title: t('admin.billing.title'),
      rowKey: (row) => row.id,
      rowLabel: title,
      cardsUntil: 'xl',
      columns: [
        {
          id: 'invoice', label: t('admin.billing.invoice'), always: true, rowHeader: true, csv: invoiceNumber,
          render: (row, cell) => (
            <>
              {cell.open(title(row))}
              <span className="block text-xs font-normal text-muted-foreground">{caption(row)}</span>
            </>
          ),
        },
        { id: 'stripe', label: t('admin.billing.stripeRef'), render: (row) => row.stripeInvoiceNumber || row.stripeInvoiceId || '—' },
        { id: 'number', label: t('admin.billing.fiscalNumber'), render: (row) => row.fiscalNumber || '—' },
        { id: 'kind', label: t('platformFiscal.kind'), render: kind },
        {
          id: 'fiscalDate', label: t('admin.billing.fiscalDate'),
          render: (row) => row.fiscalDate ? formatStayDate(row.fiscalDate, i18n.language, { dateStyle: 'medium' }) : '—',
        },
        { id: 'workspace', label: t('admin.billing.workspace'), default: true, render: (row) => !canManage ? row.orgName : (
          <Link className="text-primary underline-offset-4 hover:underline focus-visible:ring-2"
            to={`/app/admin/workspaces?q=${encodeURIComponent(row.orgId)}`}>
            {row.orgName}<span className="block text-xs text-foreground/70">{row.orgId?.slice(0, 8)}</span>
          </Link>
        ), className: '[overflow-wrap:anywhere]' },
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
          csv: (row) => t(`admin.billing.status.${invoiceStatus(row)}`) + (row.approvedSandbox ? ' · ' + t('admin.billing.testMode') : '') + (row.taxReviewReason ? ' · ' + t('admin.billing.taxReview') : ''),
        },
      ],
      search: { label: t('admin.billing.search'), placeholder: t('admin.billing.search') },
      chips: [
        { id: 'all', label: t('admin.billing.all') },
        ...SDI_STATUSES.map((status) => ({
          id: status, label: issuing && status === 'review' ? t('admin.billing.draftFilter') : t(`admin.billing.status.${status}`),
        })),
      ],
      filters: [{
        id: 'taxReview', label: t('admin.billing.taxReview'), type: 'select',
        options: [{ value: 'true', label: t('admin.billing.onlyReview') }],
      }, {
        id: 'origin', label: t('platformFiscal.kind'), type: 'select',
        options: PLATFORM_INVOICE_ORIGINS.map((origin) => ({ value: origin, label: t(`platformFiscal.${invoiceOrigin(origin)}`) })),
      }],
      primaryAction: issuing ? (row, openDetail) => {
        const edit = canPrepare(row) && row.sdiStatus !== 'rejected';
        return {
          icon: edit ? FilePenLine : ArrowRight,
          variant: edit ? 'soft' : 'outline',
          label: t(`admin.billing.next.${invoiceStep(row)}`),
          onSelect: edit ? () => setDraft({ invoiceId: row.id }) : openDetail,
        };
      } : undefined,
      card: (row) => ({
        title: title(row),
        sub: [row.orgName, caption(row)].join(' · '),
        status: <strong className="text-sm tabular-nums">{amount(row, row.totalAmount)}</strong>,
        meta: [{ text: formatRomeDateTime(row.createdAt, i18n.language, { dateStyle: 'medium' }) }, { text: <PlatformInvoiceStatus invoice={row} /> }],
      }),
      detail: {
        title: (row) => t(issuing ? 'admin.billing.record' : 'admin.billing.detail', { number: title(row) }),
        description: (row) => [caption(row), formatRomeDateTime(row.createdAt, i18n.language, { dateStyle: 'medium' })].join(' · '),
        render: (row) => <PlatformInvoiceDetail key={row.id} invoice={row} configured={configured} />,
      },
      countLabel: (count) => t('admin.billing.count', { count }),
      empty: { icon: FileText, title: t('admin.billing.empty'), description: t(issuing ? 'admin.billing.createHint' : 'admin.billing.firstInvoice') },
    });
  }, [configured, issuing, t, i18n.language, canManage]);

  const { state } = useListState(list);
  const query = {
    page: state.page,
    pageSize: 20,
    orgId: params.get('orgId') || undefined,
    search: state.q.trim() || undefined,
    sdiStatus: SDI_STATUSES.find((status) => status === state.chip),
    taxReview: state.filters.taxReview === 'true' || undefined,
    origin: PLATFORM_INVOICE_ORIGINS.find((origin) => origin === state.filters.origin),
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
        status={issuing && channel.data ? <PlatformEnvironmentPill sandbox={channel.data.sandbox} /> : undefined}
        action={
          <>
            <Button
              variant="outline"
              loading={invoices.isRefetching || (issuing ? channel.isRefetching : provider.isRefetching)}
              onClick={() => { void invoices.refetch(); void (issuing ? channel : provider).refetch(); }}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              {t('admin.billing.refresh')}
            </Button>
            {issuing && (
              <Button onClick={() => setDraft({ orgId: query.orgId })}>
                <Plus className="size-4" aria-hidden />{t('admin.billing.newInvoice')}
              </Button>
            )}
          </>
        }
      />
      {issuing ? (
        <PlatformChannelSummary setup={channel.data} error={channel.isError} />
      ) : provider.isError ? (
        <Alert variant="warning">{t('admin.billing.configError')}</Alert>
      ) : configured ? (
        <p className="text-sm text-muted-foreground">{t('admin.billing.provider', { name: provider.data?.providerName })}</p>
      ) : provider.data ? (
        <Alert>{t('admin.billing.noProvider')}</Alert>
      ) : null}
      {issuing && draft && <PlatformDraftDialog {...draft} onClose={() => setDraft(null)} />}
      {query.orgId && (
        <Button variant="secondary" size="sm" className="max-w-full" onClick={clearWorkspace}>
          <span className="truncate">{data?.items.find(row => row.orgId === query.orgId)?.orgName || query.orgId}</span>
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
