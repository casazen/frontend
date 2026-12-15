import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { fiscalDelegationApi, type SupplierFiscalDocument } from '@/api/fiscal-delegation.api';
import { PlainSection } from '@/components/shared/calm';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { StatePill } from '@/features/fiscal/documents/document-state-badge';
import { formatDocumentAmount, sdiStateOf } from '@/features/fiscal/documents/document-model';
import { supplierInvoicesApi } from '@/api/supplier-invoices.api';
import type { SupplierDraftTarget } from './supplier-draft-dialog';
import { workspaceSdiKey } from '@/queries/use-workspace-sdi';
import { delegationKey, supplierDocumentsKey } from '@/queries/use-fiscal-delegation';
import { getProblemMessage } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { CustomerCorrection } from './customer-correction';

function DocumentState({ doc }: { doc: SupplierFiscalDocument }) {
  const { t } = useTranslation();
  if (doc.status === 'manual') return <Badge variant="outline">{t('eInvoice.manualDocument')}</Badge>;
  if (doc.status === 'blocked') return <Badge variant="warning">{t('eInvoice.blocked')}</Badge>;
  if (doc.status === 'preserved') return <Badge variant="success">{t('eInvoice.preserved')}</Badge>;
  const sdiStatus = doc.status === 'pending' ? 'to_send' : doc.status;
  return <StatePill state={sdiStateOf({ sdiStatus, sdiErrorCode: doc.errorCode ?? null })} testId="supplier-sdi-state" />;
}

interface Props {
  canSubmit: boolean;
  free?: boolean;
  requestId?: string;
  emptyMessage?: string;
  onEdit?: (target: SupplierDraftTarget) => void;
}

function DocumentRow({ doc, canSubmit, refresh, free, onEdit }: Props & { doc: SupplierFiscalDocument; refresh: () => void }) {
  const { t, i18n } = useTranslation();
  const [confirm, setConfirm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const creditable = free && doc.kind === 'invoice' && !doc.creditForId && ['delivered', 'preserved'].includes(doc.status);
  const refused = doc.status === 'rejected' || doc.status === 'blocked';
  const issued = formatRomeDateTime(doc.issuedAt, i18n.language, { dateStyle: 'medium' });

  async function act(action: 'retry' | 'download') {
    if (busy || (action === 'retry' && (!canSubmit || free))) return;
    setBusy(true);
    setProblem(null);
    try {
      if (action === 'download') await fiscalDelegationApi.downloadXml(doc.id);
      else {
        await fiscalDelegationApi.retry(doc.id);
        refresh();
      }
    } catch (failure) {
      setProblem(getProblemMessage(failure, t) ?? t('eInvoice.actionError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="space-y-3 py-4 text-sm [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 break-words">
          <h3 className="font-semibold">{t(doc.kind === 'credit' ? 'eInvoice.credit' : 'eInvoice.invoice')} {doc.number}</h3>
          {doc.customer && <p>{doc.customer}</p>}
          <p>{issued} · {formatDocumentAmount(doc.amountCents / 100, 'EUR', i18n.language)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {doc.sandbox && <Badge variant="warning">{t('admin.draft.test')}</Badge>}
          <DocumentState doc={doc} />
        </div>
      </div>
      {doc.status === 'manual' && <p>{t('eInvoice.manualHint')}</p>}
      {doc.status === 'delivered' && <p>{t('eInvoice.awaitingReceipt')}</p>}
      {doc.status === 'preserved' && doc.preservationReceipt && (
        <p className="break-all">{t('eInvoice.receipt', { receipt: doc.preservationReceipt })}</p>
      )}
      {refused && (
        <Alert variant="warning">
          {doc.errorCode && <p className="break-words font-medium">{t('eInvoice.reason', { code: doc.errorCode })}</p>}
          {canSubmit && t('eInvoice.correctHint')}
        </Alert>
      )}
      <div className="flex flex-wrap gap-2 [&_button]:h-auto [&_button]:min-h-11 [&_button]:whitespace-normal">
        {(doc.canDownloadXml || doc.status === 'manual' || free) &&
          <Button variant="outline" loading={busy} onClick={() => void act('download')}>{t('eInvoice.xml')}</Button>}
        {canSubmit && refused && free && doc.canCorrect && onEdit &&
          <Button onClick={() => onEdit({ correction: doc })}>{t('supplierInvoices.correct')}</Button>}
        {canSubmit && creditable && onEdit &&
          <Button variant="outline" onClick={() => onEdit({ credit: doc })}>{t('supplierInvoices.credit')}</Button>}
        {canSubmit && refused && !free && <>
          {doc.canCorrectCustomer && doc.requestId && (
            <Button variant="outline" disabled={busy} onClick={() => setEditing(true)}>{t('eInvoice.correctCustomer')}</Button>
          )}
          <Button disabled={busy || editing} onClick={() => setConfirm(true)}>{t('eInvoice.retry')}</Button>
        </>}
      </div>
      {canSubmit && refused && !free && (
        <>
          {editing && doc.canCorrectCustomer && <CustomerCorrection doc={doc} onClose={() => setEditing(false)} />}
          <ConfirmationDialog open={confirm} onOpenChange={setConfirm} title={t('eInvoice.retry')}
            description={t('eInvoice.retryHint', { number: doc.number ?? '' })} confirmLabel={t('eInvoice.retry')}
            isLoading={busy} onConfirm={() => act('retry')} />
        </>
      )}
      {problem && <Alert variant="danger">{problem}</Alert>}
    </li>
  );
}

export function SupplierDocuments({ canSubmit, free = false, onEdit, requestId, emptyMessage }: Props) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const client = useQueryClient();
  const query = useQuery({
    queryKey: [...supplierDocumentsKey, free ? 'free' : 'services', page, requestId],
    queryFn: () => free ? supplierInvoicesApi.list(page) : requestId ? fiscalDelegationApi.documents(page, requestId) : fiscalDelegationApi.documents(page),
    refetchOnMount: 'always',
    refetchInterval: (read) => read.state.data?.items.some(d => ['pending', 'submitted'].includes(d.status)) ? 30_000 : false,
    gcTime: 0,
    retry: false,
  });
  const documents = query.data?.items;
  const visible = requestId && Array.isArray(documents) ? documents.filter(doc => doc.requestId === requestId) : documents;
  const refresh = () => {
    if (requestId) void client.invalidateQueries({ queryKey: ['supplier', 'inbox', 'item', requestId] });
    void client.invalidateQueries({ queryKey: supplierDocumentsKey });
    void client.invalidateQueries({ queryKey: workspaceSdiKey(true) });
    void client.invalidateQueries({ queryKey: delegationKey(true) });
  };
  const hasNext = query.data?.hasNext;
  return (
    <PlainSection title={t(requestId ? 'eInvoice.tab' : 'eInvoice.documents')} actionLabel={t('eInvoice.refresh')} onAction={refresh}>
      {query.isPending ? <SkeletonLine lines={3} label={t('eInvoice.documents')} />
        : query.isError || !Array.isArray(visible) ? <ErrorState title={t('eInvoice.loadError')} error={query.error} onRetry={refresh} />
        : visible.length === 0 ? <p className="text-sm">{emptyMessage ?? t('eInvoice.empty')}</p>
        : (
          <ul className="divide-y divide-border" aria-busy={query.isFetching}>
            {visible.map(doc => <DocumentRow key={doc.id} doc={doc} canSubmit={canSubmit} free={free} onEdit={onEdit} refresh={refresh} />)}
          </ul>
        )}
      {(page > 1 || hasNext) && (
        <div className="flex flex-wrap justify-between gap-3">
          <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>{t('eInvoice.previous')}</Button>
          <Button size="sm" variant="outline" disabled={!hasNext} onClick={() => setPage(page + 1)}>{t('eInvoice.next')}</Button>
        </div>
      )}
    </PlainSection>
  );
}

export function SupplierXmlArchive() {
  const { t } = useTranslation();
  const [history, setHistory] = useState(false);
  return (
    <div className="space-y-4">
      <SupplierDocuments canSubmit={false} />
      <details className="rounded-xl border bg-card px-4" onToggle={event => setHistory(event.currentTarget.open)}>
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">{t('supplierInvoices.archive')}</summary>
        {history && <div className="pb-4"><SupplierDocuments canSubmit={false} free /></div>}
      </details>
    </div>
  );
}
