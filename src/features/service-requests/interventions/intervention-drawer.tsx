import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DeskPanel } from '@/components/shared/desk/desk';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { getHttpStatus } from '@/lib/api-errors';
import { requestCode } from '@/lib/desk-when';
import { useIntervention } from '@/queries/use-service-requests';
import type { ServiceRequest } from '@/types/service-request';
import { noPropertyLabel } from '../lib/place';
import { useInterventionDesk } from './use-intervention-desk';
import { useInterventionRows } from './intervention-rows';
import { InterventionStatusBadge } from './intervention-status-badge';
import { INTERVENTION_DRAWER_KIND, INTERVENTIONS_PATH } from './paths';
import { useHostPermissions } from './use-host-permissions';
import { useInterventionActions, type InterventionActions } from './use-intervention-actions';

export function InterventionDrawerTitle({ id }: DetailTitleProps) {
  const { t } = useTranslation();
  const { data: request } = useIntervention(id);
  return request ? <>{requestTitle(request, t)}</> : null;
}

export function InterventionDrawerContent({ id, close }: DetailContentProps) {
  const { t } = useTranslation();
  const actions = useInterventionActions();
  const { data: request, isLoading, isError, error, refetch } = useIntervention(id, { poll: actions.paymentSent });

  if (request) return <Loaded key={request.id} request={request} actions={actions} close={close} />;
  return (
    <DeskPanel kicker={t('interventions.detail.fallbackTitle')} title={t('interventions.detail.fallbackTitle')} close={close}>
      {isLoading ? (
        <SkeletonLine lines={5} />
      ) : isError && getHttpStatus(error) !== 404 ? (
        <ErrorState title={t('interventions.drawer.loadError')} error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="space-y-3 text-sm" data-testid="intervention-drawer-missing">
          <p>{t('interventions.drawer.missing')}</p>
          <Button asChild variant="outline">
            <Link to={INTERVENTIONS_PATH}>{t('interventions.detail.backToList')}</Link>
          </Button>
        </div>
      )}
    </DeskPanel>
  );
}

function Loaded({ request, actions, close }: { request: ServiceRequest; actions: InterventionActions; close: () => void }) {
  const { t } = useTranslation();
  const permissions = useHostPermissions();
  const desk = useInterventionDesk(request, actions, permissions);
  const drawer = useDetailDrawer();
  const { ids, offset, total } = useInterventionRows();
  const index = ids.indexOf(request.id);
  const go = (to: string | undefined) => (to ? () => void drawer.open(INTERVENTION_DRAWER_KIND, to) : undefined);
  const place = request.propertyId ? request.propertyName : noPropertyLabel(request, t);

  return (
    <DeskPanel
      kicker={index >= 0 ? t('requestDesk.host.position', { index: offset + index + 1, total }) : t('requestDesk.host.kicker', { code: requestCode(request.id) })}
      title={requestTitle(request, t)}
      pill={<InterventionStatusBadge request={request} data-testid="intervention-status" />}
      sub={[place, request.supplierName].filter(Boolean).join(' · ')}
      close={close}
      position={index >= 0 ? { onPrevious: go(ids[index - 1]), onNext: go(ids[index + 1]) } : undefined}
      footer={desk.footer}
      testId="intervention-drawer"
    >
      {desk.body}
      {desk.dialogs}
    </DeskPanel>
  );
}
