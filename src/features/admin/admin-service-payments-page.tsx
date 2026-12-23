import { useMemo, useState } from 'react';
import { Download, HandCoins } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ADMIN_SERVICE_PAYMENT_STATUSES, type AdminServicePayment, type AdminServicePaymentStatus } from '@/api/admin-service-payments.api';
import { PageHeader } from '@/components/layout/page-header';
import { defineList } from '@/components/shared/list-view/define-list';
import { parseDateRange } from '@/components/shared/list-view/list-state';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getProblemMessage } from '@/lib/api-errors';
import { addDays, romeWallTimeToUtc, todayInRome } from '@/lib/stay-dates';
import { useAdminServicePaymentCounts, useAdminServicePayments, useExportServicePayments } from '@/queries/use-admin-service-payments';
import { PaymentStatusPill, ServicePaymentPanel, ServicePaymentPanelFooter, ServicePaymentPanelStatus } from './components/service-payment-panel';
import { PAYMENT_GROUPS, paymentSplit, shortRequestId, type PaymentGroup } from './lib/service-payment';

const PAGE_SIZE = 20;
const GROUPS = Object.keys(PAYMENT_GROUPS) as PaymentGroup[];

function ExportMonthDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const thisMonth = todayInRome().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const exportMonth = useExportServicePayments();
  const valid = /^\d{4}-\d{2}$/.test(month) && month <= thisMonth;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-testid="service-payments-export-dialog">
        <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault();
          if (!valid) return;
          exportMonth.mutate(month, {
            onSuccess: onClose,
            onError: (error) => toast.error(getProblemMessage(error, t) ?? t('admin.servicePayments.export.error')),
          });
        }}>
          <DialogHeader>
            <DialogTitle>{t('admin.servicePayments.export.title')}</DialogTitle>
            <DialogDescription>{t('admin.servicePayments.export.description')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="service-payments-month">{t('admin.servicePayments.export.month')}</Label>
            <Input id="service-payments-month" type="month" required max={thisMonth} value={month} onChange={(event) => setMonth(event.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t('admin.servicePayments.refund.cancel')}</Button>
            <Button type="submit" variant="ink" loading={exportMonth.isPending} disabled={!valid || exportMonth.isPending}>{t('admin.servicePayments.export.submit')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AdminServicePaymentsPage() {
  const { t, i18n } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [exporting, setExporting] = useState(false);

  const list = useMemo(() => {
    const money = (payment: AdminServicePayment, cents: number) => formatMoney(cents, i18n.language, payment.currency);
    const request = (payment: AdminServicePayment) => t('admin.servicePayments.request', { id: shortRequestId(payment.serviceRequestId) });
    const amount = (id: string, of: (payment: AdminServicePayment) => number) => ({
      id, label: t(`admin.servicePayments.table.${id}`), default: true, align: 'end' as const,
      render: (payment: AdminServicePayment) => <span className="whitespace-nowrap tabular-nums">{money(payment, of(payment))}</span>,
    });
    return defineList<AdminServicePayment>({
      key: 'admin-service-payments',
      title: t('admin.servicePayments.title'),
      rowKey: (payment) => payment.id,
      rowLabel: (payment) => `${request(payment)} · ${payment.supplierName}`,
      cardsUntil: 'lg',
      singleRow: true,
      wideDefaultColumns: true,
      csv: false,
      chips: GROUPS.map((id) => ({ id, label: t(`admin.servicePayments.group.${id}`) })),
      filters: [
        {
          type: 'select', id: 'status', label: t('admin.servicePayments.table.status'),
          options: ADMIN_SERVICE_PAYMENT_STATUSES.map((value) => ({ value, label: t(`admin.servicePayments.status.${value}`) })),
        },
        {
          type: 'select', id: 'supplier', label: t('admin.servicePayments.supplier'),
          options: (rows) => [...new Map(rows.map((payment) => [payment.supplierOrgId, payment.supplierName] as const))].map(([value, label]) => ({ value, label })),
        },
        {
          type: 'select', id: 'late', label: t('admin.servicePayments.late.label'),
          options: [{ value: 'true', label: t('admin.servicePayments.late.yes') }, { value: 'false', label: t('admin.servicePayments.late.no') }],
        },
        { type: 'date', id: 'created', label: t('admin.servicePayments.created') },
      ],
      columns: [
        {
          id: 'request', label: t('admin.servicePayments.table.request'), rowHeader: true, always: true, priority: 1,
          render: (payment, { open }) => (
            <span className="[overflow-wrap:anywhere]">
              {open(payment.supplierName)}
              <span className="block text-xs font-normal text-muted-foreground">{[request(payment), payment.payerName].filter(Boolean).join(' · ')}</span>
            </span>
          ),
        },
        { id: 'status', label: t('admin.servicePayments.table.status'), default: true, cardStatus: true, render: (payment) => <PaymentStatusPill payment={payment} /> },
        amount('paid', (payment) => paymentSplit(payment).paid),
        amount('refunded', (payment) => paymentSplit(payment).refunded),
        amount('supplier', (payment) => paymentSplit(payment).supplier),
        amount('casazen', (payment) => paymentSplit(payment).casazen),
        {
          id: 'paymentId', label: t('admin.servicePayments.ids.paymentId'), default: true,
          render: (payment) => payment.stripePaymentIntentId
            ? <span className="block max-w-28 truncate font-mono text-xs 2xl:max-w-none" title={payment.stripePaymentIntentId}>{payment.stripePaymentIntentId}</span>
            : '—',
        },
      ],
      primaryAction: (payment, openDetail) => ({ label: t('admin.servicePayments.open'), variant: 'outline', onSelect: openDetail, testId: `service-payment-open-${payment.id}` }),
      card: (payment) => {
        const split = paymentSplit(payment);
        return {
          title: payment.supplierName,
          sub: [request(payment), payment.payerName, split.refunded > 0 ? t('admin.servicePayments.returned', { amount: money(payment, split.refunded) }) : null].filter(Boolean).join(' · '),
          status: <span className="font-semibold tabular-nums">{money(payment, payment.amountCents)}</span>,
          foot: <PaymentStatusPill payment={payment} />,
        };
      },
      detail: {
        eyebrow: (payment) => t('admin.servicePayments.eyebrow', { id: shortRequestId(payment.serviceRequestId) }),
        title: (payment) => t('admin.servicePayments.panelTitle', { name: payment.supplierName }),
        description: (payment) => [request(payment), payment.payerName].filter(Boolean).join(' · '),
        status: (payment) => <ServicePaymentPanelStatus row={payment} />,
        render: (payment) => <ServicePaymentPanel key={payment.id} id={payment.id} />,
        footer: (payment) => <ServicePaymentPanelFooter key={payment.id} row={payment} />,
      },
      countLabel: (count) => t('admin.servicePayments.count', { count }),
      empty: { icon: HandCoins, title: t('admin.servicePayments.empty'), description: t('admin.servicePayments.emptyDescription') },
      noResults: { title: t('admin.servicePayments.noResults') },
    });
  }, [t, i18n.language]);

  const { state } = useListState(list);
  const group = PAYMENT_GROUPS[state.chip as PaymentGroup] ?? null;
  const status = state.filters.status as AdminServicePaymentStatus | undefined;
  const range = parseDateRange(state.filters.created ?? '');
  const query = useAdminServicePayments(status ? (!group || group.includes(status) ? [status] : []) : group, {
    supplierOrgId: state.filters.supplier,
    late: state.filters.late ? state.filters.late === 'true' : undefined,
    from: range.from ? romeWallTimeToUtc(range.from, '00:00') : undefined,
    to: range.to ? romeWallTimeToUtc(addDays(range.to, 1), '00:00') : undefined,
    page: state.page,
    pageSize: PAGE_SIZE,
  });
  const counts = useAdminServicePaymentCounts(PAYMENT_GROUPS);

  return (
    <div className="space-y-6" data-testid="admin-service-payments-page">
      <PageHeader title={isPhone ? t('admin.servicePayments.title') : t('admin.suppliers.title')} description={t('admin.servicePayments.description')}
        crumbs={[{ label: t('admin.suppliers.title'), to: '/app/admin/suppliers' }, { label: t('admin.servicePayments.title') }]} />
      <ListView
        list={list}
        mode="server"
        rows={query.data?.items ?? []}
        totalCount={query.data?.totalCount}
        pageSize={PAGE_SIZE}
        chipCounts={counts}
        isLoading={query.isLoading}
        isRefreshing={query.isPlaceholderData}
        isError={query.isError}
        error={query.error}
        errorTitle={t('admin.servicePayments.loadError')}
        onRetry={() => void query.refetch()}
        testId="admin-service-payments"
      />
      <Button variant="outline" size="sm" className="max-md:w-full" onClick={() => setExporting(true)} data-testid="service-payments-export">
        <Download className="size-4" aria-hidden="true" />{t('admin.servicePayments.export.open')}
      </Button>
      {exporting ? <ExportMonthDialog onClose={() => setExporting(false)} /> : null}
    </div>
  );
}
