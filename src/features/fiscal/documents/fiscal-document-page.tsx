import { useState } from 'react';
import { BedDouble, ListChecks } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { InfoCard } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/config/feature-flags';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import type { PageCrumb } from '@/lib/page-crumbs';
import { formatStayDate } from '@/lib/stay-dates';
import { useBooking } from '@/queries/use-bookings';
import { useFiscalDocument } from '@/queries/use-fiscal-documents';
import type { FiscalDocumentDetail } from '@/types';
import { DocumentActionBar } from './document-actions';
import { DocumentCorrectionStep } from './document-correction-step';
import { Block, IssuerBlock, LinesBlock, PaymentBlock, TotalsBlock, VatBlock } from './document-detail-blocks';
import {
  documentIdOf,
  documentIntentOf,
  documentNameOf,
  documentPurposeKey,
  documentsReadOf,
  documentSourceKey,
  formatDocumentAmount,
  formatDocumentDay,
  type DocumentIntent,
} from './document-model';
import { FISCAL_DOCUMENTS_PATH, fiscalDocumentPath, fromBookingOf, type FromBooking } from './document-paths';
import { DocumentSdiPanel } from './document-sdi-panel';
import { DocumentStateBadge } from './document-state-badge';
import { kindIconOf } from './document-kind-icon';
import { RelatedDocuments } from './related-documents';

const LINK = 'rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

type Correction = 'rejected' | 'replacement';

function bookingPaymentPath(bookingId: string): string {
  return `${BOOKINGS_PATH}/${encodeURIComponent(bookingId)}?tab=payment`;
}

function BookingCard({ bookingId, canReadBookings }: { bookingId: string; canReadBookings: boolean }) {
  const { t, i18n } = useTranslation();
  const booking = useBooking(bookingId, { enabled: canReadBookings });
  if (!canReadBookings) return null;

  const data = booking.data;
  const guest = data ? `${data.guest?.firstName ?? ''} ${data.guest?.lastName ?? ''}`.trim() : '';
  const stay = data
    ? [data.checkInDate, data.checkOutDate]
        .map((day) => formatStayDate(day, i18n.language, { day: 'numeric', month: 'short', year: 'numeric' }))
        .filter(Boolean)
        .join(' – ')
    : '';

  return (
    <InfoCard icon={BedDouble} title={t('fiscalDocuments.page.booking')} data-testid="fiscal-document-booking">
      {guest || stay || data?.propertyName ? (
        <div className="flex min-w-0 items-center gap-3">
          {guest ? <Monogram name={guest} className="size-9 shrink-0 rounded-full" /> : null}
          <div className="min-w-0">
            {guest ? <p className="break-words font-medium" data-testid="fiscal-document-booking-guest">{guest}</p> : null}
            {stay ? <p className="text-sm text-foreground/70" data-testid="fiscal-document-booking-stay">{stay}</p> : null}
            {data?.propertyName ? <p className="break-words text-sm text-foreground/70">{data.propertyName}</p> : null}
          </div>
        </div>
      ) : null}
      <Link to={bookingPaymentPath(bookingId)} className={`${LINK} inline-block text-sm`} data-testid="fiscal-document-detail-booking">
        {t('fiscalDocuments.list.booking')}
      </Link>
    </InfoCard>
  );
}

interface DocumentPageBodyProps {
  documentId: string | null;
  intent?: DocumentIntent;
  from: FromBooking | null;
}

function DocumentPageBody({ documentId, intent, from }: DocumentPageBodyProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const navigate = useNavigate();
  const location = useLocation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canRead = hasPermission('short-rent', 'payment.read');
  const canReadBookings = hasPermission('short-rent', 'booking.read');
  const canWrite = canRead && hasPermission('short-rent', 'payment.write') && isFeatureEnabled(flags, 'fiscalDocumentIssuance');
  const canCorrect = canWrite && isFeatureEnabled(flags, 'sdiSubmission');
  const query = useFiscalDocument(canRead ? documentId : null);
  const read = documentId === null ? 'notFound' : documentsReadOf({ enabled: canRead, isError: query.isError, status: getHttpStatus(query.error), hasData: query.data !== undefined });
  const detail: FiscalDocumentDetail | undefined = read === 'ok' ? query.data : undefined;
  const [correcting, setCorrecting] = useState<Correction | null>(() => (intent === 'correct' && canCorrect ? 'rejected' : null));

  const title = detail ? documentNameOf(t, detail) : t('fiscalDocuments.detail.title');
  const purposeKey = detail ? documentPurposeKey(detail.purpose) : null;
  const sourceKey = detail ? documentSourceKey(detail.source) : null;
  const description = detail
    ? [purposeKey ? t(purposeKey) : null, sourceKey ? t(sourceKey) : detail.source, detail.issueDate ? formatDocumentDay(detail.issueDate, language) : t('fiscalDocuments.list.noDate')]
        .filter((part) => part !== null)
        .join(' · ')
    : undefined;
  const crumbs: PageCrumb[] | 'auto' = from
    ? [{ label: t('nav.bookings'), to: BOOKINGS_PATH }, { label: from.name, to: bookingPaymentPath(from.id) }, { label: title }]
    : 'auto';
  const openDocument = (id: string) => navigate(fiscalDocumentPath(id), { state: location.state });

  return (
    <div className="min-w-0 space-y-6" data-testid="fiscal-document-page">
      <PageHeader
        title={title}
        description={description}
        crumbs={crumbs}
        status={detail ? <DocumentStateBadge document={detail} showPayment={false} /> : undefined}
      />

      {!canRead || read === 'forbidden' ? (
        <p className="rounded-xl border border-border bg-card px-6 py-8 text-center text-sm text-foreground/70" data-testid="fiscal-document-page-forbidden">
          {t('fiscalDocuments.list.forbidden')}
        </p>
      ) : read === 'loading' || read === 'idle' ? (
        <p role="status" className="text-sm text-foreground/70" data-testid="fiscal-document-detail-loading">
          {t('fiscalDocuments.detail.loading')}
        </p>
      ) : read === 'notFound' ? (
        <div className="space-y-3 rounded-xl border border-border bg-card px-6 py-8 text-center" data-testid="fiscal-document-detail-gone">
          <p className="text-sm text-foreground/70">{t('fiscalDocuments.list.gone')}</p>
          <Link to={FISCAL_DOCUMENTS_PATH} className={`${LINK} text-sm`}>
            {t('fiscalDocuments.bookingCard.open')}
          </Link>
        </div>
      ) : read === 'failed' ? (
        <ErrorState title={t('fiscalDocuments.detail.loadError')} error={query.error} onRetry={() => void query.refetch()} />
      ) : detail && correcting !== null && canCorrect ? (
        <InfoCard icon={kindIconOf(detail.kind)} title={t('fiscalDocuments.correction.description')} data-testid="fiscal-document-detail" data-correcting={correcting}>
          <DocumentCorrectionStep
            documentId={detail.id}
            mode={correcting}
            onClose={() => setCorrecting(null)}
            onOpenDocument={(id) => {
              setCorrecting(null);
              openDocument(id);
            }}
          />
        </InfoCard>
      ) : detail ? (
        <div className="@container min-w-0" data-testid="fiscal-document-detail">
          <div className="grid min-w-0 items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
            <div className="min-w-0 space-y-4">
              <InfoCard icon={kindIconOf(detail.kind)} title={t('fiscalDocuments.page.summary')} data-testid="fiscal-document-summary">
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-6 gap-y-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-3xl font-semibold tabular-nums tracking-tight" data-testid="fiscal-document-detail-total">
                      {formatDocumentAmount(detail.total, detail.currency, language)}
                    </p>
                    {detail.recipientName ? (
                      <p className="break-words text-sm text-foreground/70" data-testid="fiscal-document-detail-recipient">
                        {t('fiscalDocuments.detail.recipient', { name: detail.recipientName })}
                      </p>
                    ) : null}
                  </div>
                  <PaymentBlock detail={detail} language={language} />
                </div>
                <DocumentActionBar
                  document={detail}
                  flags={flags}
                  canWrite={canWrite}
                  onChanged={(_id, change) => {
                    if (change === 'discarded') navigate(FISCAL_DOCUMENTS_PATH);
                  }}
                />
              </InfoCard>

              <InfoCard icon={ListChecks} title={t('fiscalDocuments.page.content')} data-testid="fiscal-document-content">
                <LinesBlock detail={detail} language={language} />
                <VatBlock detail={detail} language={language} />
                <TotalsBlock detail={detail} language={language} />
              </InfoCard>

              {detail.status === 'Draft' && detail.replacesDocumentId && canCorrect ? (
                <div className="rounded-xl border border-border bg-card p-4">
                  <Block title={t('fiscalDocuments.correction.replacement.title')} testId="fiscal-document-replacement">
                    <p className="text-sm text-foreground/70">{t('fiscalDocuments.correction.replacement.body')}</p>
                    <Button type="button" size="sm" onClick={() => setCorrecting('replacement')} data-testid="fiscal-document-continue-correction">
                      {t('fiscalDocuments.correction.replacement.continue')}
                    </Button>
                  </Block>
                </div>
              ) : null}

              <div className="rounded-xl border border-border bg-card p-4 empty:hidden">
                <DocumentSdiPanel document={detail} flags={flags} canWrite={canWrite} onCorrect={() => setCorrecting('rejected')} />
              </div>
            </div>

            <aside className="min-w-0 space-y-4">
              {detail.bookingId ? <BookingCard bookingId={detail.bookingId} canReadBookings={canReadBookings} /> : null}
              <RelatedDocuments current={detail} enabled variant="card" linkState={location.state} />
              <div className="rounded-xl border border-border bg-card p-4 empty:hidden">
                <IssuerBlock detail={detail} />
              </div>
            </aside>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function FiscalDocumentPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const [params] = useSearchParams();
  const location = useLocation();
  const id = documentIdOf(documentId);

  return (
    <AppShell>
      <DocumentPageBody key={id ?? 'none'} documentId={id} intent={documentIntentOf(params.get('step'))} from={fromBookingOf(location.state)} />
    </AppShell>
  );
}
