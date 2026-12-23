import { awaitingStripe as pendingPayment } from '../prepayment';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ClipboardCheck, Building2, CalendarDays, Phone, Wrench, XCircle } from 'lucide-react';
import { ServicePageHeader } from '@/features/supplier/components/service-page-header';
import { PageHeaderMenu, type PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { DeskHeader } from '@/components/shared/desk/desk-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { CleaningVatQuestionHost } from '@/features/owner-accounting/components/cleaning-vat-dialog';
import { propertyPath } from '@/features/properties/properties-paths';
import { clientStatusFromRedirect } from '@/features/public-booking/checkout-outcome';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { getHttpStatus } from '@/lib/api-errors';
import { useIntervention } from '@/queries/use-service-requests';
import type { ServiceRequest } from '@/types/service-request';
import { whenText } from '../long-rent/long-rent-request-model';
import { requestPlaceName } from '../lib/place';
import { canDo, phoneHref } from './intervention-model';
import { useInterventionDesk } from './use-intervention-desk';
import { InterventionStatusBadge } from './intervention-status-badge';
import { INTERVENTIONS_PATH } from './paths';
import { useHostPermissions } from './use-host-permissions';
import { useInterventionActions } from './use-intervention-actions';

function DetailSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="min-w-0 space-y-6" data-testid="intervention-loading">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-2/3 max-w-sm motion-reduce:animate-none" />
          <Skeleton className="h-4 w-1/2 max-w-xs motion-reduce:animate-none" />
        </div>
        <Skeleton className="h-16 w-full max-w-3xl rounded-xl motion-reduce:animate-none" />
        <Skeleton className="h-36 w-full rounded-xl motion-reduce:animate-none" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-44 w-full rounded-xl motion-reduce:animate-none" />
          <Skeleton className="h-44 w-full rounded-xl motion-reduce:animate-none" />
          <Skeleton className="hidden h-44 w-full rounded-xl motion-reduce:animate-none lg:block" />
        </div>
      </div>
    </div>
  );
}

interface InterventionDetailProps {
  request: ServiceRequest;
  actions: ReturnType<typeof useInterventionActions>;
  returned: 'sent' | 'failed' | null;
}

function InterventionDetail({ request, returned, actions }: InterventionDetailProps) {
  const { t, i18n } = useTranslation();
  const permissions = useHostPermissions();
  const paymentSent = actions.paymentSent || returned === 'sent';
  const awaitingStripe = paymentSent && pendingPayment(request);

  const title = requestTitle(request, t);
  const when = whenText(request, i18n.language, t, true);
  const phone = request.supplierContact?.phone?.trim();
  const mayCancel = permissions.canManage && canDo(request, 'cancel');

  const menu: PageHeaderMenuItem[] = [
    ...(request.propertyId ? [{ label: t('longRentRequests.detail.openProperty'), icon: Building2, to: propertyPath(request.propertyId), testId: 'intervention-open-property' }] : []),
    ...(request.stay ? [{ label: t('interventions.action.openStay'), icon: CalendarDays, to: `/app/short-rent/bookings/${request.stay.bookingId}`, testId: 'intervention-open-stay' }] : []),
    ...(phone ? [{ label: t('interventions.action.call'), icon: Phone, to: phoneHref(phone), testId: 'intervention-call' }] : []),
    ...(mayCancel
      ? [
          { separator: true as const },
          { label: t('interventions.action.cancel'), icon: XCircle, danger: true, onClick: () => actions.steps.cancel(request), testId: 'intervention-cancel' },
        ]
      : []),
  ];

  const desk = useInterventionDesk(request, actions, permissions, { onPage: true });

  return (
    <div className="min-w-0 space-y-5 xl:px-2" data-testid="intervention-page">
      <div className="space-y-2">
        <nav aria-label={t('interventions.title')} className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <Link to={INTERVENTIONS_PATH} className="hover:underline">
            {t('interventions.title')}
          </Link>
          <span aria-hidden="true">›</span>
          <span className="font-medium text-foreground">{title}</span>
        </nav>
        <DeskHeader
          title={title}
          pill={<InterventionStatusBadge request={request} data-testid="intervention-status" />}
          description={[request.propertyId ? request.propertyName : requestPlaceName(request, t), when.day, request.supplierName].filter(Boolean).join(' · ') || undefined}
          action={<PageHeaderMenu items={menu} />}
        />
      </div>

      {returned === 'failed' ? (
        <Alert variant="danger" data-testid="intervention-pay-failed">
          {t('interventions.pay.failed')}
        </Alert>
      ) : null}
      {awaitingStripe ? (
        <Alert variant="info" data-testid="intervention-pay-processing">
          {t('interventions.pay.processing')}
        </Alert>
      ) : null}

      <div data-guide="intervention" className="overflow-clip rounded-lg border bg-card">
        <div className="p-4 md:p-5 lg:columns-2 lg:gap-10 [&>*]:mb-4 [&>*]:break-inside-avoid lg:[&>[data-testid=intervention-next-step]]:[column-span:all]">{desk.body}</div>
        {desk.footer ? <div className="flex flex-wrap justify-end gap-2 border-t bg-background px-4 py-3.5 max-md:[&>*]:flex-1 md:px-5">{desk.footer}</div> : null}
      </div>
      {desk.dialogs}
    </div>
  );
}

/**
 * `/app/short-rent/interventions/:id`: one intervention of the host (SR-08), with what its panel says on two columns. A request outside the
 * host's scope is not found, as on the server.
 *
 * The «Da fare» `StateCleaningVat` of a cleaning recharged to the owner opens this page with the question «La ditta di pulizie ha applicato
 * l'IVA su questa fattura?» over it (`?cleaningVat=<request>`, FIX/FE-CLEANING-VAT-QUESTION), for who may write the properties.
 */
export function InterventionDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  return (
    <>
      <InterventionPage key={id} id={id} />
      <CleaningVatQuestionHost />
    </>
  );
}

function InterventionPage({ id }: { id: string }) {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [outcome] = useState(() => clientStatusFromRedirect(searchParams.get('redirect_status')));
  const returned = outcome === 'succeeded' || outcome === 'processing' ? 'sent' : outcome === 'failed' ? 'failed' : null;
  const actions = useInterventionActions();
  const { data: request, isLoading, isError, error, refetch } = useIntervention(id, { poll: actions.paymentSent || returned === 'sent' });

  if (isLoading) return <DetailSkeleton label={t('interventions.detail.loading')} />;

  if (isError && getHttpStatus(error) !== 404) {
    return (
      <div className="min-w-0 space-y-6">
        <ServicePageHeader icon={ClipboardCheck} crumbs="auto" title={t('interventions.detail.fallbackTitle')} />
        <ErrorState testId="intervention-load-error" title={t('interventions.detail.loadError')} error={error} onRetry={() => void refetch()} />
      </div>
    );
  }

  if (!request) {
    return (
      <div className="min-w-0 space-y-6">
        <ServicePageHeader icon={ClipboardCheck} crumbs="auto" title={t('interventions.detail.fallbackTitle')} />
        <EmptyState
          icon={Wrench}
          title={t('interventions.detail.notFound')}
          description={t('interventions.detail.notFoundDescription')}
          action={{ label: t('interventions.detail.backToList'), href: INTERVENTIONS_PATH }}
        />
      </div>
    );
  }

  return <InterventionDetail request={request} returned={returned} actions={actions} />;
}
