import { useState } from 'react';
import { useIsMutating, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  createCreditNote,
  createDraft,
  declareDocumentSdi,
  discardDraft,
  downloadPdf,
  downloadXml,
  exportList,
  getDocument,
  getDocumentSdi,
  getDocumentsContext,
  getSdiChannel,
  getSdiIssuers,
  issueBatch,
  issueDocument,
  listBookingDocuments,
  listDocuments,
  listDraftsForBatch,
  refreshDraft,
  saveSdiChannel,
  sendDocumentEmail,
  startDocumentCorrection,
  submitDocumentSdi,
} from '@/api/fiscal-documents.api';
import { BATCH_MAX, documentFileName, emailLinkDayOf, exportFileName, isAwaitingSdi, isPeriodDraft, type NumberedDocument } from '@/features/fiscal/documents/document-model';
import { withoutRequest } from '@/features/marketplace/activation/use-sequential-run';
import i18n from '@/i18n/config';
import { getHttpStatus, getProblemMessage } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import type { FiscalCreditNoteRequest, FiscalDocumentCriteria, FiscalDocumentEntry, FiscalDocumentExportFormat, SdiChannel, SdiDeclaration, SdiScope } from '@/types';
import { PAYMENTS_KEY } from './use-payments';
import { useRestartOnNewWaiting, useWatchWindow } from './use-watch-window';

export const FISCAL_DOCUMENTS_KEY = ['fiscal', 'documents'] as const;

export const FISCAL_DOCUMENT_MUTATION_KEY = [...FISCAL_DOCUMENTS_KEY, 'mutation'] as const;

/** How often an open list is read again while a document waits for the answer of the SDI: the answer comes without any screen asking for it. */
export const SDI_POLL_MS = 60_000;

/**
 * How long a page keeps asking by itself for the answer of the SDI: thirty minutes from when it opened, from the moment a document starts to wait (one just sent) or from the last
 * «Controlla di nuovo». The answer of the SDI may take days, and each read works out a page of documents and their collection on the server, so after the window the page stops (no
 * endless polling of a tab left open), says in neutral words that it no longer asks by itself and offers a button that asks again (the same window as the owner invitations,
 * `use-owner-onboarding.ts`, and the changes of the calendar, `use-calendar-changes.ts`).
 */
export const SDI_WATCH_MS = 30 * 60_000;

/**
 * What the list holds is money and the data of the people who were billed, and it changes from other screens (a document issued or credited, a payment collected) and
 * without any screen at all (the SDI answers): it is read again whenever the page opens and whenever the window is looked at again (`staleTime: 0`,
 * `refetchOnMount: 'always'`), and it is not kept once nothing shows it (`gcTime: 0`): a list that was left is never shown again as if it were current, and the names of the
 * recipients do not stay in the browser.
 */
const FRESH = { staleTime: 0, gcTime: 0, refetchOnMount: 'always' } as const;

/**
 * One page of the documents of the caller. The page before stays on screen, quieter, while the next one of the same filters is read (`isPlaceholderData`), so the table does
 * not flash; the documents of other filters are never shown for these. `enabled: false` for who may not read payments (`payment.read`) and for days the server would
 * refuse: the server is not asked for what it would refuse. While a document waits for the answer of the SDI the list is read again every {@link SDI_POLL_MS}, for
 * {@link SDI_WATCH_MS} at most (from when the page opened, from the moment a document starts to wait or from the last `checkAgain`): `watchOver` says that the window is over
 * while a document is still waiting. A tab in the background does not ask (`refetchIntervalInBackground: false`), and nothing asks once the page is left.
 */
export function useFiscalDocuments(criteria: FiscalDocumentCriteria, page: number, pageSize: number, options: { enabled?: boolean } = {}) {
  const watch = useWatchWindow(SDI_POLL_MS, SDI_WATCH_MS);
  const query = useQuery({
    queryKey: [...FISCAL_DOCUMENTS_KEY, 'list', criteria, page, pageSize],
    queryFn: () => listDocuments(criteria, page, pageSize),
    enabled: options.enabled ?? true,
    placeholderData: (previousData, previousQuery) => {
      const before = previousQuery?.queryKey[3];
      return before !== undefined && JSON.stringify(before) === JSON.stringify(criteria) ? previousData : undefined;
    },
    refetchInterval: (current) => (current.state.data?.items.some(isAwaitingSdi) && Date.now() - watch.since < SDI_WATCH_MS ? SDI_POLL_MS : false),
    refetchIntervalInBackground: false,
    ...FRESH,
  });
  const waitingIds = (query.data?.items ?? []).filter(isAwaitingSdi).map((document) => document.id);
  useRestartOnNewWaiting(watch, waitingIds);

  const { refetch } = query;
  return {
    ...query,
    watchOver: watch.over && waitingIds.length > 0,
    checkAgain: () => {
      watch.restart();
      void refetch();
    },
  };
}

/**
 * How the documents are issued, as far as the page needs it (who issues, whether CasaZen has a channel to the SDI). Asked only by who holds `property.read` and
 * `payment.read` (`enabled`): the answer is read again like the list and is not kept.
 */
export function useFiscalDocumentsContext(enabled = true) {
  return useQuery({
    queryKey: [...FISCAL_DOCUMENTS_KEY, 'context'],
    queryFn: () => getDocumentsContext(),
    enabled,
    ...FRESH,
  });
}

interface DownloadRequest {
  document: Pick<FiscalDocumentEntry, 'id' | 'source' | 'number'>;
  format: 'pdf' | 'xml';
}

function downloadFailure(error: unknown): string {
  return getProblemMessage(error, i18n.t) ?? i18n.t(getHttpStatus(error) === 404 ? 'fiscalDocuments.list.download.notFound' : 'fiscalDocuments.list.download.failed');
}

/**
 * Downloads the PDF or the XML of one document and saves it. A document is money and the data of a person: the mutation keeps nothing of it once nobody watches it
 * (`gcTime: 0`), what its function hands back is nothing (the file goes to the disk inside it, never into the cache of the mutations, and the address that was made for it is
 * released at once) and a failure is kept without its request, which holds the access token of the caller (`withoutRequest`). A document that is not found any more
 * (404) is told as such, whatever the list still shows, and the list is read again, so the row goes away.
 */
export function useDownloadFiscalDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
    mutationFn: async ({ document, format }: DownloadRequest): Promise<void> => {
      try {
        const file = format === 'pdf' ? await downloadPdf(document) : await downloadXml(document);
        saveBlobAs(file.blob, documentFileName(document, format, file.contentDisposition));
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: () => {
      toast.success(i18n.t('fiscalDocuments.list.download.done'));
    },
    onError: (error) => {
      toast.error(downloadFailure(error));
      if (getHttpStatus(error) === 404) void queryClient.invalidateQueries({ queryKey: [...FISCAL_DOCUMENTS_KEY, 'list'] });
    },
  });
}

interface ExportRequest {
  format: FiscalDocumentExportFormat;
  criteria: FiscalDocumentCriteria;
}

export function useExportFiscalDocuments() {
  return useMutation({
    mutationFn: async ({ format, criteria }: ExportRequest): Promise<void> => {
      try {
        const file = await exportList(format, criteria);
        saveBlobAs(file.blob, exportFileName(format, criteria, file.contentDisposition));
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: () => {
      toast.success(i18n.t('fiscalDocuments.list.download.done'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('fiscalDocuments.list.export.failed'));
    },
  });
}

const NUMBERS_PAGE_SIZE = 100;

export function useFiscalDocument(id: string | null) {
  return useQuery({
    queryKey: [...FISCAL_DOCUMENTS_KEY, 'detail', id],
    queryFn: () => getDocument(id ?? ''),
    enabled: id !== null,
    ...FRESH,
  });
}

export function useBookingFiscalDocuments(bookingId: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [...FISCAL_DOCUMENTS_KEY, 'booking', bookingId],
    queryFn: () => listBookingDocuments(bookingId),
    enabled: Boolean(bookingId) && (options.enabled ?? true),
    ...FRESH,
  });
}

/**
 * The series and the numbers of the newest documents CasaZen issued, so that the confirmation of an issue can say which number comes next. Only what the numbering needs is kept (no
 * recipient, no amount), and it is asked only while a confirmation is open (`enabled`).
 */
export function useIssuedNumbers(enabled: boolean) {
  return useQuery({
    queryKey: [...FISCAL_DOCUMENTS_KEY, 'numbers'],
    queryFn: async (): Promise<NumberedDocument[]> => {
      const page = await listDocuments({ status: 'Issued', source: 'CasaZen' }, 1, NUMBERS_PAGE_SIZE);
      return page.items.map(({ series, sequenceNumber, number }) => ({ series, sequenceNumber, number }));
    },
    enabled,
    ...FRESH,
  });
}

interface WriteTarget {
  documentId?: string;
  documentIds?: readonly string[];
  bookingId?: string;
  document?: { id: string };
}

function touches(variables: unknown, documentIds: readonly string[], bookingId: string | undefined): boolean {
  if (typeof variables !== 'object' || variables === null) return false;
  const target = variables as WriteTarget;
  if (target.documentId !== undefined && documentIds.includes(target.documentId)) return true;
  if (target.document !== undefined && documentIds.includes(target.document.id)) return true;
  if (target.documentIds !== undefined && target.documentIds.some((id) => documentIds.includes(id))) return true;
  return bookingId !== undefined && target.bookingId === bookingId;
}

export function useDocumentsBusy(target: { documentIds: readonly string[]; bookingId?: string }): boolean {
  return (
    useIsMutating({
      mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
      predicate: (mutation) => touches(mutation.state.variables, target.documentIds, target.bookingId),
    }) > 0
  );
}

function afterWrite(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: FISCAL_DOCUMENTS_KEY });
  void queryClient.invalidateQueries({ queryKey: [PAYMENTS_KEY] });
}

function failureOf(error: unknown, fallbackKey: string): string {
  return getProblemMessage(error, i18n.t) ?? i18n.t(fallbackKey);
}

export function useIssueFiscalDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
    mutationFn: async ({ documentId }: { documentId: string }) => {
      try {
        return await issueDocument(documentId);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: (change) => {
      toast.success(change?.number ? i18n.t('fiscalDocuments.issue.doneNumbered', { number: change.number }) : i18n.t('fiscalDocuments.issue.done'));
    },
    onSettled: () => afterWrite(queryClient),
  });
}

export function useRefreshFiscalDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
    mutationFn: async ({ documentId }: { documentId: string }) => {
      try {
        return await refreshDraft(documentId);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: () => {
      toast.success(i18n.t('fiscalDocuments.refresh.done'));
    },
    onError: (error) => {
      toast.error(failureOf(error, 'fiscalDocuments.refresh.failed'));
    },
    onSettled: () => afterWrite(queryClient),
  });
}

export function useDiscardFiscalDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
    mutationFn: async ({ documentId }: { documentId: string }): Promise<void> => {
      try {
        await discardDraft(documentId);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: () => {
      toast.success(i18n.t('fiscalDocuments.discard.done'));
    },
    onSettled: () => afterWrite(queryClient),
  });
}

/**
 * E-mails an issued guest document to the guest of its booking (`POST .../send-email`, E12/F01/US02/T01). Every call sends one more e-mail to a real person, so it is never repeated by itself (the writes of the app
 * never retry) and the buttons of the document wait for it (`FISCAL_DOCUMENT_MUTATION_KEY`). What it says on success is «in coda» with the last day the link opens: the e-mail is QUEUED, the queue delivers it, and the
 * server never says it was delivered. A failure is told by the dialog the person pressed the button in, with the words of its code. Nothing is kept once nobody watches it (`gcTime: 0`), a failure is kept without its request
 * (`withoutRequest`), and the documents are read again whatever the answer was.
 */
export function useSendFiscalDocumentEmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
    mutationFn: async ({ documentId }: { documentId: string }) => {
      try {
        return await sendDocumentEmail(documentId);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: (queued) => {
      toast.success(i18n.t('fiscalDocuments.email.queued', { date: emailLinkDayOf(queued, i18n.language) }));
    },
    onSettled: () => afterWrite(queryClient),
  });
}

export function useCreateFiscalCreditNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
    mutationFn: async ({ documentId, request }: { documentId: string; request: FiscalCreditNoteRequest }) => {
      try {
        return await createCreditNote(documentId, request);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: () => {
      toast.success(i18n.t('fiscalDocuments.credit.done'));
    },
    onSettled: () => afterWrite(queryClient),
  });
}

export function useIssueFiscalDocumentsBatch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
    mutationFn: async ({ documentIds }: { documentIds: readonly string[] }) => {
      try {
        return await issueBatch(documentIds);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSettled: () => afterWrite(queryClient),
  });
}

export function useCreateFiscalDraft() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
    mutationFn: async ({ bookingId }: { bookingId: string }) => {
      try {
        return await createDraft(bookingId);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: () => {
      toast.success(i18n.t('fiscalDocuments.bookingCard.draftCreated'));
    },
    onSettled: () => afterWrite(queryClient),
  });
}

export function useSelectDraftsOfPeriod() {
  return useMutation({
    mutationFn: async (criteria: FiscalDocumentCriteria) => {
      try {
        return await listDraftsForBatch(criteria, isPeriodDraft, BATCH_MAX);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
  });
}

/**
 * Where a document stands with the SDI. It is read again whenever it opens and is not kept once nothing shows it (`FRESH`): the state changes without any screen (the SDI answers) and by other hands (a
 * declaration on another device). While the channel holds the file (`submitted`) it is read again every {@link SDI_POLL_MS} for {@link SDI_WATCH_MS} at most from when the panel opened, as the list does, and a
 * tab in the background does not ask. The writes and the messages of the live channel read it again with the rest of the documents (it lives under {@link FISCAL_DOCUMENTS_KEY}). `scope` says whose endpoints
 * are asked (an owner invoice has its own); `enabled: false` for who may not read it, and without an id.
 */
export function useDocumentSdi(id: string | null, scope: SdiScope, options: { enabled?: boolean } = {}) {
  const [since] = useState(() => Date.now());
  return useQuery({
    queryKey: [...FISCAL_DOCUMENTS_KEY, 'sdi', scope, id],
    queryFn: () => getDocumentSdi(id ?? '', scope),
    enabled: id !== null && (options.enabled ?? true),
    refetchInterval: (current) => (current.state.data?.status === 'submitted' && Date.now() - since < SDI_WATCH_MS ? SDI_POLL_MS : false),
    refetchIntervalInBackground: false,
    ...FRESH,
  });
}

/**
 * The issuers that send electronic invoices through the channel to the SDI and where each stands (`GET api/fiscal/sdi/issuers`), for the step «Invio allo SDI» of the wizard. It is derived from the documents on the
 * server and asks the channel nothing; it is read again whenever the step opens and is not kept once the step is left (`FRESH`). `enabled: false` while the sending is off, for who may not see the step.
 */
export function useSdiIssuers(enabled: boolean) {
  return useQuery({
    queryKey: [...FISCAL_DOCUMENTS_KEY, 'sdi-issuers'],
    queryFn: () => getSdiIssuers(),
    enabled,
    ...FRESH,
  });
}

const SDI_CHANNEL_KEY = [...FISCAL_DOCUMENTS_KEY, 'sdi-channel'] as const;

/**
 * The channel the organization chose for its electronic invoices (`GET api/fiscal/sdi/channel`): read again whenever a screen that shows it opens (`FRESH`). `enabled: false` while `sdiChannelChoice` or the sending is
 * off: the endpoint answers 404 then.
 */
export function useSdiChannel(enabled: boolean) {
  return useQuery({
    queryKey: SDI_CHANNEL_KEY,
    queryFn: () => getSdiChannel(),
    enabled,
    retry: false,
    ...FRESH,
  });
}

/**
 * Chooses the channel (`PUT api/fiscal/sdi/channel`). The answer is written to the query of the channel, and every read of the documents is asked again: whether «Invia» goes out and what the step of the wizard
 * says follow the channel.
 */
export function useSaveSdiChannel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (channel: SdiChannel) => saveSdiChannel(channel),
    onSuccess: async (saved) => {
      queryClient.setQueryData(SDI_CHANNEL_KEY, saved);
      await queryClient.invalidateQueries({ queryKey: FISCAL_DOCUMENTS_KEY, predicate: (query) => query.queryKey[2] !== 'sdi-channel' });
    },
    gcTime: 0,
  });
}

/**
 * «Invia» (`POST .../sdi/submit`): the document goes to the SDI through the channel. The mutation keeps nothing once nobody watches it (`gcTime: 0`) and a failure is kept without its request (`withoutRequest`). The
 * answer is `{ outcome, state }` and the screen says what happened from THOSE two: the state of the document is the server's, and the state query is written with it so that the panel shows it at once. It tells nothing
 * itself (no «done» toast that could say «sent» over a file the channel refused): the panel reads the answer.
 */
export function useSubmitDocumentSdi() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
    mutationFn: async ({ documentId, scope }: { documentId: string; scope: SdiScope }) => {
      try {
        return await submitDocumentSdi(documentId, scope);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: (result, { documentId, scope }) => {
      queryClient.setQueryData([...FISCAL_DOCUMENTS_KEY, 'sdi', scope, documentId], result.state);
      void queryClient.invalidateQueries({ queryKey: ['workspace-sdi', false] });
    },
    onSettled: () => afterWrite(queryClient),
  });
}

/**
 * The declaration that the issuer sent the file by hand (`POST .../sdi/declare`), or that the SDI rejected the one it uploaded. A failure is told by the dialog the declaration was made in (the fields the server refuses
 * are on it); the answer is the state of the document as the server holds it now.
 */
export function useDeclareDocumentSdi() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
    mutationFn: async ({ documentId, scope, declaration }: { documentId: string; scope: SdiScope; declaration: SdiDeclaration }) => {
      try {
        return await declareDocumentSdi(documentId, scope, declaration);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: (state, { documentId, scope }) => {
      queryClient.setQueryData([...FISCAL_DOCUMENTS_KEY, 'sdi', scope, documentId], state);
    },
    onSettled: () => afterWrite(queryClient),
  });
}

/**
 * Starts the correction of an invoice the SDI rejected (`POST .../sdi/correct`): the rejected document is replaced by a draft that keeps its number. The answer is the replacement (its id and number), which the guided
 * correction goes on with; a failure is told by the step, in the words of its code.
 */
export function useStartDocumentCorrection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: FISCAL_DOCUMENT_MUTATION_KEY,
    mutationFn: async ({ documentId }: { documentId: string }) => {
      try {
        return await startDocumentCorrection(documentId);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSettled: () => afterWrite(queryClient),
  });
}
