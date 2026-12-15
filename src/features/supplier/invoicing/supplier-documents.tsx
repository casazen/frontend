import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import { supplierDocumentsKey, useFiscalDelegation } from '@/queries/use-fiscal-delegation';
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

function DocumentRow({ doc, canRetry, refresh }: { doc: SupplierFiscalDocument; canRetry: boolean; refresh: () => void }) {
  const { t, i18n } = useTranslation();
  const [confirm, setConfirm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const refused = doc.status === 'rejected' || doc.status === 'blocked';
  const issued = formatRomeDateTime(doc.issuedAt, i18n.language, { dateStyle: 'medium' });

  async function act(action: 'retry' | 'download') {
    if (busy) return;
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
    <li className="space-y-3 py-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 break-words">
          <h3 className="font-semibold">{t(doc.kind === 'credit' ? 'eInvoice.credit' : 'eInvoice.invoice')} {doc.number}</h3>
          <p>{issued} · {formatDocumentAmount(doc.amountCents / 100, 'EUR', i18n.language)}</p>
        </div>
        <DocumentState doc={doc} />
      </div>
      {(doc.status === 'manual' || doc.canDownloadXml) && (
        <>
          <p>{t('eInvoice.manualHint')}</p>
          <Button size="sm" variant="outline" loading={busy} onClick={() => void act('download')}>{t('eInvoice.xml')}</Button>
        </>
      )}
      {doc.status === 'delivered' && <p>{t('eInvoice.awaitingReceipt')}</p>}
      {doc.status === 'preserved' && doc.preservationReceipt && (
        <p className="break-all">{t('eInvoice.receipt', { receipt: doc.preservationReceipt })}</p>
      )}
      {refused && (
        <>
          <Alert variant="warning">
            {doc.errorCode && <p className="break-words font-medium">{t('eInvoice.reason', { code: doc.errorCode })}</p>}
            {t('eInvoice.correctHint')}
          </Alert>
          <div className="flex flex-wrap gap-2">
            {doc.canCorrectCustomer && (
              <Button variant="outline" size="sm" disabled={busy} onClick={() => setEditing(true)}>{t('eInvoice.correctCustomer')}</Button>
            )}
            <Button size="sm" disabled={!canRetry || busy || editing} onClick={() => setConfirm(true)}>{t('eInvoice.retry')}</Button>
          </div>
          {!canRetry && <p>{t('eInvoice.retryNeeds')}</p>}
          {editing && doc.canCorrectCustomer && <CustomerCorrection doc={doc} onClose={() => setEditing(false)} />}
          <ConfirmationDialog open={confirm} onOpenChange={setConfirm} title={t('eInvoice.retry')}
            description={t('eInvoice.retryHint', { number: doc.number ?? '' })} confirmLabel={t('eInvoice.retry')}
            confirmDisabled={!canRetry} isLoading={busy} onConfirm={() => act('retry')} />
        </>
      )}
      {problem && <Alert variant="danger">{problem}</Alert>}
    </li>
  );
}

export function SupplierDocuments({ profileReady }: { profileReady: boolean }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const delegation = useFiscalDelegation(true);
  const query = useQuery({
    queryKey: [...supplierDocumentsKey, page],
    queryFn: () => fiscalDelegationApi.documents(page),
    refetchOnMount: 'always',
    refetchInterval: (read) => read.state.data?.items.some(d => ['pending', 'submitted', 'delivered'].includes(d.status)) ? 30_000 : false,
    gcTime: 0,
    retry: false,
  });
  const refresh = () => { void query.refetch(); };
  const canRetry = profileReady && delegation.isSuccess && delegation.data.canSubmit;
  const hasNext = query.data?.hasNext;
  return (
    <PlainSection title={t('eInvoice.documents')} actionLabel={t('eInvoice.refresh')} onAction={refresh}>
      {query.isPending ? <SkeletonLine lines={3} label={t('eInvoice.documents')} />
        : query.isError || !query.data || !Array.isArray(query.data.items) ? <ErrorState title={t('eInvoice.loadError')} error={query.error} onRetry={refresh} />
        : query.data.items.length === 0 ? <p className="text-sm">{t('eInvoice.empty')}</p>
        : (
          <ul className="divide-y divide-border" aria-busy={query.isFetching}>
            {query.data.items.map(doc => <DocumentRow key={doc.id} doc={doc} canRetry={canRetry} refresh={refresh} />)}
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
