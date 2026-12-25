import { BookingTimelineSection } from './booking-timeline-section';
import { activeStayRoutines } from '../lib/booking-routines';
import { useBookingTimeline } from '@/queries/use-bookings';
import { useRoutines } from '@/queries/routines';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bed, Brush, ExternalLink, History, Lock, LogIn, LogOut, Mail, MapPin, MessageSquareQuote, Moon, Phone, Tag, Workflow, type LucideIcon } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useScrollIntoView } from '@/hooks/use-scroll-into-view';
import { useTranslation } from 'react-i18next';
import { useProperty } from '@/queries/use-properties';
import { BookingFlows } from '@/features/agents/places/booking-flows';
import { useAgentsOn } from '@/features/agents/use-agents-on';
import { requestInterventionPath } from '@/features/service-requests/interventions/paths';
import { InfoCard } from '@/components/shared/calm';
import { Monogram } from '@/components/shared/monogram';
import { WhatsAppButton } from '@/components/shared/whatsapp-button';
import { guestStayMessage } from '@/lib/whatsapp-messages';
import { Button } from '@/components/ui/button';
import { ServiceRequestsCard } from '@/features/service-requests/components/service-requests-card';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { displayableMediaUrls } from '@/lib/media-url';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { formatDateTime } from '@/lib/utils';
import { useServiceRequests } from '@/queries/use-service-requests';
import type { Booking } from '@/types';
import type { BookingFlowSettings } from '@/types/booking-flow.types';
import { bookingNights, stayDateOf } from '../lib/booking-price';
import { isNoShow } from '../lib/stay-actions';
import { bookingCanEdit, channelGuidanceOf } from '../lib/booking-change';
import { bookingChannelText, bookingSourceName } from '../lib/ota-stay';
import { cancellationTermsText, guestLanguageText } from '../lib/cancellation-terms';
import { BookingScheduledMessages } from './booking-scheduled-messages';
import { BookingSourceValue, FACT_LINK } from './booking-facts';
import { clockOf } from '../lib/clock-of';
import { BookingPaymentGlance } from './booking-payment-glance';
import { OriginBadgeBesideLogo } from './booking-origin-badge';
import { BookingReviewsSection } from './booking-reviews-section';
import { OtaChangeGuidance } from './ota-change-guidance';
import { BookingChannelNotes } from '../workspace/booking-channel-notes';
import { bookingGuestsText, minorAgesOf } from '../lib/booking-guests';
import { channelExtranetUrl } from '../lib/channel-extranet';
import { useBookingGuestSlots } from '@/queries/use-booking-workspace';
import { formatPhone } from '@/lib/phone-format';
import { DetailRow, DetailRows } from './detail-rows';
import { NoteBox } from './note-box';
import { PropertyCode } from '@/features/properties/components/property-code';

interface BookingStayTabProps {
  booking: Booking;
  nextStep?: ReactNode;
  flow?: Pick<BookingFlowSettings, 'arrivalMode' | 'departureMode'>;
  /** What the guest asked for or bought from the portal: with the workspace it has no tab of its own. */
  guestExtras?: ReactNode;
  /** The scheduled messages are shown next to the conversation instead. */
  withoutScheduled?: boolean;
}

export function BookingStayTab({ booking, nextStep, flow, guestExtras, withoutScheduled = false }: BookingStayTabProps) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const [params] = useSearchParams();
  const showHistory = params.get('tab') === 'history';
  const historyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (showHistory) historyRef.current?.scrollIntoView?.({ block: 'start' });
  }, [showHistory, booking.id]);
  const canReadProperty = hasPermission('short-rent', 'property.read');
  const requestsRef = useScrollIntoView(params.get('focus') === 'requests');
  const scheduledRef = useScrollIntoView(params.get('section') === 'scheduled' || params.get('focus') === 'scheduled');
  const property = useProperty(canReadProperty ? booking.propertyId : '').data;
  const directBooking = useCommercialModule('direct-booking');
  const operations = useCommercialModule('operations');
  const canOpenInterventions = operations && canReadProperty;
  const serviceRequests = useServiceRequests(canOpenInterventions ? { bookingId: booking.id, pageSize: 50 } : undefined);
  const canManageSupplierRequests = hasPermission('short-rent', 'property.write');
  const canRequestSupplier = hasPermission('short-rent', 'servicerequest.write') && booking.status !== 'Cancelled';
  const hasCleaning = serviceRequests.data?.items.some(request =>
    request.category === 'cleaning' && request.status !== 'Annullato' && request.status !== 'Rifiutato');
  const cleaningAction = canRequestSupplier ? (
    <div className="flex flex-wrap items-center gap-2">
      {!hasCleaning && <Button asChild size="sm" variant="outline" className="pointer-coarse:min-h-11">
        <Link to={requestInterventionPath(booking.propertyId, { bookingId: booking.id, type: 'cleaning' })} data-testid="booking-request-cleaning">
          <Brush aria-hidden="true" className="size-4" />{t('requestWizard.housekeeping.request')}
        </Link>
      </Button>}
      <Button asChild size="sm" variant="outline" className="pointer-coarse:min-h-11">
        <Link to={requestInterventionPath(booking.propertyId, { bookingId: booking.id })}>{t('requestWizard.housekeeping.other')}</Link>
      </Button>
    </div>
  ) : undefined;
  const canWrite = hasPermission('short-rent', 'booking.write');
  const canRead = hasPermission('short-rent', 'booking.read');
  const modifyGuidance = canWrite ? channelGuidanceOf(booking.changeOptions, 'modify') : null;
  const cancelGuidance = canWrite ? channelGuidanceOf(booking.changeOptions, 'cancel') : null;
  const editLock =
    canWrite && !modifyGuidance && booking.canEdit && !booking.canEdit.allowed && booking.canEdit.reason !== 'Cancelled' ? booking.canEdit.reason : null;

  const slots = useBookingGuestSlots(booking.id, flags.bookingWorkspace && flags.bookingGuestSlots && canRead && (booking.numberOfChildren ?? 0) > 0).data;
  const minorAges = minorAgesOf(booking, slots?.slots);
  const channelText = bookingChannelText(booking, t);
  const guest = booking.guest;
  const timeline = useBookingTimeline(canRead ? booking.id : '');
  const linkedRequests = new Set(canOpenInterventions && canRead && timeline.isSuccess
    ? timeline.data.events.map(event => event.data.serviceRequestId) : []);
  const requests = serviceRequests.data;
  const visibleRequests = requests?.items.filter(request => !request.createdByCleaningRoutine || !linkedRequests.has(request.id));
  const guestName = [guest?.firstName, guest?.lastName].filter(Boolean).join(' ') || t('compliance.checkout.guestFallback');
  const country = guest?.country && /^[a-z]{2}$/i.test(guest.country)
    ? new Intl.DisplayNames([i18n.language], { type: 'region' }).of(guest.country.toUpperCase())
    : guest?.country;
  const languageText = booking.guestLanguage ? guestLanguageText(booking.guestLanguage, t, i18n.language) : null;
  const cancellation = booking.cancellationPolicy && booking.status !== 'Cancelled' ? cancellationTermsText(booking.cancellationPolicy, t, i18n.language) : null;
  const propertyName = booking.propertyName || property?.name || t('booking.detailPage.openProperty');
  const location = [property?.address, property?.city].map((part) => part?.trim()).filter(Boolean).join(', ');
  const upcoming = canRead && !isNoShow(booking) && stayDateOf(booking.checkOutDate) >= todayInRome();
  const autoArrival = upcoming && booking.status === 'Confirmed' && flow?.arrivalMode === 'Automatic';
  const autoDeparture = upcoming && (booking.status === 'CheckedIn' || autoArrival) && flow?.departureMode === 'Automatic';
  const agreedIn = clockOf(booking.agreedCheckInTime);
  const agreedOut = clockOf(booking.agreedCheckOutTime);
  const expectedIn = clockOf(booking.expectedArrivalTime);
  const checkInFrom = clockOf(property?.checkInFrom);
  const checkOutBy = clockOf(property?.checkOutBy);

  const scheduled = flags.scheduledMessages && canRead && !withoutScheduled;
  const noRequests = visibleRequests?.length === 0 && !serviceRequests.isError;
  const showRequests = canOpenInterventions && (!noRequests || Boolean(cleaningAction));

  const channelName = bookingSourceName(booking, t);
  const arrivalNote = agreedIn ? t('booking.agreedTime', { time: agreedIn })
    : [
        checkInFrom ? t('booking.detailPage.checkInFrom', { time: checkInFrom }) : '',
        expectedIn ? t('booking.detailPage.expectedArrival', { time: expectedIn }) : '',
      ].filter(Boolean).join(' · ') || undefined;
  const nights = booking.checkInDate && booking.checkOutDate ? bookingNights(booking) : 0;

  return (
    <div className="@container min-w-0 space-y-5">
      {flags.bookingWorkspace && booking.specialRequests ? (
        <section ref={requestsRef} tabIndex={-1} aria-labelledby="stay-requests-heading" data-testid="booking-special-requests" data-guide="special-request"
          className="flex min-w-0 scroll-mt-20 items-start gap-3 rounded-lg border border-warning-border bg-warning-soft px-4 py-3 text-warning-foreground outline-none focus:outline-2 focus:outline-offset-4 focus:outline-ring">
          <MessageSquareQuote aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0 text-sm">
            <h2 id="stay-requests-heading" className="font-semibold">{t('booking.detail.specialRequests')}</h2>
            <p className="mt-0.5 whitespace-pre-line break-words text-foreground">{booking.specialRequests}</p>
          </div>
        </section>
      ) : null}
      <div
        className="grid min-w-0 items-start gap-5 @4xl:grid-cols-[minmax(0,1.7fr)_minmax(20rem,1fr)] @4xl:grid-rows-[auto_1fr]"
        data-testid="booking-stay-overview"
      >
        <div className="min-w-0 space-y-5">
          <InfoCard divided icon={Bed} title={t('booking.detailPage.stayTitle')}
            action={canWrite && bookingCanEdit(booking) ? { label: t('booking.detailPage.editStay'), href: `/app/short-rent/bookings/${booking.id}/edit`, testId: 'booking-stay-edit' } : undefined}>
            <div className="flex min-w-0 items-start gap-3.5">
              <StayCover photoUrls={property?.photoUrls} />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <PropertyCode code={booking.propertyShortCode} />
                  <span className="min-w-0 break-words text-base font-semibold leading-tight max-md:text-[0.8125rem]">
                    {canReadProperty ? <Link to={`/app/short-rent/properties/${booking.propertyId}`} className={FACT_LINK}>{propertyName}</Link> : propertyName}
                  </span>
                </div>
                {location ? (
                  <p className="mt-1.5 flex min-w-0 items-start gap-1.5 text-[0.8125rem] text-foreground/70">
                    <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                    <span className="min-w-0 break-words">{location}</span>
                  </p>
                ) : null}
                {nights > 0 && !flags.bookingWorkspace ? (
                  <p className="mt-1 flex items-center gap-1.5 text-[0.8125rem] text-foreground/70">
                    <Moon aria-hidden="true" className="size-3.5 shrink-0" />{t('booking.list.nights', { count: nights })}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="grid min-w-0 grid-cols-2 gap-2 md:gap-3">
              <StayDay icon={LogIn} label={t('booking.detail.checkIn')} value={booking.checkInDate} automatic={autoArrival} time={arrivalNote} />
              <StayDay icon={LogOut} label={t('booking.detail.checkOut')} value={booking.checkOutDate} automatic={autoDeparture} time={agreedOut ? t('booking.agreedTime', { time: agreedOut }) : checkOutBy ? t('booking.detailPage.checkOutBy', { time: checkOutBy }) : undefined} />
            </div>
            <DetailRows>
              <DetailRow label={t('booking.detailPage.guests')}>{bookingGuestsText(booking, t, minorAges)}</DetailRow>
              {booking.specialRequests && !flags.bookingWorkspace ? (
                <DetailRow label={t('booking.detailPage.requests')} testId="booking-special-requests" data-guide="special-request" focusRef={requestsRef}>
                  <span className="whitespace-pre-line font-normal">{booking.specialRequests}</span>
                </DetailRow>
              ) : null}
              {cancellation ? <DetailRow label={t('booking.detailPage.cancellation.label')} testId="booking-cancellation-terms">{cancellation}</DetailRow> : null}
            </DetailRows>
            {booking.status === 'Cancelled' && booking.cancellationNote ? (
              <p className="rounded-md border border-danger-border bg-danger-soft px-3.5 py-2.5 text-sm" data-testid="booking-cancellation-note">
                <span className="block font-semibold">{t('booking.detailPage.cancellationNote')}</span>
                {booking.cancellationNote}
              </p>
            ) : null}
            {editLock ? (
              <NoteBox icon={Lock}>
                <p className="text-sm" data-testid="booking-edit-locked" data-reason={editLock}>
                  {t(`booking.detailPage.editLocked.${editLock}`)}
                </p>
              </NoteBox>
            ) : null}
            {modifyGuidance || cancelGuidance ? (
              <NoteBox icon={ExternalLink} tone="info">
                <div className="space-y-1.5" data-testid="booking-channel-guidance">
                  {modifyGuidance ? (
                    <p className="text-sm">
                      {channelExtranetUrl(booking) && flags.bookingWorkspace ? (
                        <>
                          <span className="max-md:hidden">{t('booking.detailPage.changeOnChannelHere', { channel: channelName })}</span>
                          <span className="md:hidden">{t('booking.detailPage.changeOnChannelInMenu', { channel: channelName })}</span>
                        </>
                      ) : t('booking.detailPage.changedOnChannel', { channel: channelName })}
                    </p>
                  ) : null}
                  <details>
                    <summary className="w-fit cursor-pointer rounded-sm text-xs font-semibold focus-visible:outline-2 focus-visible:outline-ring">{t('booking.detailPage.askTheGuest')}</summary>
                    <div className="mt-1.5 space-y-1.5">
                      {modifyGuidance ? <OtaChangeGuidance action="modify" channel={modifyGuidance.channel} className="text-inherit" /> : null}
                      {cancelGuidance ? <OtaChangeGuidance action="cancel" channel={cancelGuidance.channel} className="text-inherit" /> : null}
                    </div>
                  </details>
                </div>
              </NoteBox>
            ) : null}
          </InfoCard>
          {nextStep && <div className="rounded-lg border bg-card px-4 py-3 empty:hidden sm:px-5">{nextStep}</div>}
          {guestExtras}
          {flags.bookingWorkspace && <BookingChannelNotes booking={booking} />}
          {operations && !showRequests && cleaningAction && <InfoCard divided icon={Brush} title={t('booking.detailPage.servicesTitle')} aside={cleaningAction} />}
          {operations && showRequests && (
            <ServiceRequestsCard
              icon={Brush}
              divided
              compact={false}
              heading={t('booking.detailPage.servicesTitle')}
              query={{ ...serviceRequests, data: requests && visibleRequests ? { ...requests, items: visibleRequests } : undefined }}
              emptyText={t('serviceRequest.emptyForStay')}
              canManage={canManageSupplierRequests}
              testId="booking-service-requests"
              action={cleaningAction}
            />
          )}
          <BookingRoutines booking={booking} />
          {canRead && (
            <div ref={historyRef} className="min-w-0 scroll-mt-6">
              {flags.bookingWorkspace ? (
                <InfoCard divided icon={History} title={t('booking.detailPage.latestActivity')}
                  action={{ label: t('booking.detailPage.openHistory'), href: '?tab=history', testId: 'booking-open-history' }}>
                  <BookingTimelineSection view="latest" booking={booking} timeline={timeline} currency={booking.currency} canOpenInterventions={canOpenInterventions} />
                </InfoCard>
              ) : (
                <InfoCard divided icon={History} title={t('booking.stayHistory')}>
                  <BookingTimelineSection booking={booking} timeline={timeline} currency={booking.currency} canOpenInterventions={canOpenInterventions} />
                </InfoCard>
              )}
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-5 @4xl:col-start-2 @4xl:row-span-2 @4xl:row-start-1">
          <BookingPaymentGlance booking={booking} />
          {guest ? (
            <section className="min-w-0 rounded-lg border bg-card" aria-labelledby="stay-guest-heading">
              <h2 id="stay-guest-heading" className="px-4 pt-3 text-base font-semibold sm:px-5 md:border-b md:border-[var(--stone-100)] md:py-3 md:text-xs md:uppercase md:tracking-wide md:text-foreground/65">{t('booking.detailPage.guestInformationTitle')}</h2>
              <div className="space-y-3 px-4 py-4 max-md:pt-2.5 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <Monogram name={guestName} className="size-11 rounded-full bg-primary-soft text-sm text-primary-text" />
                  <div className="min-w-0">
                    <p className="break-words text-[0.9375rem] font-semibold leading-tight">{guestName}</p>
                    {country || languageText ? (
                      <p className="mt-0.5 text-[0.8125rem] text-foreground/70">
                        {country ? <span><span className="sr-only">{t('booking.detail.guestCountry')} </span>{country}</span> : null}
                        {country && languageText ? <span aria-hidden="true"> · </span> : null}
                        {languageText ? <span data-testid="booking-guest-language">{languageText}</span> : null}
                      </p>
                    ) : null}
                  </div>
                </div>
                {guest.email || guest.phone ? (
                  <ul className="space-y-1 text-sm">
                    {guest.email ? <ContactLine icon={Mail}><a href={`mailto:${guest.email}`} className={FACT_LINK}>{guest.email}</a></ContactLine> : null}
                    {guest.phone ? <ContactLine icon={Phone}><a href={`tel:${guest.phone}`} className={FACT_LINK}>{formatPhone(guest.phone)}</a></ContactLine> : null}
                  </ul>
                ) : null}
                <WhatsAppButton
                  phone={guest.phone}
                  message={guestStayMessage({ ...booking, firstName: guest.firstName }, i18n.language, t)}
                  className="w-full"
                  testId="booking-guest-whatsapp"
                />
              </div>
            </section>
          ) : null}

          <InfoCard divided icon={Tag} title={t('booking.detailPage.referenceDetails')} data-testid="booking-stay-reference">
            <DetailRows spread>
              {booking.bookingCode ? <DetailRow mono label={t('booking.detailPage.code')}>{booking.bookingCode}</DetailRow> : null}
              {booking.source ? (
                <DetailRow label={t('booking.detailPage.source')}>
                  <BookingSourceValue booking={booking} />
                  {channelText ? (
                    <span className="block text-sm font-normal text-foreground/70" data-testid="booking-detail-channel">
                      {channelText}
                    </span>
                  ) : null}
                  <OriginBadgeBesideLogo booking={booking} className="mt-1 flex w-fit" />
                </DetailRow>
              ) : null}
              {booking.externalCode ? <DetailRow mono label={t('booking.detailPage.channelCode')}>{booking.externalCode}</DetailRow> : null}
              <DetailRow label={t('booking.detailPage.created')}>{formatDateTime(booking.createdAt)}</DetailRow>
              <DetailRow label={t('booking.detailPage.lastUpdated')}>{formatDateTime(booking.updatedAt)}</DetailRow>
            </DetailRows>
          </InfoCard>
        </div>

        <div className="min-w-0 space-y-5 empty:hidden @4xl:col-start-1 @4xl:row-start-2">
          {directBooking && <BookingReviewsSection booking={booking} canWrite={canWrite} />}
          {scheduled ? <div ref={scheduledRef} data-guide="scheduled-messages" tabIndex={-1} className="min-w-0 scroll-mt-20 outline-none"><BookingScheduledMessages booking={booking} canWrite={canWrite} /></div> : null}
        </div>
      </div>
    </div>
  );
}

function StayDay({ icon: Icon, label, value, time, automatic }: { icon: LucideIcon; label: string; value: string; time?: string; automatic: boolean }) {
  const { t, i18n } = useTranslation();
  const day = stayDateOf(value);
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-md px-3 py-2.5 max-md:border md:bg-info-soft md:px-3.5 md:py-3">
      <Icon aria-hidden="true" strokeWidth={1.75} className="mt-px size-[18px] shrink-0 text-info-foreground max-md:hidden" />
      <div className="min-w-0">
        <p className="text-xs text-foreground/70 md:font-semibold md:uppercase md:tracking-wide md:text-info-foreground">{label}</p>
        <p className="break-words text-xl font-semibold leading-snug md:text-base">
          <time dateTime={day}>{formatStayDate(day, i18n.language, day.startsWith(todayInRome().slice(0, 4)) ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</time>
        </p>
        {time ? <p className="text-xs text-foreground/70">{time}</p> : null}
        {automatic && <p className="text-xs text-foreground/70">{t('bookingFlow.automaticRegistration')}</p>}
      </div>
    </div>
  );
}

function StayCover({ photoUrls }: { photoUrls: readonly string[] | undefined }) {
  const cover = displayableMediaUrls(photoUrls)[0];
  const [failed, setFailed] = useState<string>();
  if (!cover || failed === cover) return null;
  return <img src={cover} alt="" onError={() => setFailed(cover)} className="h-16 w-24 shrink-0 rounded-md bg-primary-soft object-cover" />;
}

function ContactLine({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex min-h-8 min-w-0 items-center gap-2.5">
      <Icon aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0 text-foreground/65" />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

export function BookingRoutines({ booking }: { booking: Booking }) {
  return useAgentsOn().on ? <BookingFlows booking={booking} /> : <ActiveRoutines booking={booking} />;
}

function ActiveRoutines({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canReadProperty = hasPermission('short-rent', 'property.read');
  const canManageSupplierRequests = hasPermission('short-rent', 'property.write');
  const ai = useCommercialModule('ai');
  const canSeeRoutines = ai && flags.routines && canReadProperty;
  const canManageRoutines = canSeeRoutines && canManageSupplierRequests && hasPermission('short-rent', ORG_BILLING_ADMIN_PERMISSION);
  const routines = useRoutines(canSeeRoutines);
  const activeRoutines = canSeeRoutines && routines.isSuccess ? activeStayRoutines(routines.data, booking) : [];

  if (!canSeeRoutines || routines.isLoading || (!canManageRoutines && !activeRoutines.length && !routines.isError)) return null;
  return (
    <InfoCard divided icon={Workflow} data-testid="booking-routines"
      title={t(routines.isError || activeRoutines.length ? 'booking.activeRoutines' : 'booking.noActiveRoutines')}
      action={canManageRoutines ? { label: t('booking.manageRoutines'), href: '/app/short-rent/automations' } : undefined}>
      {routines.isError ? <p role="alert" className="text-sm">{t('routines.loadError')}</p> : activeRoutines.length > 0 ? (
        <ul className="divide-y divide-[var(--stone-100)] text-sm">
          {activeRoutines.map((routine) => <li key={routine.id} className="break-words py-2 first:pt-0 last:pb-0">{routine.name}</li>)}
        </ul>
      ) : null}
    </InfoCard>
  );
}
