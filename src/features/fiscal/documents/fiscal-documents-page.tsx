import { isStayDate } from '@/lib/stay-dates';
import { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { ListPagination } from '@/components/shared/list-view/list-pagination';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/config/feature-flags';
import { BILLING_SETUP_PATH } from '@/features/fiscal/billing-wizard/billing-wizard-ids';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getNavChildren, getVisibleNavEntries } from '@/config/route-manifest';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import {
  useDocumentsBusy,
  useExportFiscalDocuments,
  useFiscalDocuments,
  useFiscalDocumentsContext,
  useIssueFiscalDocumentsBatch,
  useSelectDraftsOfPeriod,
} from '@/queries/use-fiscal-documents';
import type { FiscalDocumentEntry, FiscalDocumentExportFormat } from '@/types';
import type { DocumentChange } from './document-actions';
import { BatchConfirmDialog, BatchResultDialog, DocumentBatchControls, type SelectNote } from './document-batch';
import { DocumentDetailDrawer } from './document-detail-drawer';
import { DocumentFilterBar } from './document-filters';
import { FISCAL_DOCUMENTS_PATH } from './document-paths';
import { DocumentList } from './document-list';
import {
  batchOutcomeOf,
  criteriaOf,
  DOCUMENTS_PAGE_SIZE,
  documentLabelOf,
  documentLinkOf,
  documentsReadOf,
  exportBlockOf,
  hasActiveFilters,
  issuerModeOf,
  NO_FILTERS,
  periodProblemOf,
  sdiNoteVisibleFor,
  type BatchOutcome,
  type DocumentFilters,
  type DocumentIntent,
} from './document-model';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

const NO_DOCUMENTS: readonly FiscalDocumentEntry[] = [];
const NO_SELECTION: ReadonlyMap<string, FiscalDocumentEntry> = new Map();

interface BatchReport {
  outcome: BatchOutcome;
  labels: ReadonlyMap<string, string>;
}

interface ExportActionsProps {
  blocked: boolean;
  pending: boolean;
  format: FiscalDocumentExportFormat | undefined;
  onExport: (format: FiscalDocumentExportFormat) => void;
}

function ExportActions({ blocked, pending, format, onExport }: ExportActionsProps) {
  const { t } = useTranslation();

  return (
    <div role="group" aria-label={t('fiscalDocuments.list.export.label')} className="flex flex-wrap items-center gap-2" data-testid="fiscal-documents-export">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={blocked || pending}
        loading={pending && format === 'csv'}
        onClick={() => onExport('csv')}
        data-testid="fiscal-documents-export-csv"
      >
        <FileText className="size-4" aria-hidden="true" />
        {t('fiscalDocuments.list.export.csv')}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={blocked || pending}
        loading={pending && format === 'xlsx'}
        onClick={() => onExport('xlsx')}
        data-testid="fiscal-documents-export-xlsx"
      >
        <FileSpreadsheet className="size-4" aria-hidden="true" />
        {t('fiscalDocuments.list.export.xlsx')}
      </Button>
    </div>
  );
}

/**
 * The fiscal documents of the host (FIS-04, FIS-07, NF-84, NF-87, E06/F03/US04/T01): the list of the ones CasaZen issued for its direct bookings and of the ones imported from
 * the channel manager (read-only), with the state of each in simple words, the PDF and the XML to download, and the CSV and the Excel file of the filtered list. A tab of Incassi
 * next to «Regime fiscale».
 *
 * It is for who may read payments (`payment.read`, the permission of the API for the list and the files; the route asks `property.read` as well, which the setting that tells who
 * issues needs): without it nothing is asked, and a refusal of the server (403) is told in words in the page and does not send the person to the no-access page. A read that
 * failed is a failed read, with a retry, and is never an empty list; a 404 is «not found» whatever the query still holds. The address can scope the list to a booking.
 * The list is read again whenever it opens, and while a document waits for the answer of the SDI.
 *
 * A click on a row opens the detail of the document (E12/F02/US01/T01). Who may write payments, with the issuance of CasaZen on (`payment.write` and the flag `fiscalDocumentIssuance`), also has the
 * actions of the state of each document, a box on every draft and the bulk issue: «Seleziona tutte le bozze del periodo» ticks the drafts of the filters, «Emetti selezionate» asks for a confirmation
 * and then says what came of every document, never that all went well when one did not. Without either of the two nothing that changes a document is drawn.
 */
export function FiscalDocumentsPage({ administration }: { administration?: React.ReactNode } = {}) {
  const [params] = useSearchParams();
  const bookingId = params.get('bookingId') || undefined;
  // A different booking starts with its own page, open document and draft selection.
  return <FiscalDocumentsList administration={administration} key={bookingId ?? ''} bookingId={bookingId} />;
}

function OtherRegisters() {
  const { t } = useTranslation();
  const { contexts, hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canOpen = useCommercialRouteAccess();
  const { pathOf } = useMovedPagePath();
  const account = contexts.some(c => c.contextKey === 'account') || contexts.some(c => c.contextKey === 'short-rent' || c.contextKey === 'long-rent');
  const entries = [
    ...(account ? getNavChildren(pathOf('/app/account/owner-close'), hasPermission, flags, canOpen)
      .filter(e => e.path === pathOf('/app/account/owner-invoices') || e.path === pathOf('/app/account/self-billing')) : []),
    ...(contexts.some(c => c.contextKey === 'supplier') ? getVisibleNavEntries('supplier', hasPermission, flags, canOpen).filter(e => e.path === '/app/supplier/inbox') : []),
    ...(account ? getVisibleNavEntries('account', hasPermission, flags, canOpen).filter(e => e.path === '/app/account/billing') : []),
  ];
  if (!entries.length) return null;
  return <nav aria-label={t('platformFiscal.otherRegisters')} className="flex flex-wrap items-center gap-2">
    <span className="text-sm font-medium">{t('platformFiscal.otherRegisters')}</span>
    {entries.map(e => <Button key={e.path} variant="outline" size="sm" asChild><Link to={e.path}>{t(e.navKey!)}</Link></Button>)}
  </nav>;
}

function FiscalDocumentsList({ bookingId, administration }: { bookingId?: string; administration?: React.ReactNode }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags, sdiAccess } = useFeatureFlags();
  const canRead = hasPermission('short-rent', 'payment.read');
  const canSeeSetting = canRead && hasPermission('short-rent', 'property.read');
  const canChangeIssuer = hasPermission('short-rent', 'property.write');
  const canReadBookings = hasPermission('short-rent', 'booking.read');
  const canWrite = canRead && hasPermission('short-rent', 'payment.write') && isFeatureEnabled(flags, 'fiscalDocumentIssuance');
  const sdiSubmissionOn = isFeatureEnabled(flags, 'sdiSubmission');

  const [params, setParams] = useSearchParams();
  const link = documentLinkOf(params);
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const kind = params.get('kind') === 'Invoice' ? 'Invoice' : '';
  const period = from + '/' + to + '/' + kind;
  const filtersFromAddress = (): DocumentFilters => ({ ...NO_FILTERS, kind, from: isStayDate(from) ? from : '', to: isStayDate(to) ? to : '' });
  const [linkedPeriod, setLinkedPeriod] = useState(period);
  const [filters, setFilters] = useState<DocumentFilters>(filtersFromAddress);
  const [page, setPage] = useState(1);
  if (linkedPeriod !== period) {
    setLinkedPeriod(period);
    setFilters(filtersFromAddress());
    setPage(1);
  }
  const [openId, setOpenId] = useState<string | null>(link.documentId);
  const [intent, setIntent] = useState<DocumentIntent | undefined>(link.intent);
  const [linked, setLinked] = useState<string | null>(link.documentId);
  if (link.documentId !== linked) {
    setLinked(link.documentId);
    if (link.documentId !== null) {
      setOpenId(link.documentId);
      setIntent(link.intent);
    }
  }
  const [selected, setSelected] = useState<ReadonlyMap<string, FiscalDocumentEntry>>(NO_SELECTION);
  const [note, setNote] = useState<SelectNote | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [report, setReport] = useState<BatchReport | null>(null);
  const problem = periodProblemOf(filters);
  const enabled = canRead && problem === null;
  const criteria = useMemo(() => ({ ...criteriaOf(filters), bookingId }), [filters, bookingId]);
  const documents = useFiscalDocuments(criteria, page, DOCUMENTS_PAGE_SIZE, { enabled });
  const context = useFiscalDocumentsContext(canSeeSetting);
  const exporter = useExportFiscalDocuments();
  const batch = useIssueFiscalDocumentsBatch();
  const picker = useSelectDraftsOfPeriod();
  const selectedList = useMemo(() => [...selected.keys()], [selected]);
  const selectedIds = useMemo(() => new Set(selectedList), [selectedList]);
  const writing = useDocumentsBusy({ documentIds: selectedList });

  const read = documentsReadOf({ enabled, isError: documents.isError, status: getHttpStatus(documents.error), hasData: documents.data !== undefined });
  const data = read === 'ok' ? documents.data : undefined;
  const rows = data?.items ?? NO_DOCUMENTS;
  const refused = !canRead || read === 'forbidden';

  if (data && page > 1 && data.items.length === 0 && data.totalCount > 0 && !documents.isPlaceholderData) {
    setPage(Math.ceil(data.totalCount / DOCUMENTS_PAGE_SIZE));
  }

  const change = (next: DocumentFilters) => {
    setFilters(next);
    setPage(1);
    setSelected(NO_SELECTION);
    setNote(null);
    picker.reset();
  };
  const reset = () => change(NO_FILTERS);
  const exportBlock = exportBlockOf(filters);

  const toggle = (document: FiscalDocumentEntry) =>
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(document.id)) next.delete(document.id);
      else next.set(document.id, document);
      return next;
    });
  const togglePage = (pageDocuments: readonly FiscalDocumentEntry[], select: boolean) =>
    setSelected((current) => {
      const next = new Map(current);
      for (const document of pageDocuments) {
        if (select) next.set(document.id, document);
        else next.delete(document.id);
      }
      return next;
    });
  const clearSelection = () => {
    setSelected(NO_SELECTION);
    setNote(null);
  };
  const selectPeriod = () => {
    setNote(null);
    picker.mutate(criteria, {
      onSuccess: ({ drafts, more }) => {
        if (drafts.length === 0) {
          setNote({ kind: 'none' });
          return;
        }
        setSelected(new Map(drafts.map((draft) => [draft.id, draft])));
        setNote({ kind: 'selected', count: drafts.length, more });
      },
      onError: () => setNote({ kind: 'failed' }),
    });
  };
  const issueSelected = async () => {
    const labels = new Map([...selected].map(([id, draft]) => [id, documentLabelOf(t, draft)] as const));
    const result = await batch.mutateAsync({ documentIds: [...selected.keys()] });
    setSelected((current) => {
      const next = new Map(current);
      for (const row of result.rows) if (row.issued) next.delete(row.id);
      return next;
    });
    setReport({ outcome: batchOutcomeOf(result), labels });
  };
  const changed = (id: string, kind: DocumentChange) => {
    if (kind !== 'credited') {
      setSelected((current) => {
        if (!current.has(id)) return current;
        const next = new Map(current);
        next.delete(id);
        return next;
      });
    }
    if (kind === 'discarded') setOpenId((current) => (current === id ? null : current));
  };
  const canSelectPeriod = read === 'ok' && problem === null && (filters.status === '' || filters.status === 'Draft');
  const openDocument = (id: string | null) => {
    setOpenId(id);
    setIntent(undefined);
    if (params.has('document') || params.has('step')) {
      const next = new URLSearchParams(params);
      next.delete('document');
      next.delete('step');
      setParams(next, { replace: true });
    }
  };

  const rejected = rows.filter(row => row.source === 'CasaZen' && row.status === 'Issued' && row.sdiStatus === 'rejected');
  const filtered = hasActiveFilters(filters);
  const issuerMode = issuerModeOf(context.data);
  const empty = filtered
    ? {
        icon: FileText,
        title: t('fiscalDocuments.list.empty.filteredTitle'),
        description: t('fiscalDocuments.list.empty.filteredDescription'),
        action: { label: t('fiscalDocuments.list.filters.reset'), onClick: reset },
      }
    : {
        icon: FileText,
        title: t('fiscalDocuments.list.empty.title'),
        description: t(bookingId ? 'fiscalDocuments.bookingCard.empty' : `fiscalDocuments.list.empty.mode.${issuerMode}`),
        // Whoever may not change the invoicing setup has no button to it: the wizard «Fatturazione» is for who writes it, and the button never leads where the guard says no.
        // The page is open while either flag of the documents is on, the wizard only while the issuance is: with the issuance off its address leads to the home of the area, so no button.
        action: !bookingId && canChangeIssuer && isFeatureEnabled(flags, 'fiscalDocumentIssuance') ? { label: t('fiscalDocuments.list.empty.action'), href: BILLING_SETUP_PATH } : undefined,
      };

  return (
    <AppShell>
      <div className="space-y-4" data-testid="fiscal-documents-page">
        <PageHeader
          title={t(administration ? 'nav.organizationInvoices' : 'fiscalDocuments.list.title')}
          description={administration ? t('eInvoice.organizationDescription') : bookingId ? t('fiscalDocuments.list.bookingDescription') : undefined}
          crumbs="auto"
          action={
            refused ? undefined : (
              <ExportActions
                blocked={exportBlock !== null}
                pending={exporter.isPending}
                format={exporter.variables?.format}
                onExport={(format) => exporter.mutate({ format, criteria })}
              />
            )
          }
        />

        {administration}
        {refused ? (
          // The server refused (or the person may not read payments): told here, in words, with no retry and no list. The shared client does not move the person to the no-access page.
          <p className="rounded-xl border border-border bg-card px-6 py-8 text-center text-sm text-foreground/70" data-testid="fiscal-documents-forbidden">
            {t('fiscalDocuments.list.forbidden')}
          </p>
        ) : (
          <>
            {!bookingId && flags.platformFiscalAutomation && <OtherRegisters />}
            {bookingId ? (
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium underline underline-offset-4">
                {canReadBookings ? <Link to={'/app/short-rent/bookings/' + encodeURIComponent(bookingId)}>{t('payment.recovery.viewBooking')}</Link> : null}
                <Link to={FISCAL_DOCUMENTS_PATH}>{t('financeFlow.allDocuments')}</Link>
              </div>
            ) : null}
            {read === 'ok' && rejected.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-y border-danger/30 py-2 text-sm" data-testid="fiscal-rejected-on-page">
                <strong className="text-danger">{t('financeFlow.rejectedHere', { count: rejected.length })}</strong>
                <Button type="button" size="sm" variant="outline" onClick={() => openDocument(rejected[0].id)}>
                  {t('financeFlow.reviewRejection', { name: rejected[0].number || t('fiscalDocuments.list.columns.document') })}
                </Button>
              </div>
            ) : null}
            <DocumentFilterBar filters={filters} problem={problem} onChange={change} onReset={reset} />

            <p className="text-sm text-foreground/70" data-testid="fiscal-documents-export-hint">
              {t(exportBlock === 'status' ? 'fiscalDocuments.list.export.statusBlocked' : 'fiscalDocuments.list.export.hint')}
            </p>

            {/* With the sending to the SDI on, the panel of each document says what to do with the file (with no channel connected: upload it by hand and declare it), so this older note is not drawn. */}
            {read === 'ok' && sdiAccess !== false && !sdiSubmissionOn && sdiNoteVisibleFor(context.data, rows) ? (
              <p className="text-sm text-foreground/70" data-testid="fiscal-documents-sdi-note">
                {t('fiscalDocuments.list.note.sdiNotAvailable')}
              </p>
            ) : null}

            {/* The page asked by itself for the answer of the SDI for a while and stopped (no endless polling of a tab left open): it says so in neutral words, never as a failure. */}
            {read === 'ok' && documents.watchOver ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/40 p-3 text-sm text-muted-foreground" data-testid="fiscal-documents-watch-over">
                <p>{t('fiscalDocuments.list.watch.over')}</p>
                <Button type="button" variant="outline" size="sm" disabled={documents.isFetching} onClick={documents.checkAgain} data-testid="fiscal-documents-check-again">
                  {t('fiscalDocuments.list.watch.checkAgain')}
                </Button>
              </div>
            ) : null}

            {canWrite && read === 'ok' ? (
              <DocumentBatchControls
                count={selected.size}
                canSelectPeriod={canSelectPeriod}
                searching={picker.isPending}
                issuing={batch.isPending}
                waiting={writing}
                note={note}
                onSelectPeriod={selectPeriod}
                onIssue={() => setConfirming(true)}
                onClear={clearSelection}
              />
            ) : null}

            {problem === null ? (
              <DocumentList
                documents={rows}
                label={t('fiscalDocuments.list.tableLabel')}
                canReadBookings={canReadBookings}
                flags={flags}
                canWrite={canWrite}
                onOpen={(document) => openDocument(document.id)}
                onChanged={changed}
                selection={
                  canWrite
                    ? { selected: selectedIds, disabled: picker.isPending || batch.isPending, onToggle: toggle, onTogglePage: togglePage }
                    : undefined
                }
                isLoading={read === 'loading'}
                isError={read === 'failed' || read === 'notFound'}
                error={documents.error}
                errorTitle={t(read === 'notFound' ? 'fiscalDocuments.list.notFound' : 'fiscalDocuments.list.loadError')}
                onRetry={() => void documents.refetch()}
                // Only the page or the filters that changed dim the rows: the read that runs by itself (the window looked at again, a document waiting for the SDI) does not make them flicker.
                isRefreshing={documents.isPlaceholderData}
                empty={empty}
                footer={
                  data && data.totalCount > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3">
                      <p className="text-sm text-foreground/70" data-testid="fiscal-documents-count">
                        {t('fiscalDocuments.list.count', { count: data.totalCount })}
                      </p>
                      <ListPagination page={page} pageSize={DOCUMENTS_PAGE_SIZE} totalCount={data.totalCount} onPageChange={setPage} />
                    </div>
                  ) : null
                }
              />
            ) : null}

            <DocumentDetailDrawer
              documentId={openId}
              onClose={() => openDocument(null)}
              flags={flags}
              canWrite={canWrite}
              canReadBookings={canReadBookings}
              intent={intent}
              onChanged={changed}
              onOpenDocument={openDocument}
            />

            {confirming ? (
              <BatchConfirmDialog
                count={selected.size}
                busy={batch.isPending}
                waiting={writing}
                onClose={() => setConfirming(false)}
                onConfirm={async () => {
                  await issueSelected();
                  setConfirming(false);
                }}
              />
            ) : null}
            {report ? (
              <BatchResultDialog
                outcome={report.outcome}
                labelOf={(id) => report.labels.get(id) ?? t('fiscalDocuments.batch.result.unknownDocument')}
                onClose={() => setReport(null)}
              />
            ) : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
