import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, RefreshCw, ShoppingBag } from 'lucide-react';
import { FOCUS_COLUMN } from '@/components/layout/page-columns';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { DeskPill } from '@/components/shared/desk/desk';
import { DeskCard } from '@/components/shared/desk/desk-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { clientStatusFromRedirect, type ClientPaymentStatus } from '@/features/public-booking/checkout-outcome';
import { PageCrumbs } from '@/components/layout/page-crumbs';
import { DeskHeader } from '@/components/shared/desk/desk-header';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useCreateInterventionPaymentSession, useIntervention } from '@/queries/use-service-requests';
import type { ServicePaymentSession, ServiceRequest } from '@/types/service-request';
import { instantToCome } from '../../long-rent/long-rent-request-model';
import { needsAuthorization } from '../../prepayment';
import { PayInterventionDialog } from '../pay-intervention-dialog';
import { interventionPath, marketplaceForPropertyPath } from '../paths';
import { useServiceCrumbs } from './request-start';

const STRIPE_RETURN_PARAMS = ['redirect_status', 'payment_intent', 'payment_intent_client_secret'] as const;

export function ServiceBookingPage({ requestId }: { requestId: string }) {
  const { t } = useTranslation();
  const crumbs = useServiceCrumbs();
  return (
    <div className={cn(FOCUS_COLUMN, 'space-y-6')} data-testid="request-page">
      <div className="space-y-1">
        <PageCrumbs items={crumbs} />
        <DeskHeader title={t('requestService.title')} />
      </div>
      <ServiceBooking key={requestId} requestId={requestId} />
    </div>
  );
}

type Outcome = { kind: 'authorized' } | { kind: 'stopped'; message: string };

// The address after 3-D Secure carries the intent's secret, so it is read once and removed. Only the backend confirms the booking: what
// Stripe.js reports picks the screen the host sees meanwhile.
function ServiceBooking({ requestId }: { requestId: string }) {
  const { t } = useTranslation();
  const [search, setSearch] = useSearchParams();
  const request = useIntervention(requestId, { poll: true });
  const session = useCreateInterventionPaymentSession();
  const [payment, setPayment] = useState<ServicePaymentSession | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(() => outcomeOf(clientStatusFromRedirect(search.get('redirect_status')), t('requestService.booking.failed')));
  const asked = useRef(false);
  const { mutate: askSession } = session;

  useEffect(() => {
    if (!STRIPE_RETURN_PARAMS.some((name) => search.has(name))) return;
    setSearch((previous) => {
      const next = new URLSearchParams(previous);
      STRIPE_RETURN_PARAMS.forEach((name) => next.delete(name));
      return next;
    }, { replace: true });
  }, [search, setSearch]);

  const ask = useCallback(() => askSession(requestId, {
    onSuccess: setPayment,
    onError: () => setOutcome({ kind: 'stopped', message: t('requestService.booking.sessionFailed') }),
  }), [askSession, requestId, t]);
  const retry = () => {
    setOutcome(null);
    ask();
  };

  const waiting = request.data !== undefined && needsAuthorization(request.data) === true;
  useEffect(() => {
    // Asked once, as soon as the request is known to wait for the card: «Riprova il pagamento» asks again by hand.
    if (asked.current || outcome !== null || !waiting) return;
    asked.current = true;
    ask();
  }, [waiting, outcome, ask]);

  if (request.isPending) return <LoadingScreen message={t('requestService.booking.loading')} className="h-auto flex-1" />;
  if (request.isError) return <ErrorState title={t('requestService.booking.loadError')} error={request.error} onRetry={() => void request.refetch()} />;

  const booked = request.data;
  if (booked.status === 'Annullato' || booked.status === 'Rifiutato') {
    return (
      <EmptyState
        icon={ShoppingBag}
        title={t('requestService.booking.closed')}
        description={t('requestService.booking.closedText')}
        action={{ label: t('requestService.booking.see'), href: interventionPath(booked.id) }}
      />
    );
  }
  if (outcome?.kind === 'authorized' || !waiting) {
    return <ServiceBooked request={booked} processing={waiting} />;
  }

  return (
    <div className="space-y-4" data-testid="service-booking">
      {outcome?.kind === 'stopped' ? (
        <DeskCard title={t('requestService.booking.notPaidTitle')} testId="service-booking-retry">
          <Alert variant="danger"><p role="alert">{outcome.message}</p></Alert>
          <p className="text-[13px]">{t('requestService.booking.supplierWaits')}</p>
          <div className="flex flex-wrap gap-2 max-md:flex-row-reverse max-md:[&>*]:flex-1">
            <Button type="button" onClick={retry} disabled={session.isPending} data-testid="service-booking-pay-again">
              <RefreshCw aria-hidden="true" className="size-4" />
              {t('requestService.booking.retry')}
            </Button>
            <Button asChild variant="outline"><Link to={interventionPath(booked.id)}>{t('requestService.booking.see')}</Link></Button>
          </div>
        </DeskCard>
      ) : (
        <LoadingScreen message={t('requestService.booking.opening')} className="h-auto flex-1" />
      )}
      {payment ? (
        <PayInterventionDialog
          authorize
          session={payment}
          supplierName={booked.supplierName}
          returnUrl={window.location.href}
          onClose={() => {
            setPayment(null);
            setOutcome({ kind: 'stopped', message: t('requestService.booking.closedPayment') });
          }}
          onSubmitted={(status) => {
            setPayment(null);
            setOutcome(outcomeOf(status, t('requestService.booking.failed')));
            void request.refetch();
          }}
        />
      ) : null}
    </div>
  );
}

function outcomeOf(status: ClientPaymentStatus | null, failed: string): Outcome | null {
  if (status === null) return null;
  return status === 'failed' ? { kind: 'stopped', message: failed } : { kind: 'authorized' };
}

function ServiceBooked({ request, processing }: { request: ServiceRequest; processing: boolean }) {
  const { t, i18n } = useTranslation();
  const respondBy = instantToCome(request.respondBy);
  const supplier = request.supplierName?.trim();
  const back = request.bookingId
    ? { label: t('compliance.checkout.backToBooking'), to: `/app/short-rent/bookings/${request.bookingId}` }
    : { label: t('requestWizard.done.external.back'), to: marketplaceForPropertyPath(request.propertyId ?? undefined) };

  return (
    <div data-testid="service-booked">
      <DeskCard title={t('requestService.booked.title')}>
        <DeskPill tone={processing ? 'info' : 'success'} className="gap-1">{processing ? null : <Check aria-hidden="true" className="size-3" />}{t(processing ? 'requestService.booked.processingPill' : 'requestService.booked.pill')}</DeskPill>
        <p className="text-[13px]">{supplier ? t('requestService.booked.descriptionSupplier', { supplier }) : t('requestService.booked.description')}</p>
        <p className="text-[13px] font-semibold">
          {respondBy
            ? t('requestService.booked.confirmBy', { when: formatRomeDateTime(respondBy, i18n.language, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) })
            : t('requestService.booked.confirmSoon')}
        </p>
        <ul className="list-disc space-y-1 pl-4.5 text-[13px]">
          <li>{t('requestService.booked.charge')}</li>
          <li>{t('requestService.booked.release')}</li>
        </ul>
        <div className="flex flex-wrap gap-2 max-md:[&>*]:flex-1">
          <Button asChild><Link to={interventionPath(request.id)}>{t('requestService.booked.see')}</Link></Button>
          <Button asChild variant="outline"><Link to={back.to}>{back.label}</Link></Button>
        </div>
        {processing ? <Alert variant="info" icon={RefreshCw}>{t('requestService.booked.processing')}</Alert> : null}
      </DeskCard>
    </div>
  );
}
