import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { AlertTriangle, CheckCircle2, Hourglass, Scale, Sparkles, Undo2, type LucideIcon } from 'lucide-react';
import { ADMIN_SERVICE_DISPUTE_VIEWS, type AdminServiceDispute, type AdminServiceDisputeStatus, type AdminServiceDisputeView } from '@/api/admin-service-disputes.api';
import { PageHeader } from '@/components/layout/page-header';
import { FilterPill, FilterRow } from '@/components/shared/filter-row';
import { Monogram } from '@/components/shared/monogram';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { isFeatureEnabled } from '@/config/feature-flags';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { formatRomeDateTime } from '@/lib/stay-dates';
import {
  useAdminServiceDispute,
  useAdminServiceDisputeCounts,
  useAdminServiceDisputes,
  useResolveAdminServiceDispute,
  useServiceDisputeAiSettings,
} from '@/queries/use-admin-service-disputes';
import { ServiceDisputeAiSettingsPanel } from './components/service-dispute-ai-settings';
import { ConfidenceMeter, ServiceDisputeDetail } from './components/service-dispute-detail';
import { aiProposalText, disputeReasonText, payerText } from './lib/service-dispute-text';
import { isOpenServiceDispute } from '@/types/service-dispute';
import { noPropertyLabel } from '@/features/service-requests/lib/place';

const PAGE_SIZE = 20;

const STATUS_ICON: Record<AdminServiceDisputeStatus, LucideIcon> = {
  AwaitingSupplier: Hourglass,
  AwaitingDecision: Scale,
  ResolvedForCustomer: CheckCircle2,
  ResolvedForSupplier: CheckCircle2,
  Withdrawn: Undo2,
};

const EMPTY_KEY: Record<AdminServiceDisputeView, string> = {
  to_decide: 'admin.serviceDisputes.emptyOpen',
  awaiting_supplier: 'admin.serviceDisputes.emptyAwaitingSupplier',
  ai: 'admin.serviceDisputes.emptyAi',
  all: 'admin.serviceDisputes.empty',
};

const asView = (value: string | null): AdminServiceDisputeView =>
  ADMIN_SERVICE_DISPUTE_VIEWS.includes(value as AdminServiceDisputeView) ? (value as AdminServiceDisputeView) : 'to_decide';

// Deciding for the customer gives back at most the supplier's price: CasaZen keeps its guarantee. Deciding for the supplier releases the
// money at the next run of the funds job.
export function AdminServiceDisputesPage() {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const withAi = isFeatureEnabled(flags, 'serviceDisputeAiTriage');
  const [searchParams, setSearchParams] = useSearchParams();
  const view = asView(searchParams.get('view'));
  const [pages, setPages] = useState<Record<AdminServiceDisputeView, number>>({ to_decide: 1, awaiting_supplier: 1, ai: 1, all: 1 });
  const page = pages[view];
  // The open dispute is in the address, so that a link to it can be shared with the rest of the staff.
  const selected = searchParams.get('dispute');
  const setSelected = (id: string | null) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id) next.set('dispute', id);
        else next.delete('dispute');
        return next;
      },
      { replace: id === null },
    );
  const setView = (nextView: AdminServiceDisputeView) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (nextView === 'to_decide') next.delete('view');
        else next.set('view', nextView);
        return next;
      },
      { replace: true },
    );
  const list = useAdminServiceDisputes({ view, page, pageSize: PAGE_SIZE });
  const counts = useAdminServiceDisputeCounts();
  const settings = useServiceDisputeAiSettings(withAi);
  const threshold = withAi ? (settings.data?.confidenceThresholdPercent ?? null) : null;
  const items = list.data?.items ?? [];
  const pageCount = list.data ? Math.max(1, Math.ceil(list.data.totalCount / PAGE_SIZE)) : 1;
  const setPage = (next: number) => setPages((current) => ({ ...current, [view]: next }));
  const columns = withAi ? 9 : 7;

  const awaitingTab = {
    value: 'awaiting_supplier' as const,
    label: t('admin.serviceDisputes.tabs.awaiting_supplier'),
    count: counts.data?.awaitingSupplier,
    testId: 'service-disputes-tab-awaiting_supplier',
  };
  const aiTabs = withAi ? [{ value: 'ai' as const, label: t('admin.serviceDisputes.tabs.ai'), count: counts.data?.ai, testId: 'service-disputes-tab-ai' }] : [];
  const tabs = [
    { value: 'to_decide' as const, label: t('admin.serviceDisputes.tabs.to_decide'), count: counts.data?.toDecide, testId: 'service-disputes-tab-to_decide' },
    ...(flags.staffConsole ? [...aiTabs, awaitingTab] : [awaitingTab, ...aiTabs]),
    { value: 'all' as const, label: t('admin.serviceDisputes.tabs.all'), testId: 'service-disputes-tab-all' },
  ];
  // In the console of the mockup the disputes are a tab of «Fornitori»: the page keeps the head of the section and the AI settings follow the list.
  const sectionHead = flags.staffConsole;

  return (
    <div className="space-y-6">
      {sectionHead
        ? <PageHeader title={t('admin.suppliers.title')} description={t('admin.suppliers.description')} />
        : <PageHeader title={t('admin.serviceDisputes.title')} description={t('admin.serviceDisputes.description')} />}

      {withAi && !sectionHead ? <ServiceDisputeAiSettingsPanel /> : null}

      <FilterRow
        label={t('admin.serviceDisputes.filter.label')}
        pills={tabs.map(({ value, label, testId, ...tab }) => (
          <FilterPill key={value} aria-pressed={view === value} count={'count' in tab ? tab.count : undefined} onClick={() => setView(value)} data-testid={testId}>
            {label}
          </FilterPill>
        ))}
      />
      <div data-testid="service-disputes-panel">
        <Card>
          <CardContent className="pt-6">
            {list.isPending ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : list.isError || !list.data ? (
              <div className="space-y-3 py-8 text-center">
                <p role="alert" className="text-destructive">
                  {t('admin.serviceDisputes.loadError')}
                </p>
                <Button variant="outline" size="sm" onClick={() => void list.refetch()}>
                  {t('admin.serviceDisputes.retry')}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm max-lg:block" data-testid="service-disputes-table">
                    <thead className="max-lg:sr-only">
                      <tr className="border-b text-left text-muted-foreground">
                        <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.serviceDisputes.table.openedAt')}</th>
                        <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.serviceDisputes.table.supplier')}</th>
                        <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.serviceDisputes.table.request')}</th>
                        <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.serviceDisputes.table.reason')}</th>
                        <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.serviceDisputes.table.status')}</th>
                        {withAi ? <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.serviceDisputes.table.aiProposal')}</th> : null}
                        {withAi ? <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.serviceDisputes.table.confidence')}</th> : null}
                        <th scope="col" className="pb-2 pr-4 text-right font-medium">{t('admin.serviceDisputes.table.refundable')}</th>
                        <th scope="col" className="pb-2 font-medium">
                          <span className="sr-only">{t('admin.serviceDisputes.table.actions')}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="max-lg:block">
                      {items.map((dispute) => {
                        const money = (cents: number) => formatMoney(cents, i18n.language, dispute.currency);
                        return (
                        <tr key={dispute.id} className="border-b last:border-0 max-lg:grid max-lg:grid-cols-2 max-lg:items-center max-lg:gap-x-3 max-lg:py-3" data-testid="service-disputes-row" data-status={dispute.status}>
                          <td className="py-3 pr-4 tabular-nums max-lg:col-span-2 max-lg:py-1 max-lg:text-xs">{formatRomeDateTime(dispute.openedAt, i18n.language)}</td>
                          <td className="py-3 pr-4 font-medium max-lg:col-span-2 max-lg:row-start-1 max-lg:py-1">
                            <span className="flex items-center gap-2">
                              <Monogram name={dispute.supplierName} className="size-8 rounded-lg text-xs" />
                              <span className="min-w-0 break-words">
                                {dispute.supplierName}
                                {dispute.openedBy === 'system' ? <span className="block text-xs font-normal text-muted-foreground">{t('admin.serviceDisputes.openedByCasaZen')}</span> : null}
                              </span>
                            </span>
                          </td>
                          <td className="py-3 pr-4 max-lg:col-span-2 max-lg:py-1" data-testid="service-disputes-request">
                            <span className="block break-words">{disputePlace(dispute, t) || '—'}</span>
                            <span className="block text-xs text-muted-foreground">{payerText(dispute, t)}</span>
                          </td>
                          <td className="py-3 pr-4 max-lg:col-span-2 max-lg:py-1">{disputeReasonText(dispute, t)}</td>
                          <td className="py-3 pr-4 max-lg:col-span-2 max-lg:py-1">
                            <DisputeStatus dispute={dispute} withAi={withAi} />
                            {dispute.status === 'AwaitingDecision' && dispute.decisionDueAt && (
                              <span className="block text-xs text-muted-foreground">
                                {t('admin.staff.deadline')} · {formatRomeDateTime(dispute.decisionDueAt, i18n.language)}
                              </span>
                            )}
                          </td>
                          {withAi ? (
                            <td className="py-3 pr-4 max-lg:py-1" data-testid="service-disputes-ai-proposal">
                              <span className="block text-xs text-muted-foreground lg:hidden">{t('admin.serviceDisputes.table.aiProposal')}</span>
                              <AiProposalCell dispute={dispute} money={money} />
                            </td>
                          ) : null}
                          {withAi ? (
                            <td className="py-3 pr-4 max-lg:py-1">
                              <span className="block text-xs text-muted-foreground lg:hidden">{t('admin.serviceDisputes.table.confidence')}</span>
                              {dispute.ai?.confidence !== null && dispute.ai?.confidence !== undefined ? <ConfidenceMeter confidence={dispute.ai.confidence} threshold={threshold} /> : <span className="text-muted-foreground">—</span>}
                            </td>
                          ) : null}
                          <td className="py-3 pr-4 text-right tabular-nums max-lg:text-left">
                            <span className="block text-xs text-muted-foreground lg:hidden">{t('admin.serviceDisputes.table.refundable')}</span>
                            {money(dispute.refundableCents)}
                          </td>
                          <td className="py-3 text-right">
                            <Button variant="outline" size="sm" className="min-h-11 lg:min-h-9" onClick={() => setSelected(dispute.id)} data-testid="service-disputes-open">
                              {t(isOpenServiceDispute(dispute.status) ? 'admin.serviceDisputes.open' : 'admin.serviceDisputes.view')}
                            </Button>
                          </td>
                        </tr>
                        );
                      })}
                      {items.length === 0 ? (
                        <tr>
                          <td colSpan={columns} className="py-8 text-center text-muted-foreground">
                            {t(EMPTY_KEY[view])}
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
                {pageCount > 1 ? (
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                      {t('admin.serviceDisputes.previous')}
                    </Button>
                    <span className="text-sm text-muted-foreground" aria-live="polite">
                      {t('admin.serviceDisputes.page', { page, pages: pageCount })}
                    </span>
                    <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>
                      {t('admin.serviceDisputes.next')}
                    </Button>
                  </div>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {withAi && sectionHead ? <ServiceDisputeAiSettingsPanel /> : null}

      {selected ? <DisputeDialog id={selected} withAi={withAi} threshold={threshold} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}

function AiProposalCell({ dispute, money }: { dispute: AdminServiceDispute; money: (cents: number) => string }) {
  const { t, i18n } = useTranslation();
  if (dispute.ai) return <>{aiProposalText(dispute.ai, dispute, t, money)}</>;
  if (dispute.status === 'AwaitingSupplier') {
    return <span className="text-muted-foreground">{t('admin.serviceDisputes.ai.afterReply', { time: formatRomeDateTime(dispute.supplierReplyDueAt, i18n.language, { hour: '2-digit', minute: '2-digit' }) })}</span>;
  }
  return <span className="text-muted-foreground">—</span>;
}

function DisputeStatus({ dispute, withAi }: { dispute: AdminServiceDispute; withAi: boolean }) {
  const { t } = useTranslation();
  const byAi = withAi && dispute.ai?.decidedByAi === true && (dispute.status === 'ResolvedForCustomer' || dispute.status === 'ResolvedForSupplier');
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <StatusPill tone={dispute.status === 'AwaitingDecision' ? 'warning' : 'neutral'} icon={byAi ? Sparkles : (STATUS_ICON[dispute.status] ?? Hourglass)}>
        {t(byAi ? `admin.serviceDisputes.statusAi.${dispute.status}` : `admin.serviceDisputes.status.${dispute.status}`)}
      </StatusPill>
      {dispute.overdue ? (
        <StatusPill tone="danger" icon={AlertTriangle}>
          {t('admin.serviceDisputes.overdue')}
        </StatusPill>
      ) : null}
    </span>
  );
}

function DisputeDialog({ id, withAi, threshold, onClose }: { id: string; withAi: boolean; threshold: number | null; onClose: () => void }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const detail = useAdminServiceDispute(id);
  const resolve = useResolveAdminServiceDispute(id);

  return (
    <Dialog open onOpenChange={(open) => !open && !resolve.isPending && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl" data-testid="service-dispute-dialog">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {detail.data?.serviceName ? t('admin.serviceDisputes.detail.titleWith', { service: detail.data.serviceName }) : t('admin.serviceDisputes.detail.title')}
            {detail.data ? <DisputeStatus dispute={detail.data} withAi={withAi} /> : null}
          </DialogTitle>
          <DialogDescription>
            {detail.data
              ? [t('admin.serviceDisputes.detail.supplierLine', { supplier: detail.data.supplierName }), disputePlace(detail.data, t), payerText(detail.data, t)].filter(Boolean).join(' · ')
              : ''}
          </DialogDescription>
        </DialogHeader>
        {detail.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : detail.isError || !detail.data ? (
          <p role="alert" className="text-destructive">
            {t('admin.serviceDisputes.loadError')}
          </p>
        ) : (
          <ServiceDisputeDetail
            dispute={detail.data}
            busy={resolve.isPending}
            withEvidence={isFeatureEnabled(flags, 'serviceDisputeEvidence')}
            withAi={withAi}
            threshold={threshold}
            onResolve={(body) => resolve.mutate(body)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

// A host's request without a property has no name to show: «Senza immobile» and the place the host wrote say where the job was.
function disputePlace(dispute: Pick<AdminServiceDispute, 'propertyName' | 'location' | 'payerKind'>, t: TFunction): string | null {
  const name = dispute.propertyName?.trim();
  if (name) return name;
  return dispute.payerKind === 'host' ? noPropertyLabel(dispute, t) : dispute.location?.trim() || null;
}
