import { BookingTimelineSection } from './booking-timeline-section';
import { activeStayRoutines } from '../lib/booking-routines';
import { useBookingTimeline } from '@/queries/use-bookings';
import { useRoutines } from '@/queries/routines';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Brush, CalendarPlus, CalendarX2, Languages, ClipboardList, Flag, LogIn, LogOut, Mail, MapPin, MessageSquare, Moon, Phone, RefreshCw, Share2, Ticket, UsersRound, Workflow, Wrench, type LucideIcon } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useScrollIntoView } from '@/hooks/use-scroll-into-view';
import { useTranslation } from 'react-i18next';
import { useProperty } from '@/queries/use-properties';
import { requestInterventionPath } from '@/features/service-requests/interventions/paths';
import { IconFact, IconFacts, InfoCard } from '@/components/shared/calm';
import { Monogram } from '@/components/shared/monogram';
import { WhatsAppButton } from '@/components/shared/whatsapp-button';
import { guestStayMessage } from '@/lib/whatsapp-messages';
import { Button } from '@/components/ui/button';
import { ServiceRequestsCard } from '@/features/service-requests/components/service-requests-card';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { displayableMediaUrls } from '@/lib/media-url';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { cn, formatDateTime } from '@/lib/utils';
import { useServiceRequests } from '@/queries/use-service-requests';
import type { Booking } from '@/types';
import type { BookingFlowSettings } from '@/types/booking-flow.types';
import { bookingNights, stayDateOf } from '../lib/booking-price';
import { isNoShow } from '../lib/stay-actions';
import { channelGuidanceOf } from '../lib/booking-change';
import { bookingChannelText } from '../lib/ota-stay';
import { cancellationTermsText, guestLanguageText } from '../lib/cancellation-terms';
import { BookingScheduledMessages } from './booking-scheduled-messages';
import { BookingSourceValue, FACT_LINK } from './booking-facts';
import { clockOf } from '../lib/clock-of';
import { BookingOtaAmounts } from './booking-ota-amounts';
import { BookingPaymentGlance } from './booking-payment-glance';
import { OriginBadgeBesideLogo } from './booking-origin-badge';
import { BookingReviewsSection } from './booking-reviews-section';
import { OtaChangeGuidance } from './ota-change-guidance';


interface BookingStayTabProps {
  booking: Booking;
  nextStep?: ReactNode;
  flow?: Pick<BookingFlowSettings, 'arrivalMode' | 'departureMode'>;
  /** The scheduled messages are shown next to the conversation instead. */
  withoutScheduled?: boolean;
}

export function BookingStayTab({ booking, nextStep, flow, withoutScheduled = false }: BookingStayTabProps) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const [params] = useSearchParams();
  const showHistory = params.get('tab') === 'history';
  const historyRef = useRef<HTMLElement>(null);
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
      {!hasCleaning && <Button asChild size="sm" variant="outline" className="min-h-11">
        <Link to={requestInterventionPath(booking.propertyId, { bookingId: booking.id, type: 'cleaning' })} data-testid="booking-request-cleaning">
          <Brush aria-hidden="true" />{t('requestWizard.housekeeping.request')}
        </Link>
      </Button>}
      <Button asChild size="sm" variant="ghost" className="min-h-11">
        <Link to={requestInterventionPath(booking.propertyId, { bookingId: booking.id })}><Wrench aria-hidden="true" />{t('requestWizard.housekeeping.other')}</Link>
      </Button>
    </div>
  ) : undefined;
  const canWrite = hasPermission('short-rent', 'booking.write');
  const canRead = hasPermission('short-rent', 'booking.read');
  const modifyGuidance = canWrite ? channelGuidanceOf(booking.changeOptions, 'modify') : null;
  const cancelGuidance = canWrite ? channelGuidanceOf(booking.changeOptions, 'cancel') : null;
  const editLock =
    canWrite && !modifyGuidance && booking.canEdit && !booking.canEdit.allowed && booking.canEdit.reason !== 'Cancelled' ? booking.canEdit.reason : null;

  const channelText = bookingChannelText(booking, t);
  const children = booking.numberOfChildren ?? 0;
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
  const checkInFrom = clockOf(property?.checkInFrom);
  const checkOutBy = clockOf(property?.checkOutBy);

  const scheduled = flags.scheduledMessages && canRead && !withoutScheduled;
  const emptyRequests = !canOpenInterventions || (visibleRequests?.length === 0 && !serviceRequests.isError);

  return (
    <div className="@container min-w-0">
      <div
        className="grid min-w-0 items-start gap-4 @4xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] @4xl:grid-rows-[auto_1fr]"
        data-testid="booking-stay-overview"
      >
        <div className="min-w-0 space-y-3">
          <section className="min-w-0 overflow-hidden rounded-md border border-border bg-card" aria-labelledby="stay-overview-heading">
            <div className="flex min-w-0 flex-col @xl:flex-row">
              <StayCover photoUrls={property?.photoUrls} nights={booking.checkInDate && booking.checkOutDate ? bookingNights(booking) : 0} />
              <div className="min-w-0 flex-1 space-y-2 p-4 sm:space-y-4 sm:p-5">
                <div className="min-w-0">
                  <h2 id="stay-overview-heading" className="text-xs font-semibold uppercase tracking-wide text-foreground/65">{t('booking.detailPage.stayTitle')}</h2>
                  <div className="mt-1 break-words text-xl font-semibold leading-tight">
                    {canReadProperty ? <Link to={`/app/short-rent/properties/${booking.propertyId}`} className="rounded hover:underline focus-visible:outline-ring">{propertyName}</Link> : propertyName}
                  </div>
                  {location ? (
                    <p className="mt-1.5 flex min-w-0 items-start gap-1.5 text-sm text-foreground/70">
                      <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      <span className="min-w-0 break-words">{location}</span>
                    </p>
                  ) : null}
                </div>
                <div className="grid min-w-0 grid-cols-2 gap-2">
                  <StayDay icon={LogIn} tone="info" label={t('booking.detail.checkIn')} value={booking.checkInDate} automatic={autoArrival} time={agreedIn ? t('booking.agreedTime', { time: agreedIn }) : checkInFrom ? t('booking.detailPage.checkInFrom', { time: checkInFrom }) : undefined} />
                  <StayDay icon={LogOut} tone="info" label={t('booking.detail.checkOut')} value={booking.checkOutDate} automatic={autoDeparture} time={agreedOut ? t('booking.agreedTime', { time: agreedOut }) : checkOutBy ? t('booking.detailPage.checkOutBy', { time: checkOutBy }) : undefined} />
                </div>
                <p className="flex w-fit max-w-full items-center gap-2 py-1 text-sm font-medium text-success-foreground">
                  <UsersRound aria-hidden="true" className="size-4 shrink-0" />
                  <span className="min-w-0 break-words">
                    {t('booking.list.guestCount', { count: booking.numberOfGuests })}
                    {children > 0 ? ` · ${t('booking.detailPage.childrenCount', { count: children })}` : ''}
                  </span>
                </p>
                {cancellation ? (
                  <p className="flex min-w-0 items-start gap-2 text-sm" data-testid="booking-cancellation-terms">
                    <CalendarX2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/65" />
                    <span className="min-w-0 break-words"><span className="font-medium">{t('booking.detailPage.cancellation.label')}</span> {cancellation}</span>
                  </p>
                ) : null}
              </div>
            </div>
            {booking.specialRequests || (booking.status === 'Cancelled' && booking.cancellationNote) || editLock || modifyGuidance || cancelGuidance ? (
              <div className="min-w-0 space-y-3 border-t border-border px-4 py-4 sm:px-5">
                {booking.specialRequests ? (
                  <div ref={requestsRef} tabIndex={-1} data-testid="booking-special-requests" data-guide="special-request" className="flex min-w-0 scroll-mt-20 items-start gap-3 rounded-xl bg-warning-soft/60 px-3 py-3 outline-none">
                    <span aria-hidden="true" className="cz-icon-tile rounded-lg bg-card text-warning-foreground [--cz-icon-size:1rem] [--cz-icon-tile-size:2rem]">
                      <MessageSquare strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{t('booking.detail.specialRequests')}</p>
                      <p className="break-words text-sm text-foreground/85">{booking.specialRequests}</p>
                    </div>
                  </div>
                ) : null}
                {booking.status === 'Cancelled' && booking.cancellationNote ? (
                  <p className="rounded-xl bg-danger-soft/60 px-3 py-3 text-sm" data-testid="booking-cancellation-note">
                    <span className="block font-semibold">{t('booking.detailPage.cancellationNote')}</span>
                    {booking.cancellationNote}
                  </p>
                ) : null}
                {editLock ? (
                  <p className="max-w-prose text-sm text-foreground/70" data-testid="booking-edit-locked" data-reason={editLock}>
                    {t(`booking.detailPage.editLocked.${editLock}`)}
                  </p>
                ) : null}
                {modifyGuidance || cancelGuidance ? (
                  <div className="space-y-2" data-testid="booking-channel-guidance">
                    {modifyGuidance ? <OtaChangeGuidance action="modify" channel={modifyGuidance.channel} /> : null}
                    {cancelGuidance ? <OtaChangeGuidance action="cancel" channel={cancelGuidance.channel} /> : null}
                  </div>
                ) : null}
              </div>
            ) : null}
            {nextStep && <div className="border-t px-4 py-2 empty:hidden sm:px-5">{nextStep}</div>}
          </section>
          <BookingRoutines booking={booking} />
          {operations && (emptyRequests ? cleaningAction : (
            <ServiceRequestsCard
              icon={ClipboardList}
              compact={false}
              query={{ ...serviceRequests, data: requests && visibleRequests ? { ...requests, items: visibleRequests } : undefined }}
              emptyText={t('serviceRequest.emptyForStay')}
              canManage={canManageSupplierRequests}
              testId="booking-service-requests"
              action={cleaningAction}
            />
          ))}
          {canRead && (
            <section ref={historyRef} aria-labelledby="stay-history" className="scroll-mt-6 space-y-3 px-1 py-2 [&_li:not(:last-child)]:pb-3">
              <h2 id="stay-history" className="font-semibold">{t('booking.stayHistory')}</h2>
              <BookingTimelineSection booking={booking} timeline={timeline} currency={booking.currency} canOpenInterventions={canOpenInterventions} />
            </section>
          )}
        </div>

        <div className="min-w-0 space-y-4 @4xl:col-start-2 @4xl:row-span-2 @4xl:row-start-1">
          <BookingPaymentGlance booking={booking} />
          {guest ? (
            <section className="min-w-0 rounded-md border border-border bg-card p-4 sm:p-5" aria-labelledby="stay-guest-heading">
              <h2 id="stay-guest-heading" className="text-xs font-semibold uppercase tracking-wide text-foreground/65">{t('booking.detailPage.guestInformationTitle')}</h2>
              <div className="mt-3 flex min-w-0 items-center gap-3">
                <Monogram name={guestName} className="size-14 rounded-full text-base" />
                <div className="min-w-0">
                  <p className="break-words text-lg font-semibold leading-tight">{guestName}</p>
                  {country ? (
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-foreground/70">
                      <Flag aria-hidden="true" className="size-4 shrink-0" />
                      <span><span className="sr-only">{t('booking.detail.guestCountry')} </span>{country}</span>
                    </p>
                  ) : null}
                  {languageText ? (
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-foreground/70" data-testid="booking-guest-language">
                      <Languages aria-hidden="true" className="size-4 shrink-0" />
                      <span>{languageText}</span>
                    </p>
                  ) : null}
                </div>
              </div>
              {guest.email || guest.phone ? (
                <ul className="mt-4 space-y-2 text-sm">
                  {guest.email ? (
                    <ContactLine icon={Mail} tone="bg-info-soft text-info-foreground">
                      <a href={`mailto:${guest.email}`} className={FACT_LINK}>{guest.email}</a>
                    </ContactLine>
                  ) : null}
                  {guest.phone ? (
                    <ContactLine icon={Phone} tone="bg-success-soft text-success-foreground">
                      <a href={`tel:${guest.phone}`} className={FACT_LINK}>{guest.phone}</a>
                    </ContactLine>
                  ) : null}
                </ul>
              ) : null}
              <WhatsAppButton
                phone={guest.phone}
                message={guestStayMessage({ ...booking, firstName: guest.firstName }, i18n.language, t)}
                className="mt-3 w-full"
                testId="booking-guest-whatsapp"
              />
            </section>
          ) : null}

          {flags.bookingWorkspace && <BookingOtaAmounts booking={booking} />}

          <InfoCard icon={Ticket} title={t('booking.detailPage.referenceDetails')} data-testid="booking-stay-reference">
            {booking.bookingCode ? (
              <div className="min-w-0 border-b pb-2.5">
                <p className="text-xs text-foreground/70">{t('booking.detailPage.code')}</p>
                <p className="break-all font-mono text-base font-semibold">{booking.bookingCode}</p>
              </div>
            ) : null}
            <IconFacts className="space-y-3">
              {booking.source ? (
                <IconFact icon={Share2}>
                  <span className="mb-1 block text-foreground/70">{t('booking.detailPage.source')}</span>
                  <BookingSourceValue booking={booking} />
                  {channelText ? (
                    <span className="block text-sm text-foreground/70" data-testid="booking-detail-channel">
                      {channelText}
                    </span>
                  ) : null}
                  <OriginBadgeBesideLogo booking={booking} className="mt-1 flex w-fit" />
                </IconFact>
              ) : null}
              <IconFact icon={CalendarPlus}>
                <span className="text-foreground/70">{t('booking.detailPage.created')}</span> {formatDateTime(booking.createdAt)}
              </IconFact>
              <IconFact icon={RefreshCw}>
                <span className="text-foreground/70">{t('booking.detailPage.lastUpdated')}</span> {formatDateTime(booking.updatedAt)}
              </IconFact>
            </IconFacts>
          </InfoCard>

        </div>

        <div className="min-w-0 space-y-4 empty:hidden @4xl:col-start-1 @4xl:row-start-2">
          {directBooking && <BookingReviewsSection booking={booking} canWrite={canWrite} />}
          {scheduled ? <div ref={scheduledRef} data-guide="scheduled-messages" tabIndex={-1} className="min-w-0 scroll-mt-20 outline-none"><BookingScheduledMessages booking={booking} canWrite={canWrite} /></div> : null}
        </div>
      </div>
    </div>
  );
}

const STAY_DAY_TONES = {
  info: { panel: 'bg-info-soft/60', tile: 'bg-card text-info-foreground', label: 'text-info-foreground' },
  warning: { panel: 'bg-warning-soft/60', tile: 'bg-card text-warning-foreground', label: 'text-warning-foreground' },
} as const;

function StayDay({ icon: Icon, tone, label, value, time, automatic }: { icon: LucideIcon; tone: keyof typeof STAY_DAY_TONES; label: string; value: string; time?: string; automatic: boolean }) {
  const { t, i18n } = useTranslation();
  const style = STAY_DAY_TONES[tone];
  const day = stayDateOf(value);
  return (
    <div className={cn('flex min-w-0 items-center gap-3 rounded-xl px-3 py-3', style.panel)}>
      <span aria-hidden="true" className={cn('cz-icon-tile @max-3xl:!hidden rounded-full forced-colors:outline-1 [--cz-icon-size:1.125rem] [--cz-icon-tile-size:2.5rem]', style.tile)}>
        <Icon strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className={cn('text-xs font-semibold uppercase tracking-wide', style.label)}>{label}</p>
        <p className="break-words text-sm font-semibold leading-snug @xl:text-base">
          <time dateTime={day}>{formatStayDate(day, i18n.language, day.startsWith(todayInRome().slice(0, 4)) ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</time>
        </p>
        {time ? <p className="text-xs text-foreground/70">{time}</p> : null}
        {automatic && <p className="text-xs text-foreground/70">{t('bookingFlow.automaticRegistration')}</p>}
      </div>
    </div>
  );
}

function StayCover({ photoUrls, nights }: { photoUrls: readonly string[] | undefined; nights: number }) {
  const { t } = useTranslation();
  const cover = displayableMediaUrls(photoUrls)[0];
  const [failed, setFailed] = useState<string>();
  if (!cover || failed === cover) return nights > 0 ? (
    <span className="flex items-center gap-2 px-4 pt-3 text-sm font-medium text-muted-foreground @xl:self-center">
      <Moon aria-hidden="true" className="size-4" />{t('booking.list.nights', { count: nights })}
    </span>
  ) : null;
  return (
    <div className="relative h-20 shrink-0 overflow-hidden bg-primary-soft @xl:h-auto @xl:min-h-56 @xl:w-[40%]">
      <img src={cover} alt="" onError={() => setFailed(cover)} className="absolute inset-0 size-full object-cover" />
      {nights > 0 ? (
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-card/95 px-3 py-1 text-sm font-semibold shadow-sm">
          <Moon aria-hidden="true" className="size-4 shrink-0 text-primary-text" />
          {t('booking.list.nights', { count: nights })}
        </span>
      ) : null}
    </div>
  );
}

function ContactLine({ icon: Icon, tone, children }: { icon: LucideIcon; tone: string; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-3 py-1.5">
      <span aria-hidden="true" className={cn('cz-icon-tile rounded-lg [--cz-icon-size:1rem] [--cz-icon-tile-size:2rem]', tone)}>
        <Icon strokeWidth={1.75} />
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}


export function BookingRoutines({ booking }: { booking: Booking }) {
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
    <section data-testid="booking-routines" className="flex flex-wrap items-center justify-between gap-x-4 px-1 py-1 text-sm">
      <div className="min-w-0">
        {routines.isError ? <p role="alert">{t('routines.loadError')}</p> : (
          <>
            <h2 className="flex items-center gap-2 font-semibold">
              <Workflow aria-hidden="true" className="size-4 shrink-0" />
              {t(activeRoutines.length ? 'booking.activeRoutines' : 'booking.noActiveRoutines')}
            </h2>
            {activeRoutines.length > 0 && (
              <ul className="mt-1 pl-6 text-muted-foreground">
                {activeRoutines.map(routine => <li key={routine.id} className="break-words">{routine.name}</li>)}
              </ul>
            )}
          </>
        )}
      </div>
      {canManageRoutines && (
        <Link to="/app/short-rent/automations" className="inline-flex min-h-11 items-center rounded-sm font-medium text-primary-text hover:underline focus-visible:outline-ring">
          {t('booking.manageRoutines')}
        </Link>
      )}
    </section>
  );
}
