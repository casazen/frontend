import { useEffect, useRef, useState, type RefObject } from 'react';
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ArrowRight, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicSiteState } from '@/features/public-site/components/public-site-state';
import { BookingCode } from '@/features/public-booking/confirmation/booking-code';
import { ConfirmationHero } from '@/features/public-booking/confirmation/confirmation-hero';
import { useConfirmOnSiteRequestEmail } from '@/queries/use-public-booking';
import { getProblemMessage } from '@/lib/api-errors';
import { buildGuestBookingsPath, buildOrgBookingPath } from '@/lib/booking-url';
import { useSeoMeta } from '@/lib/seo-meta';
import { formatBookingCode } from '@/lib/booking-code';
import { readGuestSession } from '@/lib/guest-session';
import { describeGuestBookingStatus } from './guest-booking-status';
import { GuestAccessForm } from './guest-access-form';
import { useGuestAccess } from './use-guest-access';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { OnSiteRequestConfirmation, PublicOrgDto } from '@/types';
import '@/features/public-booking/confirmation/confirmation.css';

interface PublicBookingContext {
  org: PublicOrgDto;
}

/**
 * Page of the link in the "request received" email of a "pay at the property" request (BK-06, decision D5, A3-06). The
 * guest confirms the address with a click (never on page load, so a mail scanner opening the link confirms nothing);
 * only then the request goes to the host, who accepts or declines it. It has the look of the confirmation page (DB-06b): one title,
 * one action, and once it is done the code of the booking with «Copia».
 */
export function OnSiteRequestConfirmPage() {
  const { t } = useTranslation();
  const { orgSlug = '', bookingId = '' } = useParams<{ orgSlug: string; bookingId: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { org } = useOutletContext<PublicBookingContext>();
  const confirm = useConfirmOnSiteRequestEmail();
  const titleRef = useRef<HTMLHeadingElement>(null);

  useSeoMeta({ title: t('siteConfirm.pageTitle', { org: org.displayName }), noindex: true });

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [confirm.isSuccess]);

  const back = (
    <Link to={buildOrgBookingPath(orgSlug)} className="bc-link">
      {t('publicBooking.backToProperties')}
      <ArrowRight aria-hidden />
    </Link>
  );

  if (!bookingId || !token) {
    return (
      <PublicSiteState
        icon={AlertCircle}
        role="alert"
        testId="onsite-confirm-invalid"
        title={t('siteConfirm.invalid.title')}
        description={t('publicBooking.onSiteRequest.linkIncomplete')}
      >
        <Button asChild variant="outline">
          <Link to={buildOrgBookingPath(orgSlug)}>{t('publicBooking.backToProperties')}</Link>
        </Button>
      </PublicSiteState>
    );
  }

  const currentRequest = confirm.variables?.bookingId === bookingId && confirm.variables.token === token;
  if (confirm.isSuccess && currentRequest) {
    return <ConfirmedRequest result={confirm.data} siteSlug={org.slug || orgSlug} host={org.displayName} titleRef={titleRef} />;
  }

  return (
    <div className="bc" data-testid="onsite-confirm-page">
      <ConfirmationHero
        seal="mail"
        title={t('publicBooking.onSiteRequest.confirmTitle')}
        titleRef={titleRef}
        lead={t('publicBooking.onSiteRequest.confirmDescription', { orgName: org.displayName })}
        actions={
          <>
            <button
              type="button"
              className="public-site-cta bc-cta border-0"
              aria-disabled={confirm.isPending ? true : undefined}
              onClick={() => {
                if (!confirm.isPending) confirm.mutate({ bookingId, token });
              }}
              data-testid="onsite-confirm-action"
            >
              {confirm.isPending ? (
                <>
                  <Loader2 className="bc-spin" aria-hidden />
                  {t('publicBooking.onSiteRequest.confirming')}
                </>
              ) : (
                t('publicBooking.onSiteRequest.confirmAction')
              )}
            </button>
            {back}
          </>
        }
      />
      {confirm.isError && currentRequest ? (
        <p className="bc-pay__error" role="alert" data-testid="onsite-confirm-error">
          {getProblemMessage(confirm.error, t) ?? t('publicBooking.onSiteRequest.confirmError')}
        </p>
      ) : null}
    </div>
  );
}

function ConfirmedRequest({
  result,
  siteSlug,
  host,
  titleRef,
}: {
  result: OnSiteRequestConfirmation;
  siteSlug: string;
  host: string;
  titleRef: RefObject<HTMLHeadingElement | null>;
}) {
  const { t, i18n } = useTranslation();
  const outcome = result.outcome ?? (result.status === 'Confirmed' ? 'Confirmed' : result.status === 'Pending' ? result.state : null);
  const pending = outcome === 'AwaitingHostApproval';
  const accepted = outcome === 'Confirmed';
  const code = pending || accepted ? formatBookingCode(result.bookingCode) : null;
  const deadline = result.requestExpiresAt ? formatRomeDateTime(result.requestExpiresAt, i18n.language) : null;
  const { label, description } = outcome
    ? describeGuestBookingStatus(outcome, deadline, t)
    : { label: t('publicBooking.onSiteRequest.closedTitle'), description: t('publicBooking.onSiteRequest.closed') };

  return (
    <section className="bc-request bc-hero" data-testid="onsite-confirm-done">
      <div className="bc-hero__in">
        <div className="bc-hero__copy">
          {pending ? (
            <p className="bc-request__verified">
              <Check size={20} aria-hidden />
              {t('publicBooking.onSiteRequest.verified')}
            </p>
          ) : null}
          <h1 ref={titleRef} tabIndex={-1} className="public-display">
            {accepted ? t('publicBooking.onSiteRequest.acceptedTitle') : label}
          </h1>
          {pending ? (
            <>
              <p className="bc-hero__lead">
                {deadline ? (
                  <>
                    {t('publicBooking.onSiteRequest.respondBy', { host })}{' '}
                    <strong>{t('publicBooking.onSiteRequest.deadline', { date: deadline })}</strong>{' '}
                  </>
                ) : null}
                {t(deadline ? 'publicBooking.onSiteRequest.response' : 'publicBooking.onSiteRequest.responseNoDate', { host })}
              </p>
              <div className="bc-request__terms">
                <h2 className="public-display">{t('publicBooking.payOnSiteOption')}</h2>
                <p className="bc-hero__lead">{t('publicBooking.onSiteRequest.pendingPayment')}</p>
              </div>
            </>
          ) : (
            <p className="bc-hero__lead">{accepted ? t('publicBooking.onSiteRequest.alreadyAccepted') : description}</p>
          )}
        </div>
        <RequestAccess siteSlug={siteSlug} code={code} bookingId={result.bookingId} pendingRequest={pending} />
      </div>
    </section>
  );
}

function RequestAccess({
  siteSlug,
  code,
  bookingId,
  pendingRequest,
}: {
  siteSlug: string;
  code: string | null;
  bookingId: string;
  pendingRequest: boolean;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [storageFailed, setStorageFailed] = useState(false);
  const { submit, pending, notFound, sessionError, failureMessage } = useGuestAccess(siteSlug, (openedCode) => {
    if (readGuestSession(siteSlug)?.bookingCode !== openedCode) {
      setStorageFailed(true);
      return;
    }
    void navigate(buildGuestBookingsPath(siteSlug), { replace: true });
  });

  return (
    <aside className="bc-codecard" data-testid="onsite-confirm-manage">
      <h2 className="public-display">{t('siteConfirm.action.manage')}</h2>
      {code ? (
        <BookingCode code={code} />
      ) : (
        <p className="bc-codecard__ref">
          <span>
            <span className="bc-k">{t('publicBooking.bookingReference')}</span>
            <strong>{bookingId}</strong>
          </span>
        </p>
      )}
      <GuestAccessForm
        initialCode={code ?? ''}
        fixedCode={!!code}
        pending={pending}
        submitLabel={t(pendingRequest ? 'publicBooking.onSiteRequest.openRequest' : 'publicBooking.guestBookings.submit')}
        onSubmit={(proof) => {
          setStorageFailed(false);
          submit({ orgSlug: siteSlug, ...proof });
        }}
      />
      {notFound || sessionError ? (
        <p className="bc-pay__error" role="alert">
          {notFound ? t('publicBooking.guestBookings.proofNotFoundDescription') : failureMessage(sessionError)}
        </p>
      ) : null}
      {!code && (
        <Link to={buildOrgBookingPath(siteSlug)} className="bc-link">
          {t('publicBooking.backToProperties')}
          <ArrowRight aria-hidden />
        </Link>
      )}
      {storageFailed && (
        <Link to={buildGuestBookingsPath(siteSlug)} className="bc-link">{t('publicBooking.onSiteRequest.accessFallback')}</Link>
      )}
    </aside>
  );
}
