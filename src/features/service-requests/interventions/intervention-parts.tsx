import { closedWithRefund } from '../refund-closure';
import { responseDeadline } from './response-deadline';
import { HostPriceBreakdown } from '../host-price-breakdown';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Phone } from 'lucide-react';
import { Monogram } from '@/components/shared/monogram';
import { PhotoGallery, PhotoThumbButton, type PhotoThumbProps } from '@/components/shared/photo-gallery';
import { WhatsAppButton } from '@/components/shared/whatsapp-button';
import { Timeline } from '@/components/shared/timeline/timeline';
import { FACT_LINK, Fact, Facts } from '@/features/bookings/components/booking-facts';
import { propertyPath } from '@/features/properties/properties-paths';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { useWorkPhoto } from '@/queries/use-service-requests';
import type { ServiceRequest, ServiceRequestWorkPhoto } from '@/types/service-request';
import { historyEvents, priceText, whenText } from '../long-rent/long-rent-request-model';
import { paymentModeKey, phoneHref, placeLabel, priceBasisKey, stayLabel, whatsAppMessage, whatsAppPhoneOf } from './intervention-model';

const URGENCY_KEYS = {
  Normal: 'serviceRequest.urgencyNormal',
  High: 'serviceRequest.urgencyHigh',
  Emergency: 'serviceRequest.urgencyEmergency',
} as const;

export function InterventionFacts({ request, compact = false }: { request: ServiceRequest; compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const when = whenText(request, language, t, true);
  const price = priceText(request, language);
  const basisKey = closedWithRefund(request) ? 'serviceDispute.originalAmount' : priceBasisKey(request);
  const paymentKey = paymentModeKey(request);
  const urgency = URGENCY_KEYS[request.urgency];
  const deadline = !request.quote && responseDeadline(request, language, t);
  const stay = request.stay;
  const place = placeLabel(request, t);

  return (
    <Facts>
      {request.createdByCleaningRoutine && <Fact label={t('workQueue.origin')}>{t('workQueue.fromRoutine')}</Fact>}
      {deadline && <Fact label={t('workQueue.deadline')}>{deadline}</Fact>}
      <Fact label={t('longRentRequests.detail.type')}>{getServiceCategoryLabel(request.category, t)}</Fact>
      {request.kind === 'Quote' ? <Fact label={t('interventions.kind.label')}><span data-testid="intervention-fact-kind">{t('interventions.kind.QuoteLong')}</span></Fact> : null}
      {request.serviceName?.trim() ? <Fact label={t('longRentRequests.detail.service')}>{request.serviceName.trim()}</Fact> : null}
      {request.propertyId ? (
        <Fact label={t('longRentRequests.detail.property')}>
          <Link to={propertyPath(request.propertyId)} className={FACT_LINK}>
            {place}
          </Link>
        </Fact>
      ) : (
        <Fact label={t('serviceRequest.place.where')}>
          <span data-testid="intervention-fact-no-property">{place}</span>
        </Fact>
      )}
      {stay ? (
        <Fact label={t('interventions.detail.stay')}>
          <Link to={`/app/short-rent/bookings/${stay.bookingId}`} className={FACT_LINK} data-testid="intervention-stay-link">
            {stayLabel(stay, language, t)}
          </Link>
        </Fact>
      ) : null}
      <Fact label={t('longRentRequests.detail.when')}>{[when.day, when.time].filter(Boolean).join(' · ') || t('interventions.list.noTime')}</Fact>
      {compact ? null : <Fact label={t('longRentRequests.detail.urgency')}>{urgency ? t(urgency) : request.urgency}</Fact>}
      <Fact label={t('longRentRequests.detail.price')}>
        {price ? (
          <>
            {price}
            {basisKey ? <span className="text-foreground/70"> · {t(basisKey)}</span> : null}
            <HostPriceBreakdown request={request} />
          </>
        ) : (
          t('longRentRequests.detail.priceTbd')
        )}
      </Fact>
      {paymentKey && !compact ? <Fact label={t('longRentRequests.detail.payment')}>{t(paymentKey)}</Fact> : null}
      {request.notes?.trim() ? (
        <Fact label={t('longRentRequests.detail.notes')}>
          <span className="whitespace-pre-wrap">{request.notes.trim()}</span>
        </Fact>
      ) : null}
      {request.completionNotes?.trim() ? (
        <Fact label={t('longRentRequests.detail.supplierNotes')}>
          <span className="whitespace-pre-wrap">{request.completionNotes.trim()}</span>
        </Fact>
      ) : null}
    </Facts>
  );
}

export function InterventionSupplier({ request }: { request: ServiceRequest }) {
  const { t, i18n } = useTranslation();
  const contact = request.supplierContact;
  const phone = contact?.phone?.trim();
  const email = contact?.email?.trim();
  const name = request.supplierName?.trim();

  return (
    <Facts>
      <Fact label={t('longRentRequests.detail.supplier')}>
        {name ? (
          <span className="inline-flex min-w-0 items-center gap-2">
            <Monogram name={name} className="size-7 rounded-lg text-[0.65rem]" />
            <span className="min-w-0 break-words">{name}</span>
          </span>
        ) : (
          t('longRentRequests.detail.supplierFallback')
        )}
      </Fact>
      {phone ? (
        <Fact label={t('interventions.detail.phone')}>
          <span className="flex flex-col items-start gap-2">
            <a href={phoneHref(phone)} className={FACT_LINK} data-testid="intervention-supplier-phone">
              <Phone aria-hidden="true" className="mr-1.5 size-4 shrink-0" />
              {phone}
            </a>
            <WhatsAppButton phone={whatsAppPhoneOf(request)} message={whatsAppMessage(request, i18n.language, t)} size="sm" testId="intervention-supplier-whatsapp" />
          </span>
        </Fact>
      ) : null}
      {email ? (
        <Fact label={t('interventions.detail.email')}>
          <a href={`mailto:${email}`} className={FACT_LINK} data-testid="intervention-supplier-email">
            {email}
          </a>
        </Fact>
      ) : null}
    </Facts>
  );
}

export function InterventionHistory({ request, limit = Infinity }: { request: ServiceRequest; limit?: number }) {
  const { t } = useTranslation();
  return (
    <Timeline
      events={historyEvents(request, t)}
      order="asc"
      limit={limit}
      label={t('longRentRequests.detail.historyTitle')}
      emptyText={t('longRentRequests.detail.historyEmpty')}
      testId="intervention-history"
    />
  );
}

function WorkPhotoButton({ photo, index, count, onOpen }: PhotoThumbProps<ServiceRequestWorkPhoto>) {
  const { t } = useTranslation();
  const { data: src, isError } = useWorkPhoto(photo.url);
  return <PhotoThumbButton src={src} failed={isError} label={t('interventions.photos.open', { index: index + 1, count })} onOpen={onOpen} />;
}

export function InterventionPhotos({
  request,
  label,
  title,
  testId = 'intervention-photos',
}: {
  request: Pick<ServiceRequest, 'workPhotos' | 'serviceName' | 'category'>;
  label?: string;
  title?: string;
  testId?: string;
}) {
  const { t } = useTranslation();
  const name = requestTitle(request, t);
  return (
    <PhotoGallery
      photos={request.workPhotos ?? []}
      Thumb={WorkPhotoButton}
      label={label ?? t('interventions.photos.title')}
      title={title ?? t('interventions.photos.title')}
      description={name}
      alt={t('interventions.photos.alt', { title: name })}
      testId={testId}
    />
  );
}
