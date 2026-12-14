import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useState, type ReactNode } from 'react';
import { ArrowRight, Brush, Building2, CalendarPlus, ClipboardList, Flag, LogIn, LogOut, Mail, MapPin, MessageSquare, Moon, Phone, RefreshCw, Share2, Ticket, UsersRound, Wrench, type LucideIcon } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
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
import { bookingNights, stayDateOf } from '../lib/booking-price';
import { channelGuidanceOf } from '../lib/booking-change';
import { bookingChannelText } from '../lib/ota-stay';
import { BookingScheduledMessages } from './booking-scheduled-messages';
import { BookingSourceValue, FACT_LINK } from './booking-facts';
import { BookingPaymentGlance } from './booking-payment-glance';
import { OriginBadgeBesideLogo } from './booking-origin-badge';
import { BookingReviewsSection } from './booking-reviews-section';
import { OtaChangeGuidance } from './ota-change-guidance';

const clockOf = (value: string | null | undefined) => (value && /^\d{1,2}:\d{2}/.test(value) ? value.slice(0, value.indexOf(':') + 3) : '');

interface BookingStayTabProps {
  booking: Booking;
}

export function BookingStayTab({ booking }: BookingStayTabProps) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canReadProperty = hasPermission('short-rent', 'property.read');
  const property = useProperty(canReadProperty ? booking.propertyId : '').data;
  // The stay's own requests (D2), with the same query as the app's booking screen.
  const directBooking = useCommercialModule('direct-booking');
  const operations = useCommercialModule('operations');
  const serviceRequests = useServiceRequests(operations ? { bookingId: booking.id, pageSize: 50 } : undefined);
  const canManageSupplierRequests = hasPermission('short-rent', 'property.write');
  const canRequestSupplier = hasPermission('short-rent', 'servicerequest.write') && booking.status !== 'Cancelled';
  const cleaningAction = canRequestSupplier ? (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild size="sm" variant="outline" className="min-h-11">
        <Link to={requestInterventionPath(booking.propertyId, { bookingId: booking.id, type: 'cleaning' })} data-testid="booking-request-cleaning">
          <Brush aria-hidden="true" />{t('requestWizard.housekeeping.request')}
        </Link>
      </Button>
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
  const [params] = useSearchParams();
  const checkInParams = new URLSearchParams(params);
  checkInParams.set('tab', 'guest');
  const guestActions = useCommercialModule('identification', 'compliance');
  const reviewCheckIn = guestActions && (booking.status === 'Confirmed' || booking.status === 'CheckedIn');

  const guestName = [guest?.firstName, guest?.lastName].filter(Boolean).join(' ') || t('compliance.checkout.guestFallback');
  const country = guest?.country && /^[a-z]{2}$/i.test(guest.country)
    ? new Intl.DisplayNames([i18n.language], { type: 'region' }).of(guest.country.toUpperCase())
    : guest?.country;
  const propertyName = booking.propertyName || property?.name || t('booking.detailPage.openProperty');
  const location = [property?.address, property?.city].map((part) => part?.trim()).filter(Boolean).join(', ');
  const checkInFrom = clockOf(property?.checkInFrom);
  const checkOutBy = clockOf(property?.checkOutBy);

  const scheduled = flags.scheduledMessages && canRead;
  const emptyRequests = serviceRequests.data?.items.length === 0 && !serviceRequests.isError;

  return (
    <div className="@container min-w-0">
      <div
        className="grid min-w-0 items-start gap-4 @4xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] @4xl:grid-rows-[auto_1fr]"
        data-testid="booking-stay-overview"
      >
        <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-xs @4xl:col-start-1 @4xl:row-start-1" aria-labelledby="stay-overview-heading">
          <div className="flex min-w-0 flex-col @xl:flex-row">
            <StayCover photoUrls={property?.photoUrls} nights={booking.checkInDate && booking.checkOutDate ? bookingNights(booking) : 0} />
            <div className="min-w-0 flex-1 space-y-4 p-4 sm:p-5">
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
              <div className="grid min-w-0 grid-cols-1 gap-2 @md:grid-cols-2">
                <StayDay icon={LogIn} tone="info" label={t('booking.detail.checkIn')} value={booking.checkInDate} time={checkInFrom ? t('booking.detailPage.checkInFrom', { time: checkInFrom }) : undefined} />
                <StayDay icon={LogOut} tone="warning" label={t('booking.detail.checkOut')} value={booking.checkOutDate} time={checkOutBy ? t('booking.detailPage.checkOutBy', { time: checkOutBy }) : undefined} />
              </div>
              <p className="flex w-fit max-w-full items-center gap-2 rounded-full bg-success-soft px-3 py-1.5 text-sm font-medium text-success-foreground">
                <UsersRound aria-hidden="true" className="size-4 shrink-0" />
                <span className="min-w-0 break-words">
                  {t('booking.list.guestCount', { count: booking.numberOfGuests })}
                  {children > 0 ? ` · ${t('booking.detailPage.childrenCount', { count: children })}` : ''}
                </span>
              </p>
            </div>
          </div>
          {booking.specialRequests || (booking.status === 'Cancelled' && booking.cancellationNote) || reviewCheckIn || editLock || modifyGuidance || cancelGuidance ? (
            <div className="min-w-0 space-y-3 border-t border-border px-4 py-4 sm:px-5">
              {booking.specialRequests ? (
                <div className="flex min-w-0 items-start gap-3 rounded-xl bg-warning-soft/60 px-3 py-3">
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
              {reviewCheckIn ? (
                <Link to={`?${checkInParams}`} data-testid="booking-review-checkin" className="flex min-h-11 w-fit items-center gap-2 rounded text-sm font-medium text-primary-text hover:underline">
                  {t('dashboard.today.action.openCheckIn')}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>

        <div className="min-w-0 space-y-4 @4xl:col-start-2 @4xl:row-span-2 @4xl:row-start-1">
          {guest ? (
            <section className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5" aria-labelledby="stay-guest-heading">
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

          <InfoCard icon={Ticket} title={t('booking.detailPage.referenceDetails')} data-testid="booking-stay-reference">
            {booking.bookingCode ? (
              <div className="min-w-0 rounded-xl bg-background px-3 py-2.5">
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

          <BookingPaymentGlance booking={booking} />
        </div>

        <div className="min-w-0 space-y-4 empty:hidden @4xl:col-start-1 @4xl:row-start-2">
          {directBooking && <BookingReviewsSection booking={booking} canWrite={canWrite} />}
          {!operations || (emptyRequests && !cleaningAction) ? null : (
            <ServiceRequestsCard
              icon={ClipboardList}
              compact={false}
              query={serviceRequests}
              emptyText={t('serviceRequest.emptyForStay')}
              canManage={canManageSupplierRequests}
              testId="booking-service-requests"
              action={cleaningAction}
            />
          )}
          {scheduled ? <BookingScheduledMessages booking={booking} canWrite={canWrite} /> : null}
        </div>
      </div>
    </div>
  );
}

const STAY_DAY_TONES = {
  info: { panel: 'bg-info-soft/60', tile: 'bg-card text-info-foreground', label: 'text-info-foreground' },
  warning: { panel: 'bg-warning-soft/60', tile: 'bg-card text-warning-foreground', label: 'text-warning-foreground' },
} as const;

function StayDay({ icon: Icon, tone, label, value, time }: { icon: LucideIcon; tone: keyof typeof STAY_DAY_TONES; label: string; value: string; time?: string }) {
  const { i18n } = useTranslation();
  const style = STAY_DAY_TONES[tone];
  const day = stayDateOf(value);
  return (
    <div className={cn('flex min-w-0 items-center gap-3 rounded-xl px-3 py-3', style.panel)}>
      <span aria-hidden="true" className={cn('cz-icon-tile rounded-full forced-colors:outline-1 [--cz-icon-size:1.125rem] [--cz-icon-tile-size:2.5rem]', style.tile)}>
        <Icon strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className={cn('text-xs font-semibold uppercase tracking-wide', style.label)}>{label}</p>
        <p className="break-words text-base font-semibold leading-snug">
          <time dateTime={day}>{formatStayDate(day, i18n.language, day.startsWith(todayInRome().slice(0, 4)) ? { weekday: 'long', day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</time>
        </p>
        {time ? <p className="text-xs text-foreground/70">{time}</p> : null}
      </div>
    </div>
  );
}

function StayCover({ photoUrls, nights }: { photoUrls: readonly string[] | undefined; nights: number }) {
  const { t } = useTranslation();
  const cover = displayableMediaUrls(photoUrls)[0];
  const [failed, setFailed] = useState<string>();
  return (
    <div className="relative h-44 shrink-0 overflow-hidden bg-primary-soft @xl:h-auto @xl:min-h-56 @xl:w-[40%]">
      {cover && cover !== failed ? (
        <img src={cover} alt="" onError={() => setFailed(cover)} className="absolute inset-0 size-full object-cover" />
      ) : (
        <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-primary-text">
          <Building2 strokeWidth={1.5} className="size-12" />
        </span>
      )}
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
    <li className="flex min-w-0 items-center gap-3 rounded-xl bg-background px-2.5 py-1.5">
      <span aria-hidden="true" className={cn('cz-icon-tile rounded-lg [--cz-icon-size:1rem] [--cz-icon-tile-size:2rem]', tone)}>
        <Icon strokeWidth={1.75} />
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}
