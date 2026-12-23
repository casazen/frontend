import { createElement, useMemo, useState } from 'react';
import { Ban, History, RotateCcw, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { Monogram } from '@/components/shared/monogram';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Badge } from '@/components/ui/badge';
import { categoryIcon } from '@/features/marketplace/lib/category-icons';
import { getProblemMessage } from '@/lib/api-errors';
import { getServiceCategoryLabel, getSupplierStatusLabel } from '@/lib/i18n-labels';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAdminSuppliers, useReactivateSupplier, useSuspendSupplier } from '@/queries/supplier/use-admin';
import { ADMIN_SUPPLIER_STATUSES, type AdminSupplier, type AdminSupplierStatus } from '@/types/admin-suppliers';
import { ConfirmAdminActionDialog } from './confirm-admin-action-dialog';
import { SupplierAuditDialog } from './supplier-audit-dialog';
import { SuspendSupplierDialog } from './suspend-supplier-dialog';

const PAGE_SIZE = 20;
const DATE_ONLY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

const asStatus = (value: string | undefined): AdminSupplierStatus | undefined => ADMIN_SUPPLIER_STATUSES.find((status) => status === value);

export function AdminSuppliersList() {
  const { t, i18n } = useTranslation();
  const [suspending, setSuspending] = useState<AdminSupplier | null>(null);
  const [reactivating, setReactivating] = useState<AdminSupplier | null>(null);
  const [history, setHistory] = useState<AdminSupplier | null>(null);
  const suspend = useSuspendSupplier();
  const reactivate = useReactivateSupplier();
  const onActionError = (error: unknown) => toast.error(getProblemMessage(error, t) ?? t('admin.suppliers.toast.error'));

  const list = useMemo(() => {
    const date = (value: string) => formatRomeDateTime(value, i18n.language, DATE_ONLY);
    return defineList<AdminSupplier>({
      key: 'admin-suppliers',
      title: t('admin.suppliers.title'),
      rowKey: (supplier) => supplier.orgId,
      rowLabel: (supplier) => supplier.legalName,
      search: { label: t('admin.suppliers.searchPlaceholder'), placeholder: t('admin.suppliers.searchPlaceholder') },
      cardsUntil: 'lg',
      singleRow: true,
      inlineMenu: true,
      csv: false,
      filters: [
        {
          type: 'select', id: 'status', label: t('admin.suppliers.filter.status'), allLabel: t('admin.suppliers.filter.allStatuses'),
          options: ADMIN_SUPPLIER_STATUSES.map((value) => ({ value, label: getSupplierStatusLabel(value, t) })),
        },
      ],
      columns: [
        {
          id: 'name', label: t('admin.suppliers.table.name'), rowHeader: true, always: true, priority: 1,
          render: (supplier) => (
            <span className="[overflow-wrap:anywhere]">
              <span className="font-semibold">{supplier.legalName}</span>
              <span className="block text-xs font-normal text-muted-foreground">
                {supplier.status === 'Suspended' && supplier.suspendedAt
                  ? t('admin.suppliers.table.suspendedOn', { date: date(supplier.suspendedAt) })
                  : t('admin.suppliers.table.registeredOn', { date: date(supplier.createdAt) })}
              </span>
            </span>
          ),
        },
        {
          id: 'contact', label: t('admin.suppliers.table.contact'), default: true, priority: 3,
          render: (supplier) => (
            <span className="[overflow-wrap:anywhere]">
              {supplier.email || '—'}
              <span className="block text-xs text-muted-foreground">{supplier.phone || '—'}</span>
            </span>
          ),
        },
        {
          id: 'categories', label: t('admin.suppliers.table.categories'), default: true, priority: 4,
          render: (supplier) => (
            <>
              <span className="flex flex-wrap gap-1">
                {supplier.categories.length === 0 ? '—' : supplier.categories.map((category) => (
                  <Badge key={category} variant="outline" className="gap-1 rounded-full bg-muted font-semibold">
                    {createElement(categoryIcon(category), { className: 'size-3 shrink-0', 'aria-hidden': true })}
                    {getServiceCategoryLabel(category, t)}
                  </Badge>
                ))}
              </span>
              {supplier.comuni.length > 0 && <span className="mt-1 block text-xs text-muted-foreground">{supplier.comuni.join(', ')}</span>}
            </>
          ),
        },
        {
          id: 'status', label: t('admin.suppliers.table.status'), default: true, cardStatus: true,
          render: (supplier) => (
            <>
              <StatusBadge kind="supplier" status={supplier.status} />
              {supplier.status === 'Suspended' && supplier.suspensionReason && (
                <span className="mt-1 block max-w-56 text-xs text-muted-foreground [overflow-wrap:anywhere]" data-testid={`admin-supplier-suspension-${supplier.orgId}`}>{supplier.suspensionReason}</span>
              )}
            </>
          ),
        },
        { id: 'openRequests', label: t('admin.suppliers.table.openRequests'), default: true, align: 'end', render: (supplier) => <span className="tabular-nums">{supplier.openRequests}</span> },
      ],
      primaryAction: (supplier) => supplier.status === 'Suspended'
        ? { label: t('admin.suppliers.reactivate'), icon: RotateCcw, variant: 'ink', onSelect: () => setReactivating(supplier), testId: `admin-supplier-reactivate-${supplier.orgId}` }
        : { label: t('admin.suppliers.suspend'), icon: Ban, variant: 'outline', onSelect: () => setSuspending(supplier), testId: `admin-supplier-suspend-${supplier.orgId}` },
      menu: (supplier) => [{ label: t('admin.suppliers.history'), icon: History, onSelect: () => setHistory(supplier), testId: `admin-supplier-history-${supplier.orgId}` }],
      card: (supplier) => ({
        lead: <Monogram name={supplier.legalName} className="size-10 rounded-full bg-(--ink-600) text-xs text-white" />,
        title: supplier.legalName,
        sub: [
          supplier.email,
          ...supplier.categories.map((category) => getServiceCategoryLabel(category, t)),
          t('admin.suppliers.openRequestsShort', { count: supplier.openRequests }),
        ].filter(Boolean).join(' · '),
        status: <StatusBadge kind="supplier" status={supplier.status} />,
      }),
      countLabel: (count) => t('admin.suppliers.count', { count }),
      empty: { icon: Store, title: t('admin.suppliers.empty'), description: t('admin.suppliers.emptyDescription') },
      noResults: { title: t('admin.suppliers.emptyFiltered') },
    });
  }, [t, i18n.language]);

  const { state } = useListState(list);
  const query = useAdminSuppliers({
    search: state.q.trim() || undefined,
    status: asStatus(state.filters.status),
    page: state.page,
    pageSize: PAGE_SIZE,
  });

  return (
    <>
      <ListView
        list={list}
        mode="server"
        rows={query.data?.items ?? []}
        totalCount={query.data?.totalCount}
        pageSize={PAGE_SIZE}
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        errorTitle={t('admin.suppliers.loadError')}
        onRetry={() => void query.refetch()}
        testId="admin-suppliers"
      />
      {suspending && (
        <SuspendSupplierDialog
          supplier={suspending}
          isPending={suspend.isPending}
          onCancel={() => setSuspending(null)}
          onConfirm={(reason) => suspend.mutate({ orgId: suspending.orgId, reason }, {
            onSuccess: () => {
              toast.success(t('admin.suppliers.toast.suspended', { name: suspending.legalName }));
              setSuspending(null);
            },
            onError: onActionError,
          })}
        />
      )}
      {reactivating && (
        <ConfirmAdminActionDialog
          title={t('admin.suppliers.reactivateDialog.title', { name: reactivating.legalName })}
          description={t('admin.suppliers.reactivateDialog.description')}
          confirmLabel={t('admin.suppliers.reactivate')}
          isPending={reactivate.isPending}
          onCancel={() => setReactivating(null)}
          onConfirm={() => reactivate.mutate(reactivating.orgId, {
            onSuccess: () => {
              toast.success(t('admin.suppliers.toast.reactivated', { name: reactivating.legalName }));
              setReactivating(null);
            },
            onError: onActionError,
          })}
        />
      )}
      {history && <SupplierAuditDialog supplier={history} onClose={() => setHistory(null)} />}
    </>
  );
}
