import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, ChevronDown, Hourglass, Scale, Undo2, type LucideIcon } from 'lucide-react';
import type { AdminServiceDispute, AdminServiceDisputeDetail, AdminServiceDisputeOutcome, AdminServiceDisputeStatus } from '@/api/admin-service-disputes.api';
import { SupplierAuditHistory } from './components/supplier-audit-dialog';
import { PageHeader } from '@/components/layout/page-header';
import { Monogram } from '@/components/shared/monogram';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Fact, Facts } from '@/features/bookings/components/booking-facts';
import { centsToInput, formatMoney, parseEuros } from '@/features/supplier/services/lib/service-money';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAdminServiceDispute, useAdminServiceDisputes, useResolveAdminServiceDispute } from '@/queries/use-admin-service-disputes';

const PAGE_SIZE = 20;
const NOTE_MAX = 1000;
const OUTCOMES: readonly AdminServiceDisputeOutcome[] = ['for_customer', 'for_supplier'];

// The API paginates. Keep resolved history in server order and prioritise
// actionable items only within the currently displayed open page.
function decisionRank(dispute: AdminServiceDispute) {
  return dispute.status === 'AwaitingDecision' ? dispute.overdue ? 0 : 1 : 2;
}

type Filter = 'open' | 'all';

const STATUS_ICON: Record<AdminServiceDisputeStatus, LucideIcon> = {
  AwaitingSupplier: Hourglass,
  AwaitingDecision: Scale,
  ResolvedForCustomer: CheckCircle2,
  ResolvedForSupplier: CheckCircle2,
  Withdrawn: Undo2,
};

/**
 * «Contestazioni» of the staff console (decision of the product owner of 2026-12-04): the disputes the customers of the marketplace suppliers opened within a day of the
 * service, and the decision of CasaZen once the supplier has replied or its time ran out. Deciding for the customer gives back at most the supplier's price: CasaZen
 * keeps its guarantee. Deciding for the supplier releases the money at the next run of the funds job.
 */
export function AdminServiceDisputesPage() {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState<Filter>('open');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const list = useAdminServiceDisputes({ openOnly: filter === 'open', page, pageSize: PAGE_SIZE });
  const items = list.data?.items ?? [];
  const visible = filter === 'open' ? [...items].sort((a, b) => decisionRank(a) - decisionRank(b)) : items;
  const pages = list.data ? Math.max(1, Math.ceil(list.data.totalCount / PAGE_SIZE)) : 1;
  const money = (cents: number) => formatMoney(cents, i18n.language);

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.serviceDisputes.title')} description={t('admin.serviceDisputes.description')} />

      <Segmented<Filter>
        label={t('admin.serviceDisputes.filter.label')}
        value={filter}
        onValueChange={(value) => {
          setFilter(value);
          setPage(1);
        }}
        options={[
          { value: 'open', label: t('admin.serviceDisputes.filter.open'), testId: 'service-disputes-filter-open' },
          { value: 'all', label: t('admin.serviceDisputes.filter.all'), testId: 'service-disputes-filter-all' },
        ]}
      />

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
                      <th className="pb-2 pr-4 font-medium">{t('admin.serviceDisputes.table.openedAt')}</th>
                      <th className="pb-2 pr-4 font-medium">{t('admin.serviceDisputes.table.supplier')}</th>
                      <th className="pb-2 pr-4 font-medium">{t('admin.serviceDisputes.table.reason')}</th>
                      <th className="pb-2 pr-4 font-medium">{t('admin.serviceDisputes.table.status')}</th>
                      <th className="pb-2 pr-4 text-right font-medium">{t('admin.serviceDisputes.table.refundable')}</th>
                      <th className="pb-2 font-medium">
                        <span className="sr-only">{t('admin.serviceDisputes.table.actions')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="max-lg:block">
                    {visible.map((dispute) => (
                      <tr key={dispute.id} className="border-b last:border-0 max-lg:grid max-lg:grid-cols-2 max-lg:items-center max-lg:py-3" data-testid="service-disputes-row" data-status={dispute.status}>
                        <td className="py-3 pr-4 tabular-nums max-lg:col-span-2 max-lg:py-1 max-lg:text-xs">{formatRomeDateTime(dispute.openedAt, i18n.language)}</td>
                        <td className="py-3 pr-4 font-medium max-lg:col-span-2 max-lg:row-start-1 max-lg:py-1">
                          <span className="flex items-center gap-2">
                            <Monogram name={dispute.supplierName} className="size-8 rounded-lg text-xs" />
                            <span className="min-w-0 break-words">{dispute.supplierName}</span>
                          </span>
                        </td>
                        <td className="py-3 pr-4 max-lg:col-span-2 max-lg:py-1">
                          <DisputeReason dispute={dispute} />
                        </td>
                        <td className="py-3 pr-4 max-lg:col-span-2 max-lg:py-1">
                          <DisputeStatus dispute={dispute} />
                          {dispute.status === 'AwaitingDecision' && dispute.decisionDueAt && (
                            <span className="block text-xs text-muted-foreground">{t('admin.staff.deadline')} · {formatRomeDateTime(dispute.decisionDueAt, i18n.language)}</span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums max-lg:text-left">
                          <span className="block text-xs text-muted-foreground lg:hidden">{t('admin.serviceDisputes.table.refundable')}</span>
                          {money(dispute.refundableCents)}
                        </td>
                        <td className="py-3 text-right">
                          <Button variant="outline" size="sm" onClick={() => setSelected(dispute.id)} data-testid="service-disputes-open">
                            {t('admin.serviceDisputes.open')}
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {list.data.items.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-muted-foreground">
                          {t(filter === 'open' ? 'admin.serviceDisputes.emptyOpen' : 'admin.serviceDisputes.empty')}
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              {pages > 1 ? (
                <div className="flex items-center justify-end gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                    {t('admin.serviceDisputes.previous')}
                  </Button>
                  <span className="text-sm text-muted-foreground" aria-live="polite">
                    {t('admin.serviceDisputes.page', { page, pages })}
                  </span>
                  <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                    {t('admin.serviceDisputes.next')}
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>

      {selected ? <DisputeDialog id={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}

function DisputeReason({ dispute }: { dispute: AdminServiceDispute }) {
  const { t } = useTranslation();
  if (dispute.openedBy === 'system') return <>{t(dispute.noShow ? 'admin.serviceDisputes.noShow' : 'admin.serviceDisputes.openedByCasaZen')}</>;
  return <>{t(`supplierSite.request.dispute.reasons.${dispute.reason}`)}</>;
}

function DisputeStatus({ dispute }: { dispute: AdminServiceDispute }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <StatusPill tone={dispute.status === 'AwaitingDecision' ? 'warning' : 'neutral'} icon={STATUS_ICON[dispute.status] ?? Hourglass}>
        {t(`admin.serviceDisputes.status.${dispute.status}`)}
      </StatusPill>
      {dispute.overdue ? (
        <StatusPill tone="danger" icon={AlertTriangle}>
          {t('admin.serviceDisputes.overdue')}
        </StatusPill>
      ) : null}
    </span>
  );
}

function DisputeDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const detail = useAdminServiceDispute(id);
  const resolve = useResolveAdminServiceDispute(id);

  return (
    <Dialog open onOpenChange={(open) => !open && !resolve.isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" data-testid="service-dispute-dialog">
        <DialogHeader>
          <DialogTitle>{detail.data?.serviceName || t('admin.serviceDisputes.detail.title')}</DialogTitle>
          <DialogDescription>{detail.data?.supplierName ?? ''}</DialogDescription>
        </DialogHeader>
        {detail.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : detail.isError || !detail.data ? (
          <p role="alert" className="text-destructive">
            {t('admin.serviceDisputes.loadError')}
          </p>
        ) : (
          <DisputeDetail dispute={detail.data} busy={resolve.isPending} onResolve={(body) => resolve.mutate(body)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface DisputeDetailProps {
  dispute: AdminServiceDisputeDetail;
  busy: boolean;
  onResolve: (body: { outcome: AdminServiceDisputeOutcome; refundCents: number | null; note: string | null }) => void;
}

function DisputeDetail({ dispute, busy, onResolve }: DisputeDetailProps) {
  const { t, i18n } = useTranslation();
  const money = (cents: number) => formatMoney(cents, i18n.language);
  const [historyOpen, setHistoryOpen] = useState(false);
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language);

  return (
    <div className="space-y-4 text-sm" data-testid="service-dispute-detail" data-status={dispute.status}>
      <div className="flex flex-wrap items-center gap-2">
        <DisputeStatus dispute={dispute} />
        <span className="text-muted-foreground">
          <DisputeReason dispute={dispute} />
        </span>
      </div>
      <Facts>
        <Fact label={t('admin.serviceDisputes.detail.paid')}>{money(dispute.amountCents)}</Fact>
        <Fact label={t('admin.serviceDisputes.detail.supplierPrice')}>{money(dispute.netCents)}</Fact>
        {dispute.guaranteed ? <Fact label={t('admin.serviceDisputes.detail.guarantee')}>{money(dispute.commissionCents)}</Fact> : null}
        {dispute.refundedCents > 0 ? <Fact label={t('admin.serviceDisputes.detail.refunded')}>{money(dispute.refundedCents)}</Fact> : null}
        <Fact label={t('admin.serviceDisputes.detail.refundable')}>{money(dispute.refundableCents)}</Fact>
        <Fact label={t('admin.serviceDisputes.detail.openedAt')}>{when(dispute.openedAt)}</Fact>
        {dispute.scheduledEndUtc ? <Fact label={t('admin.serviceDisputes.detail.serviceEnd')}>{when(dispute.scheduledEndUtc)}</Fact> : null}
        {dispute.decisionDueAt ? <Fact label={t('admin.serviceDisputes.detail.decisionDue')}>{when(dispute.decisionDueAt)}</Fact> : null}
      </Facts>

      {dispute.supplierOrgId && (
        <div className="border-y">
          <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-medium hover:underline"
            aria-expanded={historyOpen} onClick={() => setHistoryOpen(!historyOpen)}>
            {t('admin.suppliers.audit.title', { name: dispute.supplierName })}
            <ChevronDown className={historyOpen ? "size-4 rotate-180" : "size-4"} aria-hidden />
          </button>
          {historyOpen && (
            <div className="max-h-60 overflow-y-auto py-3">
              <SupplierAuditHistory orgId={dispute.supplierOrgId} />
            </div>
          )}
        </div>
      )}
      <Words title={t('admin.serviceDisputes.detail.customerText')} text={dispute.customerText} testId="service-dispute-customer-text" />
      <Words
        title={t('admin.serviceDisputes.detail.supplierReply')}
        text={dispute.supplierReply}
        empty={dispute.status === 'AwaitingSupplier' ? t('admin.serviceDisputes.detail.supplierHasTime', { when: when(dispute.supplierReplyDueAt) }) : t('admin.serviceDisputes.detail.noReply')}
        testId="service-dispute-supplier-reply"
      />
      {dispute.adminNote ? <Words title={t('admin.serviceDisputes.detail.adminNote')} text={dispute.adminNote} testId="service-dispute-admin-note" /> : null}

      {dispute.status === 'AwaitingDecision' ? (
        <ResolveForm key={dispute.id} dispute={dispute} busy={busy} onResolve={onResolve} />
      ) : dispute.status === 'ResolvedForCustomer' && dispute.decidedRefundCents ? (
        <p data-testid="service-dispute-outcome">
          {t(dispute.settled ? 'admin.serviceDisputes.detail.refundDone' : 'admin.serviceDisputes.detail.refundPending', { amount: money(dispute.decidedRefundCents) })}
        </p>
      ) : null}
    </div>
  );
}

function Words({ title, text, empty, testId }: { title: string; text: string | null; empty?: string; testId: string }) {
  return (
    <div className="space-y-1" data-testid={testId}>
      <p className="font-medium">{title}</p>
      <p className="whitespace-pre-wrap break-words text-muted-foreground">{text?.trim() ? text : (empty ?? '—')}</p>
    </div>
  );
}

function ResolveForm({ dispute, busy, onResolve }: DisputeDetailProps) {
  const { t, i18n } = useTranslation();
  const amountId = useId();
  const noteId = useId();
  const separator = i18n.language.startsWith('en') ? '.' : ',';
  const [outcome, setOutcome] = useState<AdminServiceDisputeOutcome | null>(null);
  const [amount, setAmount] = useState(centsToInput(dispute.refundableCents, separator));
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const parsed = parseEuros(amount);
  const amountProblem =
    outcome !== 'for_customer'
      ? null
      : parsed.cents === null || parsed.cents < 1
        ? 'invalid'
        : parsed.cents > dispute.refundableCents
          ? 'tooMuch'
          : null;
  const trimmedNote = note.trim();
  const noteTooLong = trimmedNote.length > NOTE_MAX;

  const submit = () => {
    setTried(true);
    if (outcome === null || amountProblem || noteTooLong) return;
    onResolve({ outcome, refundCents: outcome === 'for_customer' ? parsed.cents : null, note: trimmedNote || null });
  };

  return (
    <div className="space-y-3 rounded-xl border border-border p-3" data-testid="service-dispute-resolve">
      <fieldset className="space-y-2">
        <legend className="mb-1 font-medium">{t('admin.serviceDisputes.resolve.legend')}</legend>
        {OUTCOMES.map((value) => (
          <label key={value} className="flex items-start gap-2">
            <input
              type="radio"
              name={`dispute-outcome-${dispute.id}`}
              value={value}
              checked={outcome === value}
              onChange={() => setOutcome(value)}
              className="mt-1"
              data-testid={`service-dispute-outcome-${value}`}
            />
            <span>
              <span className="font-medium">{t(`admin.serviceDisputes.resolve.${value}.label`)}</span>
              <span className="block text-muted-foreground">{t(`admin.serviceDisputes.resolve.${value}.hint`)}</span>
            </span>
          </label>
        ))}
        {tried && outcome === null ? (
          <p role="alert" className="text-destructive">
            {t('admin.serviceDisputes.resolve.outcomeRequired')}
          </p>
        ) : null}
      </fieldset>

      {outcome === 'for_customer' ? (
        <div className="space-y-1">
          <label htmlFor={amountId} className="font-medium">
            {t('admin.serviceDisputes.resolve.amount')}
          </label>
          <Input id={amountId} inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className="max-w-40" data-testid="service-dispute-amount" />
          <p className="text-xs text-muted-foreground">
            {t(dispute.guaranteed && dispute.refundableCents + dispute.refundedCents <= dispute.netCents ? 'admin.serviceDisputes.resolve.amountHintGuarantee' : 'admin.serviceDisputes.resolve.amountHint', {
              max: formatMoney(dispute.refundableCents, i18n.language),
            })}
          </p>
          {tried && amountProblem ? (
            <p role="alert" className="text-destructive">
              {t(`admin.serviceDisputes.resolve.amountProblem.${amountProblem}`, { max: formatMoney(dispute.refundableCents, i18n.language) })}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-1">
        <label htmlFor={noteId} className="font-medium">
          {t('admin.serviceDisputes.resolve.note')}
        </label>
        <Textarea id={noteId} rows={3} maxLength={NOTE_MAX + 200} value={note} onChange={(event) => setNote(event.target.value)} data-testid="service-dispute-note" />
        <p className="text-xs text-muted-foreground">{t('admin.serviceDisputes.resolve.noteHint')}</p>
        {tried && noteTooLong ? (
          <p role="alert" className="text-destructive">
            {t('admin.serviceDisputes.resolve.noteTooLong')}
          </p>
        ) : null}
      </div>

      <Button onClick={submit} disabled={busy} data-testid="service-dispute-send">
        {t('admin.serviceDisputes.resolve.send')}
      </Button>
    </div>
  );
}
