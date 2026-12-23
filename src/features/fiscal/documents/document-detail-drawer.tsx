import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { isFeatureEnabled, type FeatureFlags } from '@/config/feature-flags';
import { getHttpStatus } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { useFiscalDocument } from '@/queries/use-fiscal-documents';
import { DocumentActionBar, type DocumentChange } from './document-actions';
import { DocumentCorrectionStep } from './document-correction-step';
import { Block, IssuerBlock, LinesBlock, PaymentBlock, TotalsBlock, VatBlock } from './document-detail-blocks';
import {
  bookingLinkOf,
  documentNameOf,
  documentPurposeKey,
  documentsReadOf,
  documentSourceKey,
  formatDocumentAmount,
  formatDocumentDay,
  type DocumentIntent,
} from './document-model';
import { DocumentSdiPanel } from './document-sdi-panel';
import { DocumentStateBadge } from './document-state-badge';
import { RelatedDocuments } from './related-documents';

const LINK = 'rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface DrawerBodyProps {
  documentId: string;
  flags: Partial<FeatureFlags>;
  canWrite: boolean;
  canReadBookings: boolean;
  intent?: DocumentIntent;
  onClose: () => void;
  onChanged?: (id: string, change: DocumentChange) => void;
  onOpenDocument?: (id: string) => void;
}

/** What the guided correction is about: the invoice the SDI rejected (it starts from it) or the draft a correction made of it (it goes on from there). */
type Correction = 'rejected' | 'replacement';

/** What the drawer shows for one document: the answer of the server as it is, a failed read as a failed read with a retry, and a 404 as «not found» whatever the query still holds. */
function DrawerBody({ documentId, flags, canWrite, canReadBookings, intent, onClose, onChanged, onOpenDocument }: DrawerBodyProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const query = useFiscalDocument(documentId);
  const read = documentsReadOf({ enabled: true, isError: query.isError, status: getHttpStatus(query.error), hasData: query.data !== undefined });
  const detail = read === 'ok' ? query.data : undefined;
  const sourceKey = detail ? documentSourceKey(detail.source) : null;
  const purposeKey = detail ? documentPurposeKey(detail.purpose) : null;
  const bookingHref = detail ? bookingLinkOf(detail, canReadBookings) : null;
  // The guided correction exists only while the sending to the SDI is on and the person may change the documents of the guests.
  const canCorrect = canWrite && isFeatureEnabled(flags, 'sdiSubmission');
  const [correcting, setCorrecting] = useState<Correction | null>(() => (intent === 'correct' && canCorrect ? 'rejected' : null));

  if (correcting !== null && canCorrect) {
    return (
      <div className="space-y-5 pb-6" data-testid="fiscal-document-detail" data-guide="fiscal-document" data-correcting={correcting}>
        <SheetHeader>
          <SheetTitle>{detail ? documentNameOf(t, detail) : t('fiscalDocuments.detail.title')}</SheetTitle>
          <SheetDescription>{t('fiscalDocuments.correction.description')}</SheetDescription>
        </SheetHeader>
        <div className="px-6">
          <DocumentCorrectionStep
            documentId={documentId}
            mode={correcting}
            onClose={() => setCorrecting(null)}
            onOpenDocument={(id) => {
              setCorrecting(null);
              onOpenDocument?.(id);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-6" data-testid="fiscal-document-detail" data-guide="fiscal-document">
      <SheetHeader>
        <SheetTitle>{detail ? documentNameOf(t, detail) : t('fiscalDocuments.detail.title')}</SheetTitle>
        <SheetDescription>
          {detail
            ? [purposeKey ? t(purposeKey) : null, sourceKey ? t(sourceKey) : detail.source, detail.issueDate ? formatDocumentDay(detail.issueDate, language) : t('fiscalDocuments.list.noDate')]
                .filter((part) => part !== null)
                .join(' · ')
            : t('fiscalDocuments.detail.description')}
        </SheetDescription>
      </SheetHeader>

      <div className="space-y-6 px-6">
        {read === 'loading' || read === 'idle' ? (
          <p role="status" className="text-sm text-foreground/70" data-testid="fiscal-document-detail-loading">
            {t('fiscalDocuments.detail.loading')}
          </p>
        ) : read === 'notFound' ? (
          <p className="text-sm text-foreground/70" data-testid="fiscal-document-detail-gone">
            {t('fiscalDocuments.list.gone')}
          </p>
        ) : read === 'forbidden' ? (
          <p className="text-sm text-foreground/70" data-testid="fiscal-document-detail-forbidden">
            {t('fiscalDocuments.list.forbidden')}
          </p>
        ) : read === 'failed' ? (
          <ErrorState title={t('fiscalDocuments.detail.loadError')} error={query.error} onRetry={() => void query.refetch()} />
        ) : detail ? (
          <>
            <div className="space-y-2">
              <p className="text-3xl font-semibold tabular-nums" data-testid="fiscal-document-detail-total">
                {formatDocumentAmount(detail.total, detail.currency, language)}
              </p>
              <DocumentStateBadge document={detail} showPayment={false} />
              {detail.recipientName ? (
                <p className="break-words text-sm text-foreground/70" data-testid="fiscal-document-detail-recipient">
                  {t('fiscalDocuments.detail.recipient', { name: detail.recipientName })}
                </p>
              ) : null}
              {bookingHref ? (
                <Link to={bookingHref} className={cn(LINK, 'inline-block text-sm')} data-testid="fiscal-document-detail-booking">
                  {t('fiscalDocuments.list.booking')}
                </Link>
              ) : null}
            </div>

            <PaymentBlock detail={detail} language={language} />
            {/* The draft a correction made of an invoice the SDI rejected: it keeps the number of that invoice, so it is issued and never discarded, and the person finds the step again here. */}
            {detail.status === 'Draft' && detail.replacesDocumentId && canCorrect ? (
              <Block title={t('fiscalDocuments.correction.replacement.title')} testId="fiscal-document-replacement">
                <p className="text-sm text-foreground/70">{t('fiscalDocuments.correction.replacement.body')}</p>
                <Button type="button" size="sm" onClick={() => setCorrecting('replacement')} data-testid="fiscal-document-continue-correction">
                  {t('fiscalDocuments.correction.replacement.continue')}
                </Button>
              </Block>
            ) : null}

            <DocumentSdiPanel document={detail} flags={flags} canWrite={canWrite} onCorrect={() => setCorrecting('rejected')} />

            <DocumentActionBar
              document={detail}
              flags={flags}
              canWrite={canWrite}
              onChanged={(id, change) => {
                onChanged?.(id, change);
                if (change === 'discarded') onClose();
              }}
            />

            <LinesBlock detail={detail} language={language} />
            <VatBlock detail={detail} language={language} />
            <TotalsBlock detail={detail} language={language} />
            <IssuerBlock detail={detail} />

            <RelatedDocuments current={detail} enabled onOpen={onOpenDocument} />
          </>
        ) : null}
      </div>
    </div>
  );
}

interface DocumentDetailDrawerProps {
  documentId: string | null;
  onClose: () => void;
  flags: Partial<FeatureFlags>;
  canWrite: boolean;
  canReadBookings: boolean;
  intent?: DocumentIntent;
  onChanged?: (id: string, change: DocumentChange) => void;
  onOpenDocument?: (id: string) => void;
}

/**
 * The detail of a document, opened from its row (E12/F02/US01/T01): the total in the currency of the document, its state, its lines with their type (when the server says it), the VAT per rate, the
 * totals, how it stands on the money («Pagato tramite il portale», «Pagato», «Da incassare», or, when the server splits the payment of a portal document that left the tourist tax to the host, the part the portal
 * collected and the tourist tax «da pagare in struttura», each with its amount), who issued it as it was when it was issued, and the actions of its state next to the PDF and the XML (the
 * XML only when CasaZen holds one). It reads the document again whenever it opens and shows nothing it did not read: a failed read is a failed read, a 404 is «not found» whatever was in the cache.
 * A document drawn here is read, never edited: what can be changed goes through the dialogs of its actions.
 */
export function DocumentDetailDrawer({ documentId, onClose, flags, canWrite, canReadBookings, intent, onChanged, onOpenDocument }: DocumentDetailDrawerProps) {
  return (
    <Sheet open={documentId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl" data-testid="fiscal-document-drawer">
        {documentId !== null ? (
          <DrawerBody
            key={documentId}
            documentId={documentId}
            flags={flags}
            canWrite={canWrite}
            canReadBookings={canReadBookings}
            intent={intent}
            onClose={onClose}
            onChanged={onChanged}
            onOpenDocument={onOpenDocument}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
