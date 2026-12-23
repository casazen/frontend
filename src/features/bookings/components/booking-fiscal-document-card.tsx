import { useState, type ReactNode } from 'react';
import { FileCheck2, FilePenLine, Send } from 'lucide-react';
import { isAxiosError } from 'axios';
import { Link } from 'react-router-dom';
import { BILLING_SETUP_PATH, BILLING_STEPS } from '@/features/fiscal/billing-wizard/billing-wizard-ids';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/config/feature-flags';
import { IssueDocumentDialog } from '@/features/fiscal/documents/document-dialogs';
import {
  bookingDocumentPaymentOf,
  bookingDocumentStateOf,
  documentContentsOf,
  documentNameOf,
  documentsReadOf,
  formatDocumentAmount,
  formatDocumentDay,
} from '@/features/fiscal/documents/document-model';
import { FISCAL_DOCUMENTS_PATH, fiscalDocumentPath, fromBookingState } from '@/features/fiscal/documents/document-paths';
import { StatePill } from '@/features/fiscal/documents/document-state-badge';
import { kindIconOf } from '@/features/fiscal/documents/document-kind-icon';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus, getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { useBookingFiscalDocuments, useCreateFiscalDraft, useDocumentsBusy, useFiscalDocument } from '@/queries/use-fiscal-documents';
import type { BookingFiscalDocument } from '@/types';

const NO_DOCUMENTS: readonly BookingFiscalDocument[] = [];

// A stay is documented by an issuer of the country of its property: the step of the issuer is where the host sets the one of the other country.
const ISSUER_REASONS: ReadonlySet<string> = new Set(['issuer_profile_incomplete', 'document_needs_swiss_issuer', 'document_needs_italian_issuer']);

const LINK = 'rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function DocumentContents({ documentId }: { documentId: string }) {
  const { t } = useTranslation();
  const detail = useFiscalDocument(documentId);
  const contents = detail.data ? documentContentsOf(t, detail.data) : [];
  if (contents.length === 0 && !detail.data?.recipientName) return null;

  return (
    <>
      {contents.length > 0 ? (
        <p className="break-words text-sm" data-testid="booking-fiscal-document-contents">
          <span className="text-foreground/70">{t('fiscalDocuments.bookingCard.contains')} </span>
          {contents.join(' · ')}
        </p>
      ) : null}
      {detail.data?.recipientName ? (
        <p className="break-words text-sm text-foreground/70" data-testid="booking-fiscal-document-recipient">
          {t('fiscalDocuments.detail.recipient', { name: detail.data.recipientName })}
        </p>
      ) : null}
    </>
  );
}

/**
 * «Documenti fiscali» in the tab Pagamento of a booking (E12/F02/US01/T01, NF-83, NF-112): the documents CasaZen has for the booking, each with its kind and number, its state, its total in its own
 * currency, what it holds and who it is made out to (read from the document itself) and, for an invoice or a receipt that was issued, whether the money was collected; and what the host does next: «Crea bozza»
 * when the booking has no document yet, «Emetti» on a draft (the confirmation says the series, the number and the total). CasaZen issues the document of every booking, a booking of a portal included.
 * The name of a document opens its own page; `aside` (the data of who the documents are made out to) sits next to the list.
 *
 * It is there only while the issuance of CasaZen is on (the flag `fiscalDocumentIssuance`: with it off the tab is as it always was) and for who may read payments; the buttons that change a document
 * are for who may write them. A booking the caller does not reach is told as not found, whatever an earlier read left in the cache; a read that failed is told as failed, with a retry, and is never
 * an empty card. The buttons wait while any write on the documents of this booking runs. The server says why a draft cannot be made (the data of the invoice missing, the rules of the document not
 * configured, the issuer's data incomplete) and the card tells it in words.
 */
export function BookingFiscalDocumentCard({ bookingId, bookingLabel, onEditRecipient, aside }: {
  bookingId: string;
  bookingLabel?: string;
  onEditRecipient?: () => void;
  aside?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canRead = hasPermission('short-rent', 'payment.read') && isFeatureEnabled(flags, 'fiscalDocumentIssuance');
  const canWrite = canRead && hasPermission('short-rent', 'payment.write');
  const canOpenPage = canRead && hasPermission('short-rent', 'property.read');
  const documents = useBookingFiscalDocuments(bookingId, { enabled: canRead });
  const create = useCreateFiscalDraft();
  const [issuing, setIssuing] = useState<BookingFiscalDocument | null>(null);
  const ids = (documents.data ?? NO_DOCUMENTS).map((document) => document.id);
  const busy = useDocumentsBusy({ documentIds: ids, bookingId });

  if (!canRead) return null;

  const read = documentsReadOf({ enabled: canRead, isError: documents.isError, status: getHttpStatus(documents.error), hasData: documents.data !== undefined });
  const rows = read === 'ok' ? (documents.data ?? NO_DOCUMENTS) : NO_DOCUMENTS;
  const language = i18n.language;
  const pageLink = canOpenPage && rows.length > 0 ? { label: t('fiscalDocuments.bookingCard.open'), href: `${FISCAL_DOCUMENTS_PATH}?bookingId=${encodeURIComponent(bookingId)}` } : undefined;
  const linkState = bookingLabel ? fromBookingState({ id: bookingId, name: bookingLabel }) : undefined;

  const failure = create.isError && create.variables?.bookingId === bookingId ? create.error : null;
  const reason = isAxiosError(failure) ? getProblemCode(failure.response?.data) : undefined;
  const setup = reason && ISSUER_REASONS.has(reason) ? `${BILLING_SETUP_PATH}?step=${BILLING_STEPS.issuer}`
    : reason === 'document_rule_not_configured' ? `${BILLING_SETUP_PATH}?step=${BILLING_STEPS.vat}` : null;

  return (
    <InfoCard divided icon={FileCheck2} title={t('fiscalDocuments.bookingCard.title')} data-testid="booking-fiscal-document" action={pageLink}>
      <div className={cn('grid min-w-0 items-start gap-4', aside ? '@3xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]' : null)}>
        <div className="min-w-0 space-y-3">
          {read === 'loading' || read === 'idle' ? (
            <p role="status" className="text-sm text-foreground/70" data-testid="booking-fiscal-document-loading">
              {t('fiscalDocuments.bookingCard.loading')}
            </p>
          ) : read === 'notFound' ? (
            <p className="text-sm text-foreground/70" data-testid="booking-fiscal-document-not-found">
              {t('fiscalDocuments.bookingCard.notFound')}
            </p>
          ) : read === 'forbidden' ? (
            <p className="text-sm text-foreground/70" data-testid="booking-fiscal-document-forbidden">
              {t('fiscalDocuments.list.forbidden')}
            </p>
          ) : read === 'failed' ? (
            <ErrorState title={t('fiscalDocuments.bookingCard.loadError')} error={documents.error} onRetry={() => void documents.refetch()} testId="booking-fiscal-document-failed" />
          ) : rows.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-foreground/70" data-testid="booking-fiscal-document-empty">
                {t(canWrite && !failure ? 'fiscalDocuments.bookingCard.emptyWrite' : 'fiscalDocuments.bookingCard.empty')}
              </p>
              {failure ? (
                <div role="alert" className="space-y-1 rounded-lg bg-muted p-3 text-sm" data-testid="booking-fiscal-document-blocker">
                  <p>{reason === 'document_rule_not_configured' ? t('fiscalDocuments.bookingCard.ruleBlocked') : getProblemMessage(failure, t) ?? t('fiscalDocuments.bookingCard.draftFailed')}</p>
                  {reason === 'document_invoice_data_missing' && canWrite && onEditRecipient ? (
                    <Button type="button" size="sm" variant="link" onClick={onEditRecipient}>{t('fiscalDocuments.bookingCard.editRecipient')}</Button>
                  ) : setup && canOpenPage ? (
                    <Link to={setup} className="inline-flex py-2 font-medium text-primary underline">{t(reason === 'document_rule_not_configured' ? 'fiscalDocuments.bookingCard.checkVat' : 'fiscalDocuments.bookingCard.checkIssuer')}</Link>
                  ) : null}
                </div>
              ) : null}
              {canWrite ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  loading={create.isPending}
                  onClick={() => create.mutate({ bookingId })}
                  data-testid="booking-fiscal-document-create"
                >
                  <FilePenLine className="size-4" aria-hidden="true" />
                  {failure ? t('invoiceData.retry') : t('fiscalDocuments.bookingCard.createDraft')}
                </Button>
              ) : null}
            </div>
          ) : (
            <ul role="list" className="divide-y divide-border" data-testid="booking-fiscal-documents">
              {rows.map((document) => {
                const payment = bookingDocumentPaymentOf(document);
                const name = documentNameOf(t, document);
                const Icon = kindIconOf(document.kind);
                return (
                  <li key={document.id} className="flex min-w-0 items-start gap-3 py-3 first:pt-0 last:pb-0" data-testid="booking-fiscal-document-row">
                    <span aria-hidden="true" className="cz-icon-tile mt-0.5 shrink-0 rounded-lg bg-primary-soft text-primary-text [--cz-icon-size:1rem] [--cz-icon-tile-size:2rem]">
                      <Icon strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <p className="min-w-0 break-words font-medium" data-testid="booking-fiscal-document-name">
                          {canOpenPage ? (
                            <Link to={fiscalDocumentPath(document.id)} state={linkState} className={LINK} data-testid="booking-fiscal-document-link">
                              {name}
                            </Link>
                          ) : (
                            name
                          )}
                        </p>
                        <span className="whitespace-nowrap text-lg font-semibold tabular-nums" data-testid="booking-fiscal-document-total">
                          {formatDocumentAmount(document.total, document.currency, language)}
                        </span>
                      </div>
                      {document.issueDate ? (
                        <p className="text-sm text-foreground/70" data-testid="booking-fiscal-document-date">
                          {t('fiscalDocuments.bookingCard.issuedOn', { date: formatDocumentDay(document.issueDate, language) })}
                        </p>
                      ) : null}
                      <DocumentContents documentId={document.id} />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatePill state={bookingDocumentStateOf(document)} testId="booking-fiscal-document-state" />
                          {payment ? <StatePill state={payment} testId="booking-fiscal-document-payment" /> : null}
                        </div>
                        {canWrite && document.status === 'Draft' && document.kind !== 'Proforma' ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={busy}
                            onClick={() => setIssuing(document)}
                            aria-label={t('fiscalDocuments.list.actions.issueLabel', { document: name })}
                            data-testid="booking-fiscal-document-issue"
                          >
                            <Send className="size-4" aria-hidden="true" />
                            {t('fiscalDocuments.list.actions.issue')}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {issuing ? <IssueDocumentDialog document={issuing} onClose={() => setIssuing(null)} /> : null}
        </div>
        {aside}
      </div>
    </InfoCard>
  );
}
