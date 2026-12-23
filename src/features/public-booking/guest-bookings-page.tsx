import { useId, useState, type ReactNode } from 'react';
import { useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CalendarCheck, Clock, Loader2, LogOut, Mail, RefreshCw, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useSendGuestCheckInLink } from '@/queries/use-public-booking';
import { isGuestSessionRefused, useGuestBooking } from '@/queries/use-guest-session';
import { getProblemMessage, isTransientRequestError } from '@/lib/api-errors';
import { formatBookingCode } from '@/lib/booking-code';
import { formatRomeDateTime, formatStayDate, nightsBetween } from '@/lib/stay-dates';
import { useSiteMoney } from '@/features/public-site/hooks/use-site-money';
import type { GuestBookingDetails, GuestBookingLookupPayload, GuestBookingStatus, GuestSession, PublicOrgDto } from '@/types';
import { isGuestBookingNotFound, useGuestAccess } from './use-guest-access';
import { describeGuestBookingStatus } from './guest-booking-status';
import { GuestAccessForm } from './guest-access-form';
import { GuestAreaSlot } from './guest-area-slot';
import './guest-area.css';

interface PublicBookingContext {
  org: PublicOrgDto;
}

const POSITIVE_STATUSES: GuestBookingStatus[] = ['Confirmed', 'StayInProgress', 'StayCompleted'];
const WAITING_STATUSES: GuestBookingStatus[] = [
  'AwaitingPayment',
  'PaymentProcessing',
  'PaymentFailed',
  'AwaitingGuestEmail',
  'AwaitingHostApproval',
];

/**
 * "Le mie prenotazioni" of a booking site, `/book/:orgSlug/my-bookings?code=…` (BK-11, A3-10, DB-06c): the guest types the
 * booking code of the confirmation email (filled in from the link of the email or of the outcome page) and the email they
 * booked with, once, and opens a **session** (DB-06a): a signed token with a short life, kept in `sessionStorage` of the tab for
 * this site, with which the booking is read. "Esci" forgets it. The email stays in memory only. Nothing about the booking is shown
 * until the backend has matched both; "not found" is an empty state, distinct from an error; a session that has ended asks for the
 * email again, with the code already filled in. The features of the guest area (messages…) hook in at {@link GuestAreaSlot}.
 *
 * With the flag `whiteLabelHost` on, the guest may prove the booking with the last four digits of the phone instead of the email (NF-143,
 * `GuestAccessForm`): the same page, the same session, one text for every failure to find a booking. The digits stay in memory only too, and a
 * session opened with them does not know the email, so the online check-in link asks for it before it is sent.
 */
export function GuestBookingsPage() {
  const { t } = useTranslation();
  const { orgSlug = '' } = useParams<{ orgSlug: string }>();
  const { org } = useOutletContext<PublicBookingContext>();
  const [searchParams] = useSearchParams();
  const { flags } = useFeatureFlags();
  const proofChoice = flags.whiteLabelHost;
  const siteSlug = org?.slug || orgSlug;
  const { session, closeSession, submit: access, pending, notFound: openNotFound, sessionError, failureMessage } = useGuestAccess(siteSlug);
  const [credentials, setCredentials] = useState<GuestBookingLookupPayload | null>(null);

  const linkedCode = formatBookingCode(searchParams.get('code'));
  const activeSession = session && (linkedCode === null || linkedCode === session.bookingCode) ? session : null;
  const booking = useGuestBooking(siteSlug, activeSession);

  const sessionEnded = isGuestSessionRefused(booking.error);
  const bookingNotFound = isGuestBookingNotFound(booking.error);
  const showBooking = activeSession !== null && booking.data !== undefined && !sessionEnded && !bookingNotFound;
  const showLoading = activeSession !== null && !showBooking && booking.isPending;
  const showBookingError = activeSession !== null && !showBooking && booking.isError && !sessionEnded && !bookingNotFound;
  const showForm = !showBooking && !showLoading && !showBookingError;

  const notFound = !pending && (openNotFound || (showForm && bookingNotFound));
  const submit = (payload: GuestBookingLookupPayload) => {
    setCredentials(payload);
    access(payload);
  };

  const signOut = () => {
    setCredentials(null);
    closeSession();
  };

  return (
    <div className="ga space-y-6">
      {!showForm && (
        <header className="ga-head">
          <h1 className="public-display ga-title">{t('publicBooking.myBookingsTitle')}</h1>
          {showBooking && (
            <>
              <div className="ga-head__actions">
                <Button variant="outline" onClick={signOut} data-testid="guest-bookings-search-another">
                  {t('publicBooking.guestBookings.searchAnother')}
                </Button>
                <Button variant="outline" onClick={signOut} data-testid="guest-bookings-sign-out">
                  <LogOut className="mr-2 h-4 w-4" aria-hidden />
                  {t('publicBooking.guestBookings.signOut')}
                </Button>
              </div>
              <p className="ga-head__note">{t('publicBooking.guestBookings.sharedDevice')}</p>
            </>
          )}
        </header>
      )}

      {showBooking && activeSession && booking.data && (
        <GuestBooking
          booking={booking.data}
          session={activeSession}
          siteSlug={siteSlug}
          knownEmail={credentials !== null && 'email' in credentials ? credentials.email : null}
        />
      )}

      {showLoading && (
        <p
          className="flex items-center gap-2 text-sm text-muted-foreground"
          role="status"
          data-testid="guest-bookings-loading"
        >
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('publicBooking.guestBookings.loadingBooking')}
        </p>
      )}

      {showBookingError && (
        <div className="max-w-md space-y-4">
          <div
            className="flex gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4"
            role="alert"
            data-testid="guest-bookings-error"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-destructive" />
            <div className="space-y-2">
              <p className="text-sm text-destructive">{failureMessage(booking.error)}</p>
              <div className="flex flex-wrap gap-2">
                {isTransientRequestError(booking.error) && (
                  <Button variant="outline" size="sm" onClick={() => void booking.refetch()}>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    {t('publicBooking.guestBookings.retry')}
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={signOut}>
                  {t('publicBooking.guestBookings.signOut')}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="max-w-xl space-y-4">
          <section className="ga-card ga-access space-y-4 rounded-lg border bg-card p-4 sm:p-5">
            <header className="space-y-2">
              <h1 className="public-display ga-title">{t('publicBooking.myBookingsTitle')}</h1>
              <p className="text-sm text-muted-foreground">
                {t(proofChoice ? 'publicBooking.guestBookings.proofDescription' : 'publicBooking.myBookingsDescription')}
              </p>
            </header>
            <GuestAccessForm
              initialCode={linkedCode ?? session?.bookingCode ?? ''}
              pending={pending}
              onSubmit={(proof) => submit({ orgSlug: siteSlug, ...proof })}
            />
          </section>

          {sessionEnded && !openNotFound && !sessionError && (
            <div
              className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4"
              role="status"
              data-testid="guest-bookings-session-expired"
            >
              <Clock className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-700" />
              <div>
                <p className="font-medium text-amber-900">{t('publicBooking.guestBookings.sessionExpiredTitle')}</p>
                <p className="text-sm text-amber-800">
                  {t(proofChoice ? 'publicBooking.guestBookings.proofSessionExpiredDescription' : 'publicBooking.guestBookings.sessionExpiredDescription')}
                </p>
              </div>
            </div>
          )}

          {notFound && (
            <div
              className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4"
              role="status"
              data-testid="guest-bookings-not-found"
            >
              <SearchX className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-700" />
              <div>
                <p className="font-medium text-amber-900">{t('publicBooking.guestBookings.notFoundTitle')}</p>
                <p className="text-sm text-amber-800">
                  {t(proofChoice ? 'publicBooking.guestBookings.proofNotFoundDescription' : 'publicBooking.guestBookings.notFoundDescription')}
                </p>
              </div>
            </div>
          )}

          {sessionError && (
            <div
              className="flex gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4"
              role="alert"
              data-testid="guest-bookings-error"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-destructive" />
              <div className="space-y-2">
                <p className="text-sm text-destructive">{failureMessage(sessionError)}</p>
                {credentials && isTransientRequestError(sessionError) && (
                  <Button variant="outline" size="sm" onClick={() => submit(credentials)}>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    {t('publicBooking.guestBookings.retry')}
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GuestBooking({
  booking,
  session,
  siteSlug,
  knownEmail,
}: {
  booking: GuestBookingDetails;
  session: GuestSession;
  siteSlug: string;
  knownEmail: string | null;
}) {
  const { t, i18n } = useTranslation();
  const money = useSiteMoney();
  const nights = nightsBetween(booking.checkInDate, booking.checkOutDate);
  const guests = booking.numberOfAdults + booking.numberOfChildren;
  const statusTone = POSITIVE_STATUSES.includes(booking.status)
    ? 'bg-green-100 text-green-800'
    : WAITING_STATUSES.includes(booking.status)
      ? 'bg-amber-100 text-amber-800'
      : 'bg-muted text-muted-foreground';
  const deadline = booking.expiresAt ? formatRomeDateTime(booking.expiresAt, i18n.language) : '';
  const { label, description } = describeGuestBookingStatus(booking.status, deadline, t);

  return (
    <article className="ga-grid" data-testid="guest-booking-result">
      <div className="ga-main">
        <Section
          area="stay"
          title={t('publicBooking.guestBookings.stayTitle')}
          aside={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${statusTone}`}
              data-testid="guest-booking-status"
            >
              {label}
            </span>
          }
        >
          <p className="text-sm">{description}</p>
          <dl className="ga-facts">
            <dt>{t('publicBooking.guestBookings.codeLabel')}</dt>
            <dd className="font-mono tracking-wider">{booking.bookingCode}</dd>
            <dt>{t('publicBooking.guestBookings.homeLabel')}</dt>
            <dd>
              {booking.propertyName}
              {booking.propertyCity && <span className="block font-normal text-muted-foreground">{booking.propertyCity}</span>}
            </dd>
            <dt>{t('publicBooking.guestBookings.datesLabel')}</dt>
            <dd>
              {t('publicBooking.guestBookings.stayDates', {
                checkIn: formatStayDate(booking.checkInDate, i18n.language),
                checkOut: formatStayDate(booking.checkOutDate, i18n.language),
                count: nights,
              })}
            </dd>
            <dt>{t('publicBooking.guestBookings.guestsLabel')}</dt>
            <dd>{t('publicBooking.guestBookings.guestsCount', { count: guests })}</dd>
          </dl>
        </Section>

        {booking.checkIn.status !== 'NotApplicable' && (
          <Section title={t('publicBooking.guestBookings.checkIn.title')}>
            <CheckInAccess booking={booking} siteSlug={siteSlug} knownEmail={knownEmail} />
          </Section>
        )}

        <GuestAreaSlot session={session} booking={booking} place="main" />
      </div>

      <div className="ga-side">
        <Section area="amounts" title={t('publicBooking.guestBookings.amountsTitle')}>
          <dl className="space-y-1 text-sm" data-testid="guest-booking-amounts">
            <AmountRow label={t('publicBooking.guestBookings.lodging')} amount={booking.lodging} currency={booking.currency} />
            {booking.cleaningFee > 0 && (
              <AmountRow label={t('publicBooking.guestBookings.cleaning')} amount={booking.cleaningFee} currency={booking.currency} />
            )}
            {booking.touristTax > 0 && (
              <AmountRow label={t('publicBooking.guestBookings.touristTax')} amount={booking.touristTax} currency={booking.currency} />
            )}
            <AmountRow label={t('publicBooking.guestBookings.total')} amount={booking.totalPrice} currency={booking.currency} strong />
            {booking.paidAmount > 0 && (
              <AmountRow label={t('publicBooking.guestBookings.paid')} amount={booking.paidAmount} currency={booking.currency} />
            )}
            {booking.refundedAmount > 0 && (
              <AmountRow label={t('publicBooking.guestBookings.refunded')} amount={booking.refundedAmount} currency={booking.currency} />
            )}
          </dl>
          <p className="text-sm text-muted-foreground">
            {booking.paymentOption === 'OnSite'
              ? t('publicBooking.guestBookings.paymentOnSite')
              : booking.paymentOption === 'OnCancellationDeadline'
                ? booking.deferredChargeDate
                  ? t('publicBooking.guestBookings.paymentDeferredOn', {
                      date: formatStayDate(booking.deferredChargeDate, i18n.language),
                    })
                  : t('publicBooking.guestBookings.paymentDeferred')
                : booking.paymentOption === 'Deposit' && booking.deferredChargeDate
                  ? t('publicBooking.guestBookings.paymentBalanceOn', {
                      amount: money(booking.totalPrice - booking.paidAmount, booking.currency),
                      date: formatStayDate(booking.deferredChargeDate, i18n.language),
                    })
                : t('publicBooking.guestBookings.paymentImmediate')}
          </p>
        </Section>

        <GuestAreaSlot session={session} booking={booking} place="side" />

        <Section title={t('publicBooking.guestBookings.hostTitle')}>
          <HostContact host={booking.host} />
        </Section>
      </div>
    </article>
  );
}

function Section({ title, area, aside, children }: { title: string; area?: 'stay' | 'amounts'; aside?: ReactNode; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="ga-card space-y-3 rounded-lg border bg-card p-4 sm:p-5" data-area={area}>
      <div className="ga-card__title flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className="text-lg font-semibold">
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function AmountRow({
  label,
  amount,
  currency,
  strong = false,
}: {
  label: string;
  amount: number;
  currency: string;
  strong?: boolean;
}) {
  const money = useSiteMoney();

  return (
    <div className={`flex justify-between gap-4 ${strong ? 'font-semibold' : ''}`}>
      <dt>{label}</dt>
      <dd>{money(amount, currency)}</dd>
    </div>
  );
}

/**
 * The online check-in (CO-02): the link is never shown here, only emailed to the address of the booking, so the button
 * asks the backend to send it (again). That call proves the booking with code + email, so when the session was restored
 * from the tab (the email is never kept) the guest writes the email again.
 */
function CheckInAccess({
  booking,
  siteSlug,
  knownEmail,
}: {
  booking: GuestBookingDetails;
  siteSlug: string;
  knownEmail: string | null;
}) {
  const { t, i18n } = useTranslation();
  const sendLink = useSendGuestCheckInLink();
  const [typedEmail, setTypedEmail] = useState('');
  const { status, opensOn, linkSentAt } = booking.checkIn;
  const email = knownEmail ?? typedEmail.trim();

  if (status === 'Completed') {
    return (
      <p className="flex items-center gap-2 text-sm" data-testid="guest-booking-check-in">
        <CalendarCheck className="h-4 w-4 text-green-700" />
        {t('publicBooking.guestBookings.checkIn.completed')}
      </p>
    );
  }

  if (status === 'NotYetOpen') {
    return (
      <p className="text-sm" data-testid="guest-booking-check-in">
        {opensOn
          ? t('publicBooking.guestBookings.checkIn.notYetOpen', { date: formatStayDate(opensOn, i18n.language) })
          : t('publicBooking.guestBookings.checkIn.open')}
      </p>
    );
  }

  return (
    <div className="space-y-3" data-testid="guest-booking-check-in">
      <p className="text-sm">
        {linkSentAt
          ? t('publicBooking.guestBookings.checkIn.openSent', { time: formatRomeDateTime(linkSentAt, i18n.language) })
          : t('publicBooking.guestBookings.checkIn.open')}
      </p>
      {sendLink.isSuccess ? (
        <p className="flex items-center gap-2 text-sm text-green-800" role="status" data-testid="guest-booking-check-in-sent">
          <Mail className="h-4 w-4" />
          {t('publicBooking.guestBookings.checkIn.sent')}
        </p>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            sendLink.mutate({ orgSlug: siteSlug, bookingCode: booking.bookingCode, email });
          }}
        >
          {knownEmail === null && (
            <div className="space-y-2">
              <Label htmlFor="guest-check-in-email">{t('publicBooking.guestBookings.emailLabel')}</Label>
              <Input
                id="guest-check-in-email"
                type="email"
                autoComplete="email"
                placeholder={t('publicBooking.emailPlaceholder')}
                value={typedEmail}
                onChange={(event) => setTypedEmail(event.target.value)}
                aria-describedby="guest-check-in-email-hint"
              />
              <p id="guest-check-in-email-hint" className="text-xs text-muted-foreground">
                {t('publicBooking.guestBookings.checkIn.emailNeeded')}
              </p>
            </div>
          )}
          <Button type="submit" variant="outline" size="sm" disabled={sendLink.isPending || email === ''}>
            {sendLink.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {sendLink.isPending
              ? t('publicBooking.guestBookings.checkIn.sending')
              : linkSentAt
                ? t('publicBooking.guestBookings.checkIn.sendAgain')
                : t('publicBooking.guestBookings.checkIn.send')}
          </Button>
        </form>
      )}
      {sendLink.isError && (
        <p className="text-sm text-destructive" role="alert" data-testid="guest-booking-check-in-error">
          {getProblemMessage(sendLink.error, t) ?? t('publicBooking.guestBookings.checkIn.sendError')}
        </p>
      )}
    </div>
  );
}

function HostContact({ host }: { host: GuestBookingDetails['host'] }) {
  const { t } = useTranslation();
  if (!host.email) {
    return <p className="text-sm">{t('publicBooking.guestBookings.hostContactDirectly')}</p>;
  }

  return (
    <p className="text-sm" data-testid="guest-booking-host">
      {host.name
        ? t('publicBooking.guestBookings.hostContact', { name: host.name })
        : t('publicBooking.guestBookings.hostContactNoName')}{' '}
      <a href={`mailto:${host.email}`} className="font-medium underline">
        {host.email}
      </a>
    </p>
  );
}
