import { awaitingStripe as pendingPayment } from '../prepayment';
import { HostPriceBreakdown } from '../host-price-breakdown';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, ChevronDown, Wrench, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { PlainSection } from '@/components/shared/calm';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Timeline } from '@/components/shared/timeline/timeline';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { FACT_LINK, Fact, Facts } from '@/features/bookings/components/booking-facts';
import { categoryIcon } from '@/features/marketplace/lib/category-icons';
import { longRentPropertyPath } from '@/features/properties/long-rent/paths';
import { clientStatusFromRedirect, type ClientPaymentStatus } from '@/features/public-booking/checkout-outcome';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { useCreateLongRentPaymentSession, useLongRentServiceRequest, useMarkLongRentServiceRequestPaid } from '@/queries/use-service-requests';
import type { ServicePaymentSession, ServiceRequest } from '@/types/service-request';
import { MarkPaidDialog } from '../components/mark-paid-dialog';
import { ServiceRequestForm } from '../components/service-request-form';
import { HostGuaranteePanel } from '../guarantee/host-guarantee-panel';
import { InterventionPhotos } from '../interventions/intervention-parts';
import { InterventionPayerSection } from '../interventions/intervention-payer';
import { ChangeSupplierButton } from '../interventions/reassign-supplier';
import { CancelLongRentRequestDialog } from './cancel-long-rent-request-dialog';
import { RequestNextStep } from './long-rent-request-next-step';
import { canCancelRequest, historyEvents, PRICE_BASIS_KEYS, priceText, whenText } from './long-rent-request-model';
import { LONG_RENT_REQUESTS_PATH, longRentRequestPath } from './paths';
import { PayLongRentRequestDialog } from './pay-long-rent-request-dialog';

const URGENCY_KEYS = {
  Normal: { labelKey: 'serviceRequest.urgencyNormal' },
  High: { labelKey: 'serviceRequest.urgencyHigh' },
  Emergency: { labelKey: 'serviceRequest.urgencyEmergency' },
} as const;

const PAYMENT_MODE_KEYS: Readonly<Record<string, { labelKey: string }>> = {
  Online: { labelKey: 'longRentRequests.detail.paymentMode.Online' },
  Manual: { labelKey: 'longRentRequests.detail.paymentMode.Manual' },
};

const PAYMENT_MODE_KNOWN = new Set(['PresoInCarico', 'InCorso', 'Completato', 'Pagato']);

function DetailSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="min-w-0 space-y-6" data-testid="long-rent-request-loading">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-2/3 max-w-sm motion-reduce:animate-none" />
          <Skeleton className="h-4 w-1/2 max-w-xs motion-reduce:animate-none" />
        </div>
        <Skeleton className="h-36 w-full rounded-xl motion-reduce:animate-none" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full motion-reduce:animate-none" />
          <Skeleton className="h-4 w-11/12 motion-reduce:animate-none" />
          <Skeleton className="h-4 w-2/3 motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

type RequestDialog = 'cancel' | 'markPaid' | 'again';

interface RequestDetailProps {
  request: ServiceRequest;
  canManage: boolean;
  paymentSent: boolean;
  onPaymentSent: (status: ClientPaymentStatus) => void;
  /** In the panel over the list: no page head, the state and the actions of the head on top of the next step. */
  panel?: boolean;
}

function RequestDetail({ request, canManage, paymentSent, onPaymentSent, panel = false }: RequestDetailProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<RequestDialog | null>(null);
  const markPaid = useMarkLongRentServiceRequestPaid();
  const createSession = useCreateLongRentPaymentSession();
  const [session, setSession] = useState<ServicePaymentSession | null>(null);
  const awaitingStripe = paymentSent && pendingPayment(request);

  const title = requestTitle(request, t);
  const when = whenText(request, language, t, true);
  const price = priceText(request, language);
  const basis = request.quote ? 'quoted' : request.price?.basis;
  const basisKey = basis && Object.prototype.hasOwnProperty.call(PRICE_BASIS_KEYS, basis) ? PRICE_BASIS_KEYS[basis] : null;
  const paymentMode = PAYMENT_MODE_KNOWN.has(request.status) && request.paymentMode ? PAYMENT_MODE_KEYS[request.paymentMode] : undefined;
  const urgency = URGENCY_KEYS[request.urgency];
  const propertyPath = longRentPropertyPath(request.propertyId ?? '');
  const supplierName = request.supplierName?.trim();

  const menu: PageHeaderMenuItem[] = [
    { label: t('longRentRequests.detail.openProperty'), icon: Building2, to: propertyPath, testId: 'long-rent-request-property' },
    ...(canManage && canCancelRequest(request.status)
      ? [
          { separator: true as const },
          { label: t('longRentRequests.detail.cancel'), icon: XCircle, danger: true, onClick: () => setDialog('cancel'), testId: 'long-rent-request-cancel' },
        ]
      : []),
  ];

  return (
    <div className="min-w-0 space-y-6" data-testid={panel ? 'long-rent-request-panel' : 'long-rent-request-page'}>
      {panel ? (
        <div className="space-y-3" data-testid="long-rent-request-panel-head">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="request" status={request.status} data-testid="long-rent-request-status" />
            {[request.propertyName, when.day].filter(Boolean).length > 0 ? (
              <span className="text-sm text-muted-foreground">{[request.propertyName, when.day].filter(Boolean).join(' · ')}</span>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm" className="min-h-11">
              <Link to={propertyPath} data-testid="long-rent-request-property"><Building2 aria-hidden="true" className="me-2 size-4" />{t('longRentRequests.detail.openProperty')}</Link>
            </Button>
            {canManage && canCancelRequest(request.status) ? (
              <Button type="button" variant="outline" size="sm" className="min-h-11 text-destructive" onClick={() => setDialog('cancel')} data-testid="long-rent-request-cancel">
                <XCircle aria-hidden="true" className="me-2 size-4" />{t('longRentRequests.detail.cancel')}
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <PageHeader
          icon={categoryIcon(request.category)}
          crumbs={[
            { label: t('nav.properties'), to: '/app/long-rent/properties' },
            { label: request.propertyName ?? t('nav.properties'), to: `${propertyPath}?tab=requests` },
            { label: title },
          ]}
          title={title}
          description={[request.propertyName, when.day].filter(Boolean).join(' · ') || undefined}
          status={<StatusBadge kind="request" status={request.status} data-testid="long-rent-request-status" />}
          secondary={menu}
        />
      )}

      {awaitingStripe ? (
        <Alert variant="info" data-testid="long-rent-request-pay-processing">
          {t('longRentRequests.pay.processing')}
        </Alert>
      ) : null}

      {request.serviceInvoiceNumber ? <p>{t('supplier.requests.payment.saleInvoice')} · {request.serviceInvoiceNumber}</p> : null}
      <RequestNextStep
        request={request}
        canManage={canManage}
        onPay={() => createSession.mutate(request.id, { onSuccess: setSession })}
        paying={createSession.isPending || awaitingStripe}
        onMarkPaid={() => setDialog('markPaid')}
        onRequestAgain={() => setDialog('again')}
      />

      <HostGuaranteePanel context="long-rent" request={request} canAct={canManage} />

      <InterventionPayerSection request={request} canEdit={canManage} longRent />

      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(16rem,2fr)]">
        <PlainSection className="rounded-2xl border border-border bg-card p-4 sm:p-5" title={t('longRentRequests.detail.detailsTitle')} data-testid="long-rent-request-details">
          <Facts>
            <Fact label={t('longRentRequests.detail.type')}>{getServiceCategoryLabel(request.category, t)}</Fact>
            {request.serviceName?.trim() ? <Fact label={t('longRentRequests.detail.service')}>{request.serviceName.trim()}</Fact> : null}
            <Fact label={t('longRentRequests.detail.property')}>
              <Link to={propertyPath} className={FACT_LINK}>
                {request.propertyName || t('longRentRequests.detail.propertyFallback')}
              </Link>
            </Fact>
            <Fact label={t('longRentRequests.detail.when')}>{[when.day, when.time].filter(Boolean).join(' · ') || t('longRentRequests.list.noTime')}</Fact>
            <Fact label={t('longRentRequests.detail.urgency')}>{urgency ? t(urgency.labelKey) : request.urgency}</Fact>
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
            {paymentMode ? <Fact label={t('longRentRequests.detail.payment')}>{t(paymentMode.labelKey)}</Fact> : null}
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
          <InterventionPhotos request={request} />
        </PlainSection>

        <details className="group min-w-0 rounded-2xl border border-border bg-card px-4 py-2" data-testid="long-rent-request-more">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md text-sm font-semibold outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform group-open:rotate-180" />
            {t('longRentRequests.detail.showDetails')}
          </summary>
          <div className="space-y-6 pt-4">
            <Facts>
              <Fact label={t('longRentRequests.detail.supplier')}>
                <span className="flex flex-wrap items-center gap-2">
                  {supplierName ? (
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <Monogram name={supplierName} className="size-7 rounded-lg text-[0.65rem]" />
                      <span className="min-w-0 break-words">{supplierName}</span>
                    </span>
                  ) : (
                    t('longRentRequests.detail.supplierFallback')
                  )}
                  <ChangeSupplierButton request={request} canEdit={canManage} longRent />
                </span>
              </Fact>
            </Facts>
            <section aria-labelledby="long-rent-request-history-title" className="min-w-0 space-y-3">
              <h3 id="long-rent-request-history-title" className="text-base font-semibold">
                {t('longRentRequests.detail.historyTitle')}
              </h3>
              <Timeline
                events={historyEvents(request, t)}
                order="asc"
                limit={Infinity}
                label={t('longRentRequests.detail.historyTitle')}
                emptyText={t('longRentRequests.detail.historyEmpty')}
                testId="long-rent-request-history"
              />
            </section>
          </div>
        </details>
      </div>

      {dialog === 'cancel' ? <CancelLongRentRequestDialog request={request} onClose={() => setDialog(null)} /> : null}

      {dialog === 'markPaid' ? (
        <MarkPaidDialog
          supplierName={request.supplierName}
          category={getServiceCategoryLabel(request.category, t)}
          isPending={markPaid.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={() => markPaid.mutate(request.id, { onSuccess: () => setDialog(null) })}
        />
      ) : null}

      {dialog === 'again' ? (
        <ServiceRequestForm
          propertyId={request.propertyId ?? ''}
          context="long-rent"
          preselectedCategory={request.category}
          initialNotes={request.notes ?? undefined}
          excludeSupplierOrgIds={request.status === 'Rifiutato' ? [request.supplierOrgId] : undefined}
          mode={request.status === 'Rifiutato' ? 'otherSupplier' : 'new'}
          open
          onOpenChange={(open) => !open && setDialog(null)}
          onCreated={(created) => void navigate(longRentRequestPath(created.id))}
          hideTrigger
        />
      ) : null}

      {session ? (
        <PayLongRentRequestDialog
          authorize={request.status === 'Richiesto' && request.requiresPrepayment}
          session={session}
          returnUrl={window.location.href}
          onClose={() => setSession(null)}
          onSubmitted={(status) => {
            setSession(null);
            onPaymentSent(status);
          }}
        />
      ) : null}
    </div>
  );
}

export function LongRentRequestDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  return <LongRentRequestPage key={id} id={id} />;
}

/** The request in the panel over the list of Interventi: the same parts as the page, from the next step down. */
export function LongRentRequestPanel({ id }: { id: string }) {
  return <LongRentRequestPage key={id} id={id} panel />;
}

function LongRentRequestPage({ id, panel = false }: { id: string; panel?: boolean }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canManage = hasPermission('long-rent', 'property.write');
  const [searchParams] = useSearchParams();
  const [clientStatus, setClientStatus] = useState<ClientPaymentStatus | null>(() => clientStatusFromRedirect(searchParams.get('redirect_status')));
  const paymentSent = clientStatus === 'succeeded' || clientStatus === 'processing';
  const { data: request, isLoading, isError, error, refetch } = useLongRentServiceRequest(id, { poll: paymentSent });

  if (isLoading) return <DetailSkeleton label={t('longRentRequests.detail.loading')} />;

  if (isError && getHttpStatus(error) !== 404) {
    if (panel) return <ErrorState testId="long-rent-request-load-error" title={t('longRentRequests.detail.loadError')} error={error} onRetry={() => void refetch()} />;
    return (
      <div className="min-w-0 space-y-6">
        <PageHeader crumbs="auto" title={t('longRentRequests.detail.fallbackTitle')} />
        <ErrorState testId="long-rent-request-load-error" title={t('longRentRequests.detail.loadError')} error={error} onRetry={() => void refetch()} />
      </div>
    );
  }

  if (!request) {
    if (panel) {
      return (
        <div className="py-8 text-center" data-testid="long-rent-request-panel-not-found">
          <h2 className="mb-2 text-lg font-semibold">{t('longRentRequests.detail.notFound')}</h2>
          <p className="text-muted-foreground">{t('longRentRequests.detail.notFoundDescription')}</p>
        </div>
      );
    }
    return (
      <div className="min-w-0 space-y-6">
        <PageHeader crumbs="auto" title={t('longRentRequests.detail.fallbackTitle')} />
        <EmptyState
          icon={Wrench}
          title={t('longRentRequests.detail.notFound')}
          description={t('longRentRequests.detail.notFoundDescription')}
          action={{ label: t('longRentRequests.detail.backToList'), href: LONG_RENT_REQUESTS_PATH }}
        />
      </div>
    );
  }

  return <RequestDetail request={request} canManage={canManage} paymentSent={paymentSent} onPaymentSent={setClientStatus} panel={panel} />;
}
