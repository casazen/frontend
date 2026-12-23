import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, FileMinus2, FilePenLine, FlaskConical, RefreshCw, Search, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PlatformInvoice } from '@/api/admin-billing.api';
import type { PlatformBill } from '@/api/platform-fiscal.api';
import { PlatformIssuanceApi as api } from '@/api/platform-issuance.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { PanelSection } from '@/components/shared/panel-section';
import { Alert } from '@/components/ui/alert';
import { getProblemMessage, isTransientRequestError } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import { formatRomeDateTime, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { canPrepare } from '../lib/platform-invoice';
import { PlatformDraftDialog } from './platform-draft-dialog';
import { PlatformInvoiceStorage } from './platform-invoice-storage';
import { PlatformPanelActions, type PanelAction } from './platform-panel-actions';

const timelineDate = { dateStyle: 'medium', timeStyle: 'short' } as const;

type Task = 'refresh' | 'retry';

export function IssuanceNotice({ invoice }: { invoice: PlatformBill | PlatformInvoice }) {
  const { t } = useTranslation();
  const status = 'sdiStatus' in invoice ? invoice.sdiStatus : invoice.status;
  const problem = 'sdiStatus' in invoice ? invoice.sdiError : invoice.problem;
  const { dispatchState, approvedSandbox } = invoice;
  return (
    <>
      {approvedSandbox && <Alert>{t('admin.billing.channel.testHint')}</Alert>}
      {dispatchState === 'uncertain' ? (
        <Alert variant="warning">{t('admin.billing.outcome.uncertain')}</Alert>
      ) : dispatchState === 'non_delivery' ? (
        <Alert variant="warning">{t(approvedSandbox ? 'admin.billing.outcome.testDelivery' : 'admin.billing.outcome.notDelivered')}</Alert>
      ) : status === 'submitted' ? (
        <Alert>{t('admin.billing.awaitingReceipt')}</Alert>
      ) : status === 'rejected' ? (
        <Alert variant="danger" title={[t('admin.billing.rejected'), problem].filter(Boolean).join(' · ')}>{t('admin.billing.outcome.rejected')}</Alert>
      ) : null}
    </>
  );
}

interface ActionsProps {
  invoice: PlatformBill | PlatformInvoice;
  /** What the page adds to «Altre azioni». */
  extra?: readonly PanelAction[];
  footerSlot?: HTMLElement | null;
}

export function PlatformIssuanceActions({ invoice, extra = [], footerSlot }: ActionsProps) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const [dialog, setDialog] = useState<'edit' | 'credit' | 'retry' | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const { id, dispatchState, approvedSandbox, hasReceipt } = invoice;
  const status = 'sdiStatus' in invoice ? invoice.sdiStatus : invoice.status;
  const number = 'fiscalNumber' in invoice ? invoice.fiscalNumber : invoice.number;
  const uncertain = dispatchState === 'uncertain';
  const submitted = status === 'submitted';
  const delivered = status === 'delivered';
  const canRetry = !canPrepare(invoice) && approvedSandbox != null && status === 'failed' && dispatchState === 'failed';
  const receipt = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: () => api.receipt(id),
    onSuccess: (blob) => saveBlobAs(blob, `esito-${id}.json`),
  });
  const action = useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: (task: Task) => task === 'retry' ? api.retry(id) : api.refresh(id),
    onSettled: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['platform-fiscal'] }),
        cache.invalidateQueries({ queryKey: ['admin', 'platform-invoices'] }),
        cache.invalidateQueries({ queryKey: ['admin', 'overview'] }),
      ]);
    },
  });
  const blocked = action.isError && isTransientRequestError(action.error);
  const failure = action.isError && (
    <Alert variant="danger">
      {blocked ? t('admin.billing.unknownResult') : getProblemMessage(action.error, t) ?? t('platformFiscal.actionError')}
    </Alert>
  );
  const close = () => {
    setDialog(null);
    setConfirmed(false);
  };

  const main: PanelAction | undefined = canPrepare(invoice) ? {
    id: 'edit', icon: FilePenLine, onSelect: () => setDialog('edit'),
    label: t(status === 'rejected' ? 'admin.billing.outcome.correct' : invoice.hasDraft ? 'admin.billing.next.resume' : 'admin.billing.next.prepare'),
  } : uncertain || (submitted && approvedSandbox != null) ? {
    id: 'refresh', icon: uncertain ? Search : RefreshCw, pending: action.isPending, onSelect: () => action.mutate('refresh'),
    label: t(uncertain ? 'admin.billing.outcome.reconcile' : 'admin.billing.checkReceipt'),
  } : canRetry ? {
    id: 'retry', icon: approvedSandbox ? FlaskConical : Send, onSelect: () => { action.reset(); setDialog('retry'); },
    label: `${t(approvedSandbox ? 'admin.billing.outcome.retryTest' : 'admin.billing.retry')}…`,
  } : undefined;

  return (
    <div className="space-y-3">
      <PlatformPanelActions
        main={main}
        direct={hasReceipt ? [{ id: 'receipt', icon: Download, label: t('admin.billing.outcome.download'), pending: receipt.isPending, onSelect: () => receipt.mutate() }] : []}
        more={[
          ...(delivered && number && !invoice.creditForId ? [{ id: 'credit', icon: FileMinus2, label: t('admin.billing.outcome.credit'), onSelect: () => setDialog('credit') }] : []),
          ...extra,
        ]}
        footerSlot={footerSlot}
      />
      {receipt.isError && <p role="alert" className="text-sm text-danger-foreground">{t('admin.billing.outcome.error')}</p>}
      {!dialog && failure}
      {action.isSuccess && (
        <p role="status" className="text-sm text-muted-foreground">{t(`admin.billing.outcome.done.${action.variables}`)}</p>
      )}
      {(dialog === 'edit' || dialog === 'credit') && (
        <PlatformDraftDialog {...(dialog === 'credit' ? { creditForId: id } : { invoiceId: id })} onClose={close} />
      )}
      {dialog === 'retry' && (
        <ConfirmationDialog
          open
          title={t(approvedSandbox ? 'admin.billing.outcome.retryTest' : 'admin.billing.retryConfirm')}
          variant="ink"
          description={t(approvedSandbox ? 'admin.billing.outcome.retryTestHint' : 'admin.billing.outcome.retryHint', { number })}
          confirmLabel={t(approvedSandbox ? 'admin.billing.outcome.retryTest' : 'admin.billing.retryConfirm')}
          onOpenChange={open => { if (!open && !action.isPending) close(); }}
          onConfirm={() => action.mutateAsync('retry')}
          isLoading={action.isPending}
          confirmDisabled={blocked || !confirmed || !canRetry}
        >
          <label className="flex min-h-11 cursor-pointer items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
            {t('admin.billing.outcome.retryCheck')}
          </label>
          {failure}
        </ConfirmationDialog>
      )}
    </div>
  );
}

/** The document kept by law after the issue: the proof already on record, or what there is to do. */
export function InvoicePreservation({ invoice }: { invoice: PlatformBill | PlatformInvoice }) {
  const { t, i18n } = useTranslation();
  const { id, dispatchState, approvedSandbox, sdiPreservedAt, sdiPreservationReceipt } = invoice;
  const delivered = ('sdiStatus' in invoice ? invoice.sdiStatus : invoice.status) === 'delivered';
  if (!delivered) return null;
  if (!approvedSandbox && sdiPreservationReceipt && sdiPreservedAt) {
    return (
      <PanelSection title={t('admin.billing.outcome.storage.title')}>
        <Alert variant="success" title={t('admin.billing.outcome.preserved')}>
          {sdiPreservationReceipt} · {formatRomeDateTime(sdiPreservedAt, i18n.language, timelineDate)}
        </Alert>
      </PanelSection>
    );
  }
  if (dispatchState !== 'delivered' && dispatchState !== 'non_delivery') return null;
  const number = 'fiscalNumber' in invoice ? invoice.fiscalNumber : invoice.number;
  return <PlatformInvoiceStorage key={id} id={id} number={number || id} approvedSandbox={approvedSandbox} />;
}

const EVENT_DOT: Record<string, string> = {
  rejected: 'bg-danger-foreground',
  failed: 'bg-danger-foreground',
  storage_failed: 'bg-danger-foreground',
  storage_error: 'bg-danger-foreground',
  uncertain: 'bg-warning-foreground',
  non_delivery: 'bg-warning-foreground',
  storage_uncertain: 'bg-warning-foreground',
  submitted: 'bg-success-foreground',
  delivered: 'bg-success-foreground',
  preserved: 'bg-success-foreground',
  storage_stored: 'bg-success-foreground',
};

function eventTime(at: string, language: string) {
  if (todayInRome(new Date(at)) !== todayInRome()) return formatRomeDateTime(at, language, timelineDate);
  const today = new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(0, 'day');
  return `${today} ${formatRomeDateTime(at, language, { timeStyle: 'short' })}`;
}

export function InvoiceTimeline({ events, problem }: { events: NonNullable<PlatformInvoice['events']>; problem?: string | null }) {
  const { t, i18n } = useTranslation();
  if (!events.length) return null;
  // Only the last outcome is on record with its code.
  const lastRejection = events.reduce((last, event, index) =>
    event.action === 'rejected' && (last < 0 || event.at > events[last].at) ? index : last, -1);
  return (
    <PanelSection title={t('admin.billing.events.title')}>
      <ol className="space-y-2.5 text-sm">
        {events.map(({ action, at, actorName }, index) => (
          <li key={index} className="flex items-baseline gap-3">
            <span className={cn('size-2 shrink-0 self-center rounded-full', EVENT_DOT[action] ?? 'bg-(--stone-400)')} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <strong className="font-semibold">{t([`admin.billing.events.${action}`, `admin.billing.outcome.storage.events.${action}`], { defaultValue: action })}</strong>
              {index === lastRejection && problem ? ` · ${problem}` : ''}
              {actorName ? ` · ${t('admin.staff.by', { name: actorName })}` : ''}
            </span>
            <time dateTime={at} className="shrink-0 text-xs tabular-nums text-muted-foreground">{eventTime(at, i18n.language)}</time>
          </li>
        ))}
      </ol>
    </PanelSection>
  );
}
