import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, FileMinus2, FilePenLine, RefreshCw, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PlatformInvoice } from '@/api/admin-billing.api';
import type { PlatformBill } from '@/api/platform-fiscal.api';
import { PlatformIssuanceApi as api } from '@/api/platform-issuance.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getProblemMessage, isTransientRequestError } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { canPrepare } from '../lib/platform-invoice';
import { PlatformDraftDialog } from './platform-draft-dialog';
import { PlatformInvoiceStorage } from './platform-invoice-storage';

const timelineDate = { dateStyle: 'medium', timeStyle: 'short' } as const;

type Task = 'refresh' | 'retry';

function OutcomeDownload({ id }: { id: string }) {
  const { t } = useTranslation();
  const file = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: () => api.receipt(id),
    onSuccess: (blob) => saveBlobAs(blob, `esito-${id}.json`),
  });
  return (
    <div>
      <Button variant="outline" loading={file.isPending} onClick={() => file.mutate()}>
        <Download className="size-4" aria-hidden />{t('admin.billing.outcome.download')}
      </Button>
      {file.isError && <p role="alert" className="mt-1 text-danger-foreground">{t('admin.billing.outcome.error')}</p>}
    </div>
  );
}

export function PlatformIssuanceActions({ invoice }: { invoice: PlatformBill | PlatformInvoice }) {
  const { t, i18n } = useTranslation();
  const cache = useQueryClient();
  const [dialog, setDialog] = useState<'edit' | 'credit' | 'retry' | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const { id, dispatchState, approvedSandbox, hasReceipt, sdiPreservedAt, sdiPreservationReceipt } = invoice;
  const status = 'sdiStatus' in invoice ? invoice.sdiStatus : invoice.status;
  const number = 'fiscalNumber' in invoice ? invoice.fiscalNumber : invoice.number;
  const uncertain = dispatchState === 'uncertain';
  const submitted = status === 'submitted';
  const delivered = status === 'delivered';
  const canRetry = !canPrepare(invoice) && approvedSandbox != null && status === 'failed' && dispatchState === 'failed';
  const issued = delivered && (dispatchState === 'delivered' || dispatchState === 'non_delivery');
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

  return (
    <div className="space-y-3">
      {approvedSandbox && <Alert>{t('admin.billing.channel.testHint')}</Alert>}
      {uncertain ? (
        <Alert variant="warning">{t('admin.billing.outcome.uncertain')}</Alert>
      ) : dispatchState === 'non_delivery' ? (
        <Alert variant="warning">{t(approvedSandbox ? 'admin.billing.outcome.testDelivery' : 'admin.billing.outcome.notDelivered')}</Alert>
      ) : submitted ? (
        <Alert>{t('admin.billing.awaitingReceipt')}</Alert>
      ) : status === 'rejected' ? (
        <Alert variant="danger">{t('admin.billing.outcome.rejected')}</Alert>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {canPrepare(invoice) && (
          <Button onClick={() => setDialog('edit')}>
            <FilePenLine className="size-4" aria-hidden />
            {t(status === 'rejected' ? 'admin.billing.outcome.correct' : invoice.hasDraft ? 'admin.billing.next.resume' : 'admin.billing.next.prepare')}
          </Button>
        )}
        {(uncertain || (submitted && approvedSandbox != null)) && (
          <Button loading={action.isPending} onClick={() => action.mutate('refresh')}>
            <RefreshCw className="size-4" aria-hidden />
            {t(uncertain ? 'admin.billing.outcome.reconcile' : 'admin.billing.checkReceipt')}
          </Button>
        )}
        {canRetry && (
          <Button variant="outline" onClick={() => { action.reset(); setDialog('retry'); }}>
            <RotateCw className="size-4" aria-hidden />
            {t(approvedSandbox ? 'admin.billing.outcome.retryTest' : 'admin.billing.retry')}
          </Button>
        )}
        {hasReceipt && <OutcomeDownload id={id} />}
        {delivered && number && !invoice.creditForId && (
          <Button variant="outline" onClick={() => setDialog('credit')}>
            <FileMinus2 className="size-4" aria-hidden />{t('admin.billing.outcome.credit')}
          </Button>
        )}
      </div>
      {delivered && !approvedSandbox && sdiPreservationReceipt && sdiPreservedAt ? (
        <Alert variant="success" title={t('admin.billing.outcome.preserved')}>
          {sdiPreservationReceipt} · {formatRomeDateTime(sdiPreservedAt, i18n.language, timelineDate)}
        </Alert>
      ) : issued && (
        <PlatformInvoiceStorage key={id} id={id} number={number || id} approvedSandbox={approvedSandbox} />
      )}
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
          title={t(approvedSandbox ? 'admin.billing.outcome.retryTest' : 'admin.billing.retry')}
          description={t(approvedSandbox ? 'admin.billing.outcome.retryTestHint' : 'admin.billing.outcome.retryHint', { number })}
          confirmLabel={t(approvedSandbox ? 'admin.billing.outcome.retryTest' : 'admin.billing.confirmSend')}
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

export function InvoiceTimeline({ events }: { events: NonNullable<PlatformInvoice['events']> }) {
  const { t, i18n } = useTranslation();
  if (!events.length) return null;
  return (
    <section className="space-y-3 border-t pt-4">
      <h3 className="font-semibold">{t('admin.billing.events.title')}</h3>
      <ol className="space-y-2 border-l pl-4 text-sm">
        {events.map(({ action, at }, index) => (
          <li key={index} className="relative flex flex-wrap items-center justify-between gap-x-3">
            <span className="absolute -left-[1.3rem] top-1.5 size-2 rounded-full bg-primary" aria-hidden />
            {t([`admin.billing.events.${action}`, `admin.billing.outcome.storage.events.${action}`], { defaultValue: action })}
            <time dateTime={at} className="tabular-nums text-muted-foreground">
              {formatRomeDateTime(at, i18n.language, timelineDate)}
            </time>
          </li>
        ))}
      </ol>
    </section>
  );
}
