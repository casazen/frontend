import { useState } from 'react';
import { ExternalLink, Lock, Plus } from 'lucide-react';
import { isAxiosError } from 'axios';
import { Link } from 'react-router-dom';
import { BILLING_SETUP_PATH, BILLING_STEPS } from '@/features/fiscal/billing-wizard/billing-wizard-ids';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { NoticeBar } from '@/components/shared/notice-bar';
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
import { useBookingFiscalDocuments, useCreateFiscalDraft, useDocumentsBusy, useFiscalDocument } from '@/queries/use-fiscal-documents';
import type { BookingFiscalDocument } from '@/types';

const NO_DOCUMENTS: readonly BookingFiscalDocument[] = [];

// A stay is documented by an issuer of the country of its property: the step of the issuer is where the host sets the one of the other country.
const ISSUER_REASONS: ReadonlySet<string> = new Set(['issuer_profile_incomplete', 'document_needs_swiss_issuer', 'document_needs_italian_issuer']);

const LINK = 'rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function DocumentSummary({ document, language }: { document: BookingFiscalDocument; language: string }) {
  const { t } = useTranslation();
  const detail = useFiscalDocument(document.id);
  const contents = detail.data ? documentContentsOf(t, detail.data) : [];
  const recipient = detail.data?.recipientName;
  if (!document.issueDate && !recipient && contents.length === 0) return null;

  return (
    <p className="break-words text-[0.8125rem] text-foreground/70 [&>*+*]:before:content-['_·_']">
      {document.issueDate ? <span data-testid="booking-fiscal-document-date">{t('fiscalDocuments.bookingCard.issuedOn', { date: formatDocumentDay(document.issueDate, language) })}</span> : null}
      {recipient ? <span data-testid="booking-fiscal-document-recipient">{t('fiscalDocuments.detail.recipient', { name: recipient })}</span> : null}
      {contents.length > 0 ? <span data-testid="booking-fiscal-document-contents">{t('fiscalDocuments.bookingCard.contains')} {contents.join(', ')}</span> : null}
    </p>
  );
}

export function BookingFiscalDocumentCard({ bookingId, bookingLabel, onEditRecipient }: {
  bookingId: string;
  bookingLabel?: string;
  onEditRecipient?: () => void;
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
  const linkState = bookingLabel ? fromBookingState({ id: bookingId, name: bookingLabel }) : undefined;

  const failure = create.isError && create.variables?.bookingId === bookingId ? create.error : null;
  const reason = isAxiosError(failure) ? getProblemCode(failure.response?.data) : undefined;
  const setup = reason && ISSUER_REASONS.has(reason) ? `${BILLING_SETUP_PATH}?step=${BILLING_STEPS.issuer}`
    : reason === 'document_rule_not_configured' ? `${BILLING_SETUP_PATH}?step=${BILLING_STEPS.vat}` : null;

  return (
    <InfoCard divided title={t('fiscalDocuments.bookingCard.title')} data-testid="booking-fiscal-document">
      {read === 'loading' || read === 'idle' ? (
        <p role="status" className="text-sm text-foreground/70" data-testid="booking-fiscal-document-loading">
          {t('fiscalDocuments.bookingCard.loading')}
        </p>
      ) : read === 'notFound' ? (
        <div data-testid="booking-fiscal-document-not-found"><NoticeBar tone="neutral" icon={Lock}>{t('fiscalDocuments.bookingCard.notFound')}</NoticeBar></div>
      ) : read === 'forbidden' ? (
        <div data-testid="booking-fiscal-document-forbidden"><NoticeBar tone="neutral" icon={Lock}>{t('fiscalDocuments.list.forbidden')}</NoticeBar></div>
      ) : read === 'failed' ? (
        <ErrorState title={t('fiscalDocuments.bookingCard.loadError')} error={documents.error} onRetry={() => void documents.refetch()} testId="booking-fiscal-document-failed" />
      ) : (
        <>
          {rows.length === 0 ? (
            <p className="text-sm text-foreground/70" data-testid="booking-fiscal-document-empty">
              {t(canWrite && !failure ? 'fiscalDocuments.bookingCard.emptyWrite' : 'fiscalDocuments.bookingCard.empty')}
            </p>
          ) : (
            <ul role="list" className="divide-y divide-[var(--stone-100)] border-b border-[var(--stone-100)]" data-testid="booking-fiscal-documents">
              {rows.map((document) => {
                const payment = bookingDocumentPaymentOf(document);
                const name = documentNameOf(t, document);
                const Icon = kindIconOf(document.kind);
                const draft = canWrite && document.status === 'Draft';
                return (
                  <li key={document.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0" data-testid="booking-fiscal-document-row">
                    <span aria-hidden="true" className="cz-icon-tile shrink-0 rounded-lg bg-primary-soft text-primary-text [--cz-icon-size:1rem] [--cz-icon-tile-size:2rem]">
                      <Icon strokeWidth={1.75} />
                    </span>
                    <div className="min-w-48 flex-1 space-y-0.5">
                      <p className="min-w-0 break-words text-sm font-semibold" data-testid="booking-fiscal-document-name">
                        {canOpenPage ? (
                          <Link to={fiscalDocumentPath(document.id)} state={linkState} className={LINK} data-testid="booking-fiscal-document-link">
                            {name}
                          </Link>
                        ) : (
                          name
                        )}
                      </p>
                      <DocumentSummary document={document} language={language} />
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 max-sm:w-full max-sm:justify-start">
                      <span className="whitespace-nowrap text-sm font-semibold tabular-nums" data-testid="booking-fiscal-document-total">
                        {formatDocumentAmount(document.total, document.currency, language)}
                      </span>
                      <StatePill state={bookingDocumentStateOf(document)} testId="booking-fiscal-document-state" />
                      {payment ? <StatePill state={payment} testId="booking-fiscal-document-payment" /> : null}
                      {draft && onEditRecipient ? (
                        <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={onEditRecipient}>{t('fiscalDocuments.bookingCard.editRecipient')}</Button>
                      ) : null}
                      {draft && document.kind !== 'Proforma' ? (
                        <Button
                          type="button"
                          size="sm"
                          className="pointer-coarse:min-h-11"
                          disabled={busy}
                          onClick={() => setIssuing(document)}
                          aria-label={t('fiscalDocuments.list.actions.issueLabel', { document: name })}
                          data-testid="booking-fiscal-document-issue"
                        >
                          {t('fiscalDocuments.list.actions.issue')}
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {failure ? (
            <div data-testid="booking-fiscal-document-blocker">
              <NoticeBar tone={reason === 'document_rule_not_configured' ? 'warning' : 'danger'} actions={
                reason === 'document_invoice_data_missing' && canWrite && onEditRecipient ? (
                  <Button type="button" size="sm" variant="outline" onClick={onEditRecipient}>{t('fiscalDocuments.bookingCard.editRecipient')}</Button>
                ) : setup && canOpenPage ? (
                  <Link to={setup} className="inline-flex py-2 font-medium text-primary-text underline">{t(reason === 'document_rule_not_configured' ? 'fiscalDocuments.bookingCard.checkVat' : 'fiscalDocuments.bookingCard.checkIssuer')}</Link>
                ) : undefined}>
                {reason === 'document_rule_not_configured' ? t('fiscalDocuments.bookingCard.ruleBlocked') : getProblemMessage(failure, t) ?? t('fiscalDocuments.bookingCard.draftFailed')}
              </NoticeBar>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {canWrite ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="pointer-coarse:min-h-11"
                disabled={busy}
                loading={create.isPending}
                onClick={() => create.mutate({ bookingId })}
                data-testid="booking-fiscal-document-create"
              >
                <Plus className="size-4" aria-hidden="true" />
                {failure ? t('invoiceData.retry') : t('fiscalDocuments.bookingCard.createDraft')}
              </Button>
            ) : null}
            {canOpenPage && rows.length > 0 ? (
              <Link to={`${FISCAL_DOCUMENTS_PATH}?bookingId=${encodeURIComponent(bookingId)}`} className="ml-auto inline-flex items-center gap-1.5 rounded-sm py-2 text-[0.8125rem] font-semibold text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                <ExternalLink aria-hidden="true" className="size-3.5" />{t('fiscalDocuments.bookingCard.open')}
              </Link>
            ) : null}
          </div>
        </>
      )}
      {issuing ? <IssueDocumentDialog document={issuing} onClose={() => setIssuing(null)} /> : null}
    </InfoCard>
  );
}
