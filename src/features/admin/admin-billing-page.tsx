import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AdminBillingApi, PLATFORM_INVOICE_ORIGINS, SDI_STATUSES, type PlatformInvoice, type SdiStatus } from '@/api/admin-billing.api';
import { PlatformIssuanceApi } from '@/api/platform-issuance.api';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { Alert } from '@/components/ui/alert';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { useAdminOverview } from '@/queries/use-admin';
import type { AdminOverview } from '@/types';
import { useStaffAccess } from './use-staff-access';
import { PlatformBillingHeader } from './components/platform-billing-header';
import { PlatformChannelSummary } from './components/platform-channel-summary';
import { PlatformDraftDialog } from './components/platform-draft-dialog';
import { PlatformInvoiceDetail } from './components/platform-invoice-detail';
import { PlatformInvoiceStatus } from './components/platform-invoice-status';
import { PlatformPanelFooter } from './components/platform-panel-actions';
import { awaitingTotals, canPrepare, invoiceMoney, invoiceNumber, invoiceOrigin, invoiceStatus, invoiceStep } from './lib/platform-invoice';

const COUNT_OF: Record<SdiStatus, keyof AdminOverview> = {
  rejected: 'sdiRejected',
  failed: 'sdiFailed',
  review: 'sdiReview',
  manual_required: 'sdiManualRequired',
  pending: 'sdiPending',
  queued: 'sdiQueued',
  ready: 'sdiReady',
  submitted: 'sdiSubmitted',
  delivered: 'sdiDelivered',
  manual_issued: 'sdiManualIssued',
};

export function AdminBillingPage() {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const canManage = useStaffAccess()('/app/admin/workspaces');
  const issuing = flags.platformFiscalAutomation;
  const [draft, setDraft] = useState<{ invoiceId?: string } | null>(null);
  const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null);
  const isPhone = useMediaQuery(PHONE_QUERY);
  const overview = useAdminOverview();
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
    const reference = (row: PlatformInvoice) => row.fiscalNumber || row.stripeInvoiceNumber || row.stripeInvoiceId;
    const title = (row: PlatformInvoice) => reference(row) || kind(row);
    const caption = (row: PlatformInvoice) => row.fiscalNumber ? t('admin.billing.fiscalNumber')
      : reference(row) ? `${t('admin.billing.stripeRef')} · ${kind(row)}` : row.id.slice(0, 8);
    const registered = (row: PlatformInvoice) => formatRomeDateTime(row.createdAt, i18n.language, { dateStyle: 'medium' });
    const amount = (row: PlatformInvoice, value: number) => awaitingTotals(row)
      ? t('admin.billing.pendingTotal')
      : invoiceMoney(row, i18n.language, value);
    return defineList<PlatformInvoice>({
      key: 'platform-invoices',
      title: t('admin.billing.title'),
      rowKey: (row) => row.id,
      rowLabel: title,
      cardsUntil: 'xl',
      singleRow: true,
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
          <Link className="underline-offset-4 hover:text-primary hover:underline focus-visible:ring-2"
            to={`/app/admin/workspaces?q=${encodeURIComponent(row.orgId)}`}>
            {row.orgName}
          </Link>
        ), className: '[overflow-wrap:anywhere]' },
        { id: 'createdAt', label: t('admin.billing.date'), default: true, className: 'whitespace-nowrap', render: registered },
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
        id: 'origin', label: t('platformFiscal.kind'), type: 'select', allLabel: t('platformFiscal.allKinds'),
        options: PLATFORM_INVOICE_ORIGINS.map((origin) => ({ value: origin, label: t(`platformFiscal.${invoiceOrigin(origin)}`) })),
      }, {
        id: 'orgId', param: 'orgId', label: t('admin.billing.workspace'), type: 'select', allLabel: t('admin.users.filter.allWorkspaces'),
        options: (rows) => [...new Map(rows.map((row) => [row.orgId, row.orgName || row.orgId]))].map(([value, label]) => ({ value, label })),
      }],
      // On a phone the row opens the record, whose foot has the same action.
      primaryAction: issuing && !isPhone ? (row, openDetail) => {
        const step = invoiceStep(row);
        const edit = canPrepare(row) && row.sdiStatus !== 'rejected';
        return {
          variant: step === 'rejection' ? 'ink' : ['outcome', 'documents', 'details'].includes(step) ? 'ghost' : 'outline',
          label: t(`admin.billing.next.${step}`),
          onSelect: edit ? () => setDraft({ invoiceId: row.id }) : openDetail,
        };
      } : undefined,
      card: (row) => ({
        title: title(row),
        sub: [reference(row) ? kind(row) : null, row.orgName, formatRomeDateTime(row.createdAt, i18n.language, { day: '2-digit', month: '2-digit' }), amount(row, row.totalAmount)].filter(Boolean).join(' · '),
        status: <PlatformInvoiceStatus invoice={row} environment="trials" />,
      }),
      detail: {
        eyebrow: (row) => t('admin.billing.record', { number: title(row) }),
        title,
        status: (row) => <PlatformInvoiceStatus invoice={row} environment="always" />,
        description: (row) => [kind(row), row.orgName, t('admin.billing.registeredOn', { date: formatRomeDateTime(row.createdAt, i18n.language, { dateStyle: 'short' }) })].join(' · '),
        render: (row) => <PlatformInvoiceDetail key={row.id} invoice={row} configured={configured} footerSlot={footerSlot} />,
        footer: (_row, { close }) => <PlatformPanelFooter onClose={close} slotRef={setFooterSlot} />,
      },
      countLabel: (count) => t('admin.billing.count', { count }),
      empty: { icon: FileText, title: t('admin.billing.empty'), description: t(issuing ? 'admin.billing.createHint' : 'admin.billing.firstInvoice'),
        action: issuing ? { label: t('admin.billing.newInvoice'), onClick: () => setDraft({}) } : undefined },
      noResults: { title: t('admin.billing.empty'), description: t('admin.billing.noResults') },
    });
  }, [configured, issuing, t, i18n.language, canManage, isPhone, footerSlot]);

  const { state } = useListState(list);
  const query = {
    page: state.page,
    pageSize: 20,
    orgId: state.filters.orgId || undefined,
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
  // The totals are of the whole register: next to a narrowed list they would not be its numbers.
  const narrowed = Boolean(query.search || query.orgId || query.taxReview || query.origin);
  const totals = narrowed ? undefined : overview.data;
  const chipCounts = totals && {
    all: totals.totalInvoices,
    ...Object.fromEntries(SDI_STATUSES.map((status) => [status, totals[COUNT_OF[status]]])),
  };
  const channelNotice = issuing ? (
    <PlatformChannelSummary setup={channel.data} error={channel.isError} />
  ) : provider.isError ? (
    <Alert variant="warning">{t('admin.billing.configError')}</Alert>
  ) : configured ? (
    <p className="text-sm text-muted-foreground">{t('admin.billing.provider', { name: provider.data?.providerName })}</p>
  ) : provider.data ? (
    <Alert>{t('admin.billing.noProvider')}</Alert>
  ) : null;

  return (
    <div className="space-y-4">
      <PlatformBillingHeader
        phoneActions
        orgId={query.orgId}
        refreshing={invoices.isRefetching || provider.isRefetching}
        onRefresh={() => {
          void invoices.refetch();
          void overview.refetch();
          if (!issuing) void provider.refetch();
        }}
      />
      {isPhone ? channelNotice : null}
      {issuing && draft && <PlatformDraftDialog invoiceId={draft.invoiceId} onClose={() => setDraft(null)} />}
      <ListView
        list={list}
        mode="server"
        rows={data?.items ?? []}
        totalCount={data?.totalCount}
        pageSize={query.pageSize}
        chipCounts={chipCounts}
        notice={isPhone ? undefined : channelNotice}
        isLoading={invoices.isLoading}
        isError={invoices.isError}
        error={invoices.error}
        errorTitle={t('admin.billing.loadError')}
        onRetry={() => void invoices.refetch()}
      />
    </div>
  );
}
