import { paymentOutcomeOf } from '../payment-outcome';
import { closedWithRefund } from '../refund-closure';
import { HostGuaranteePanel } from '../guarantee/host-guarantee-panel';
import { Link } from 'react-router-dom';
import { awaitingStripe } from '../prepayment';
import { useTranslation } from 'react-i18next';
import { XCircle } from 'lucide-react';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { ErrorState } from '@/components/shared/error-state';
import { InterventionStatusBadge } from './intervention-status-badge';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { getHttpStatus } from '@/lib/api-errors';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import { usePropertyPhotoMap } from '@/queries/use-property-photo-map';
import { useIntervention } from '@/queries/use-service-requests';
import { CategoryMark } from '@/features/marketplace/components/category-mark';
import { InterventionGroup } from './intervention-group';
import { canDo } from './intervention-model';
import { noPropertyLabel } from '../lib/place';
import { InterventionNow } from './intervention-now';
import { InterventionPayerSection } from './intervention-payer';
import { ChangeSupplierButton } from './reassign-supplier';
import { InterventionFacts, InterventionHistory, InterventionPhotos, InterventionSupplier } from './intervention-parts';
import { INTERVENTIONS_PATH } from './paths';
import { useHostPermissions } from './use-host-permissions';
import { useInterventionActions } from './use-intervention-actions';

const HELD_BY_CASAZEN = new Set(['Authorized', 'Held', 'Disputed', 'TransferFailed']);
const LINK = 'h-auto min-h-11 whitespace-normal py-2';

export function InterventionDrawerTitle({ id }: DetailTitleProps) {
  const { t } = useTranslation();
  const { data: request } = useIntervention(id);
  return request ? <>{requestTitle(request, t)}</> : null;
}

export function InterventionDrawerContent({ id }: DetailContentProps) {
  const { t } = useTranslation();
  const permissions = useHostPermissions();
  const actions = useInterventionActions();
  const { data: request, isLoading, isError, error, refetch } = useIntervention(id, { poll: actions.paymentSent });
  const propertyPhotos = usePropertyPhotoMap();

  if (isLoading) return <SkeletonLine lines={5} />;

  if (!request) {
    if (isError && getHttpStatus(error) !== 404) {
      return <ErrorState title={t('interventions.drawer.loadError')} error={error} onRetry={() => void refetch()} />;
    }
    return (
      <div className="space-y-3 text-sm" data-testid="intervention-drawer-missing">
        <p>{t('interventions.drawer.missing')}</p>
        <Button asChild variant="outline" className={LINK}>
          <Link to={INTERVENTIONS_PATH}>{t('interventions.detail.backToList')}</Link>
        </Button>
      </div>
    );
  }

  const photos = request.workPhotos ?? [];
  const mayCancel = permissions.canManage && canDo(request, 'cancel');

  return (
    <div className="space-y-5 pb-2" data-testid="intervention-drawer">
      <div className="flex min-w-0 items-start gap-3">
        <CategoryMark category={request.category} />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="min-w-0 break-words text-lg font-semibold">{requestTitle(request, t)}</p>
            <InterventionStatusBadge request={request} />
          </div>
          {request.propertyId && request.propertyName ? (
            <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm text-foreground/70">
              <PropertyNameWithThumb name={request.propertyName} photoUrls={propertyPhotos.get(request.propertyId)} className="max-w-full" />
              {request.propertyCity ? <span className="break-words">· {request.propertyCity}</span> : null}
            </p>
          ) : !request.propertyId ? (
            <p className="break-words text-sm text-foreground/70" data-testid="intervention-drawer-no-property">{noPropertyLabel(request, t)}</p>
          ) : null}
        </div>
      </div>

      <InterventionNow request={request} steps={actions.steps} busy={actions.busy} permissions={permissions} paymentSent={actions.paymentSent && awaitingStripe(request)} />

      {request.dispute || closedWithRefund(request) || paymentOutcomeOf(request) || HELD_BY_CASAZEN.has(request.paymentStatus ?? '') ? (
        <HostGuaranteePanel context="short-rent" request={request} canAct={permissions.canRequest && !closedWithRefund(request)} />
      ) : null}

      {request.group ? (
        <section aria-labelledby="intervention-drawer-group" className="space-y-3" data-testid="intervention-drawer-group">
          <h3 id="intervention-drawer-group" className="text-sm font-semibold">
            {t('interventions.group.title')}
          </h3>
          <InterventionGroup group={request.group} />
        </section>
      ) : null}

      <InterventionFacts request={request} compact />

      <section aria-labelledby="intervention-drawer-supplier" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="intervention-drawer-supplier" className="text-sm font-semibold">
            {t('interventions.detail.supplierTitle')}
          </h3>
          <ChangeSupplierButton request={request} canEdit={permissions.canRequest && !closedWithRefund(request)} />
        </div>
        <InterventionSupplier request={request} />
      </section>

      <InterventionPayerSection request={request} canEdit={permissions.canRequest && !closedWithRefund(request)} />

      {photos.length > 0 ? (
        <section aria-labelledby="intervention-drawer-photos" className="space-y-3">
          <h3 id="intervention-drawer-photos" className="text-sm font-semibold">
            {t('interventions.photos.title')}
          </h3>
          <InterventionPhotos request={request} />
        </section>
      ) : null}

      <section aria-labelledby="intervention-drawer-history" className="space-y-3">
        <h3 id="intervention-drawer-history" className="text-sm font-semibold">
          {t('longRentRequests.detail.historyTitle')}
        </h3>
        <InterventionHistory request={request} />
      </section>

      {mayCancel ? (
        <Button type="button" variant="outline" className={`${LINK} text-destructive`} onClick={() => actions.steps.cancel(request)} data-testid="intervention-drawer-cancel">
          <XCircle aria-hidden="true" className="mr-2 size-4" />
          {t('interventions.action.cancel')}
        </Button>
      ) : null}

      {actions.dialogs}
    </div>
  );
}
