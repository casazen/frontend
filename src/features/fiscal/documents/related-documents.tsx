import { Files } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { getHttpStatus } from '@/lib/api-errors';
import { useBookingFiscalDocuments } from '@/queries/use-fiscal-documents';
import type { BookingFiscalDocument, FiscalDocumentEntry } from '@/types';
import { Block } from './document-detail-blocks';
import { kindIconOf } from './document-kind-icon';
import {
  bookingDocumentPaymentOf,
  bookingDocumentStateOf,
  documentNameOf,
  documentsReadOf,
  formatDocumentAmount,
  formatDocumentDay,
} from './document-model';
import { fiscalDocumentPath } from './document-paths';
import { StatePill } from './document-state-badge';

const LINK = 'rounded-sm text-left font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const NO_DOCUMENTS: readonly BookingFiscalDocument[] = [];

type CurrentDocument = Pick<FiscalDocumentEntry, 'id' | 'bookingId' | 'replacesDocumentId' | 'creditedDocumentId'>;

function relationKeyOf(related: BookingFiscalDocument, current: CurrentDocument): string | null {
  if (related.id === current.replacesDocumentId) return 'fiscalDocuments.related.relation.replaced';
  if (related.id === current.creditedDocumentId) return 'fiscalDocuments.related.relation.credited';
  if (related.creditedDocumentId === current.id) return 'fiscalDocuments.related.relation.credits';
  return null;
}

interface RelatedDocumentsProps {
  current: CurrentDocument;
  enabled: boolean;
  variant?: 'block' | 'card';
  onOpen?: (id: string) => void;
  linkState?: unknown;
}

export function RelatedDocuments({ current, enabled, variant = 'block', onOpen, linkState }: RelatedDocumentsProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const bookingId = current.bookingId;
  const active = enabled && bookingId !== null;
  const documents = useBookingFiscalDocuments(bookingId ?? '', { enabled: active });

  if (!active) return null;

  const read = documentsReadOf({ enabled: active, isError: documents.isError, status: getHttpStatus(documents.error), hasData: documents.data !== undefined });
  const others = read === 'ok' ? (documents.data ?? NO_DOCUMENTS).filter((document) => document.id !== current.id) : NO_DOCUMENTS;
  const title = t('fiscalDocuments.related.title');

  const body = (
    <>
      {read === 'loading' || read === 'idle' ? (
        <p role="status" className="text-sm text-foreground/70" data-testid="fiscal-document-related-loading">
          {t('fiscalDocuments.related.loading')}
        </p>
      ) : read !== 'ok' ? (
        <p className="text-sm text-foreground/70" data-testid="fiscal-document-related-failed">
          {t('fiscalDocuments.related.failed')}
        </p>
      ) : others.length === 0 ? (
        <p className="text-sm text-foreground/70" data-testid="fiscal-document-related-none">
          {t('fiscalDocuments.related.none')}
        </p>
      ) : (
        <ul role="list" className="space-y-2" data-testid="fiscal-document-related-list">
          {others.map((document) => {
            const Icon = kindIconOf(document.kind);
            const name = documentNameOf(t, document);
            const payment = bookingDocumentPaymentOf(document);
            const relation = relationKeyOf(document, current);
            return (
              <li key={document.id} className="flex min-w-0 items-start gap-3 rounded-lg border border-border bg-card p-3" data-testid="fiscal-document-related-item">
                <span aria-hidden="true" className="cz-icon-tile shrink-0 rounded-lg bg-muted text-foreground/70 [--cz-icon-size:0.875rem] [--cz-icon-tile-size:1.75rem]">
                  <Icon strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    {onOpen ? (
                      <button type="button" className={`${LINK} min-w-0 break-words text-sm`} onClick={() => onOpen(document.id)} data-testid="fiscal-document-related-open">
                        {name}
                      </button>
                    ) : (
                      <Link to={fiscalDocumentPath(document.id)} state={linkState} className={`${LINK} min-w-0 break-words text-sm`} data-testid="fiscal-document-related-open">
                        {name}
                      </Link>
                    )}
                    <span className="whitespace-nowrap text-sm font-medium tabular-nums" data-testid="fiscal-document-related-total">
                      {formatDocumentAmount(document.total, document.currency, language)}
                    </span>
                  </div>
                  {document.issueDate || relation ? (
                    <p className="text-xs text-foreground/70" data-testid="fiscal-document-related-note">
                      {[
                        document.issueDate ? t('fiscalDocuments.bookingCard.issuedOn', { date: formatDocumentDay(document.issueDate, language) }) : null,
                        relation ? t(relation) : null,
                      ]
                        .filter((part) => part !== null)
                        .join(' · ')}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-1">
                    <StatePill state={bookingDocumentStateOf(document)} testId="fiscal-document-related-state" />
                    {payment ? <StatePill state={payment} testId="fiscal-document-related-payment" /> : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );

  return variant === 'card' ? (
    <InfoCard icon={Files} title={title} data-testid="fiscal-document-related">
      {body}
    </InfoCard>
  ) : (
    <Block title={title} testId="fiscal-document-related">
      {body}
    </Block>
  );
}
