import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Check } from 'lucide-react';
import { Monogram } from '@/components/shared/monogram';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { requestTitle, requestWhen } from '@/features/supplier/requests/request-model';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { cn } from '@/lib/utils';
import { formatWorkDuration } from '@/lib/work-duration';
import { formatRomeDateTime, romeDateOf, todayInRome } from '@/lib/stay-dates';
import { useMarkLongRentServiceRequestPaid, useMarkServiceRequestPaid } from '@/queries/use-service-requests';
import type { ServiceRequest, ServiceRequestContextKey } from '@/types/service-request';
import { interventionPath } from '../interventions/paths';
import { needsAuthorization } from '../prepayment';
import { hasReplacement, suppliersThatRejected, WAITING_HINT_KEYS } from '../lib/request-history';
import { lastStep } from '../lib/request-list';
import { isWithoutProperty, noPropertyLabel } from '../lib/place';
import { cancellationReasonText, isClosedRequest, whenText } from '../long-rent/long-rent-request-model';
import { longRentRequestPath } from '../long-rent/paths';
import { MarkPaidDialog } from './mark-paid-dialog';
import { CategoryMark } from '@/features/marketplace/components/category-mark';
import { ServiceRequestForm } from './service-request-form';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import { usePropertyPhotoMap } from '@/queries/use-property-photo-map';

const STEP_DAY_TIME: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };

const OPEN =
  'group/open flex min-h-11 min-w-0 flex-col justify-center rounded-md text-left outline-hidden ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

export interface ServiceRequestRowProps {
  request: ServiceRequest;
  requests: readonly ServiceRequest[];
  context: ServiceRequestContextKey;
  showStay: boolean;
  showProperty: boolean;
  canManage: boolean;
  compact?: boolean;
  /** Among the cards of a booking: what and when on the first line, who does it on the second. */
  inStay?: boolean;
  onOpenDetail: (request: ServiceRequest, event: MouseEvent<HTMLAnchorElement>) => void;
}

function stepMoment(instant: string | null, language: string): string {
  if (!instant) return '';
  const sameYear = romeDateOf(instant).slice(0, 4) === todayInRome().slice(0, 4);
  return formatRomeDateTime(instant, language, sameYear ? STEP_DAY_TIME : { ...STEP_DAY_TIME, year: 'numeric' });
}

function rejectionReasonOf(request: ServiceRequest): string | null {
  const entry = request.history?.find((step) => step.status === 'Rifiutato');
  return (entry?.reason ?? request.rejectionReason)?.trim() || null;
}

function cancellationReasonOf(request: ServiceRequest, t: TFunction): string | null {
  const entry = request.history?.find((step) => step.status === 'Annullato');
  return cancellationReasonText(entry?.reason ?? request.cancellationReason, t);
}

function byText(actor: string | null, t: TFunction): string | null {
  return actor === 'Host' || actor === 'Supplier' || actor === 'System' ? t(`serviceRequest.list.by.${actor}`) : null;
}

export function ServiceRequestRow({ request, requests, context, showStay, showProperty, canManage, compact = false, inStay = false, onOpenDetail }: ServiceRequestRowProps) {
  const { t, i18n } = useTranslation();
  const markStayPaid = useMarkServiceRequestPaid();
  const markLongRentPaid = useMarkLongRentServiceRequestPaid();
  const markPaid = context === 'long-rent' ? markLongRentPaid : markStayPaid;
  const [confirmingPaid, setConfirmingPaid] = useState(false);
  const [reRequesting, setReRequesting] = useState(false);

  const automated = context === 'short-rent' && request.createdByCleaningRoutine === true;
  const closed = isClosedRequest(request.status);
  const category = getServiceCategoryLabel(request.category, t);
  const replaced = request.status === 'Rifiutato' && hasReplacement(request, requests);
  const supplier = request.supplierName?.trim();
  const waitingKey = request.status === 'Completato' && (request.requiresPrepayment || request.paymentMode === 'Online')
    ? 'serviceAuthorization.completed'
    : needsAuthorization(request) && (request.quote || request.price?.amountCents)
      ? 'serviceAuthorization.title'
      : WAITING_HINT_KEYS[request.status];

  const stayWhen = requestWhen(request, i18n.language);
  const when = whenText(request, i18n.language, t);
  const whenLine = [when.day, when.time].filter(Boolean).join(' · ');
  const step = lastStep(request);
  const closing = [byText(step.actor, t), stepMoment(step.at, i18n.language)].filter(Boolean).join(' · ');
  const placeless = !closed && showProperty && isWithoutProperty(request) ? noPropertyLabel(request, t) : null;
  const propertyName = !closed && showProperty && !placeless ? request.propertyName?.trim() : null;
  const propertyPhotos = usePropertyPhotoMap(!!propertyName);
  const detail = closed ? closing : whenLine || t('serviceRequest.list.noTime');

  const rejection = request.status === 'Rifiutato' ? rejectionReasonOf(request) : null;
  const cancellation = request.status === 'Annullato' ? cancellationReasonOf(request, t) : null;

  return (
    <li className={inStay ? 'py-2 first:pt-0 last:pb-0' : 'py-3'} data-testid={`service-request-${request.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-1 basis-52 items-start gap-3">
          <CategoryMark category={request.category} className={cn('size-8 rounded-lg', inStay ? 'mt-1 md:hidden' : 'mt-1.5')} />
          <div className="min-w-0 flex-1 space-y-1">
            <Link
              to={context === 'long-rent' ? longRentRequestPath(request.id) : interventionPath(request.id)}
              onClick={(event) => onOpenDetail(request, event)}
              className={OPEN}
              data-testid={`service-request-open-${request.id}`}
            >
              {inStay ? (
                <>
                  <span className="block break-words text-sm">
                    <span className="font-semibold group-hover/open:underline">{requestTitle(request, t)}</span>
                    {stayWhen.day ? ` · ${[stayWhen.day, stayWhen.time && request.scheduledStart ? formatRomeDateTime(request.scheduledStart, i18n.language, { hour: '2-digit', minute: '2-digit' }) : null].filter(Boolean).join(', ')}` : null}
                  </span>
                  <span className="block break-words text-[0.8125rem] text-foreground/70">
                    {[supplier, stayWhen.minutes ? formatWorkDuration(stayWhen.minutes, t) : null, closed ? closing : stayWhen.day ? null : t('serviceRequest.list.noTime'), automated ? t('workQueue.fromRoutine') : null].filter(Boolean).join(' · ')}
                  </span>
                </>
              ) : null}
              {automated && !inStay && <span className="mb-1 text-xs font-medium text-muted-foreground" data-testid="automatic-cleaning">
                {t('booking.automaticCleaning')}
              </span>}
              {inStay ? null : <span className="block break-words">
                <span className="font-semibold group-hover/open:underline">{requestTitle(request, t)}</span>
                {supplier ? (
                  <span className="text-foreground/70">
                    {' · '}
                    <Monogram name={supplier} className="inline-flex size-5 rounded-full align-text-bottom text-[0.55rem]" /> {supplier}
                  </span>
                ) : null}
              </span>}
              {!inStay && (propertyName || placeless || detail) ? (
                <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm text-foreground/70">
                  {propertyName && request.propertyId ? <PropertyNameWithThumb name={propertyName} photoUrls={propertyPhotos.get(request.propertyId)} className="max-w-full" /> : null}
                  {placeless ? <span className="min-w-0 break-words" data-testid={`service-request-no-property-${request.id}`}>{placeless}</span> : null}
                  {detail ? <span className="min-w-0 break-words">{propertyName || placeless ? '· ' : ''}{detail}</span> : null}
                </span>
              ) : null}
              {automated && <span className="mt-1 text-sm font-medium text-primary-text group-hover/open:underline">
                {t('booking.openCleaning')} <span aria-hidden="true">→</span>
              </span>}
            </Link>

            {waitingKey && !compact ? (
              <p
                className={request.status === 'Completato' ? 'break-words text-sm font-medium' : 'break-words text-sm text-foreground/70'}
                data-testid={`service-request-waiting-${request.id}`}
              >
                {t(waitingKey)}
              </p>
            ) : null}

            {request.status === 'Rifiutato' ? (
              <p className="break-words text-sm" data-testid={`service-request-rejection-${request.id}`}>
                {rejection
                  ? t('serviceRequest.timeline.rejectionReason', { reason: rejection })
                  : t('serviceRequest.timeline.noRejectionReason')}
              </p>
            ) : null}

            {cancellation ? (
              <p className="break-words text-sm text-foreground/70" data-testid={`service-request-cancellation-${request.id}`}>
                {t('serviceRequest.list.cancelReason', { reason: cancellation })}
              </p>
            ) : null}

            {showStay ? (
              request.bookingId ? (
                <Link
                  to={`/app/short-rent/bookings/${request.bookingId}`}
                  className="inline-block text-xs text-primary-text hover:underline"
                  data-testid={`service-request-stay-${request.id}`}
                >
                  {t('serviceRequest.viewStay')} &#8594;
                </Link>
              ) : (
                <p className="text-xs text-foreground/70" data-testid={`service-request-no-stay-${request.id}`}>
                  {t('serviceRequest.noStayLegacy')}
                </p>
              )
            ) : null}

            {canManage && request.status === 'Completato' && !request.requiresPrepayment && request.paymentMode === 'Manual' ? (
              <div className="pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmingPaid(true)}
                  disabled={markPaid.isPending}
                  data-testid={`mark-paid-${request.id}`}
                >
                  {t('serviceRequest.markPaid')}
                </Button>
              </div>
            ) : null}

            {request.status === 'Rifiutato' ? (
              replaced ? (
                <p className="text-xs text-foreground/70" data-testid={`service-request-replaced-${request.id}`}>
                  {t('serviceRequest.timeline.alreadyReRequested')}
                </p>
              ) : canManage && request.propertyId ? (
                <div className="pt-1">
                  <Button size="sm" variant="outline" onClick={() => setReRequesting(true)} data-testid={`request-other-supplier-${request.id}`}>
                    {t('serviceRequest.requestOtherSupplier')}
                  </Button>
                </div>
              ) : null
            ) : null}
          </div>
        </div>

        {inStay && request.category === 'cleaning' && request.status === 'PresoInCarico'
          ? <StatusPill tone="success" icon={Check} className="shrink-0 max-md:ms-11">{t('serviceRequest.list.cleaningAssigned')}</StatusPill>
          : <StatusBadge kind="request" status={request.status} className="shrink-0" />}
      </div>

      {confirmingPaid && request.status === 'Completato' && !request.requiresPrepayment && request.paymentMode === 'Manual' ? (
        <MarkPaidDialog
          supplierName={request.supplierName}
          category={category}
          isPending={markPaid.isPending}
          onCancel={() => setConfirmingPaid(false)}
          onConfirm={() => markPaid.mutate(request.id, { onSuccess: () => setConfirmingPaid(false) })}
        />
      ) : null}
      {reRequesting && request.status === 'Rifiutato' && request.propertyId ? (
        <ServiceRequestForm
          propertyId={request.propertyId}
          context={context}
          bookingId={request.bookingId ?? undefined}
          preselectedCategory={request.category}
          initialNotes={request.notes ?? undefined}
          excludeSupplierOrgIds={suppliersThatRejected(request, requests)}
          mode="otherSupplier"
          open
          onOpenChange={setReRequesting}
          hideTrigger
        />
      ) : null}
    </li>
  );
}
