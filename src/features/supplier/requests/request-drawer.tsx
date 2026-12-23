import { useTranslation } from 'react-i18next';
import { DeskPanel } from '@/components/shared/desk/desk';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { ErrorState } from '@/components/shared/error-state';
import { SkeletonLine } from '@/components/ui/skeleton';
import { requestCode } from '@/lib/desk-when';
import { useSupplierInboxItem } from '@/queries/supplier/use-inbox';
import type { SupplierServiceRequest } from '@/types/service-request';
import { supplierPlaceLabel } from '@/features/service-requests/lib/place';
import { requestTitle } from './request-model';
import { SupplierStatePill } from './supplier-state-pill';
import { useRequestActions } from './use-request-actions';
import { useSupplierDesk } from './use-supplier-desk';

export function RequestDrawerTitle({ id }: DetailTitleProps) {
  const { t } = useTranslation();
  const { data } = useSupplierInboxItem(id);
  return <>{data ? requestTitle(data, t) : ''}</>;
}

export function RequestDrawerContent({ id, close }: DetailContentProps) {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useSupplierInboxItem(id);
  if (data) return <Loaded key={data.id} request={data} refetch={() => void refetch()} close={close} />;
  return (
    <DeskPanel kicker={t('supplier.requests.requestTitle')} title={t('supplier.requests.requestTitle')} close={close}>
      {isLoading ? <SkeletonLine lines={6} label={t('supplier.requests.loading')} /> : null}
      {isError || !isLoading ? <ErrorState testId="supplier-request-drawer-error" title={t('supplier.requests.loadError')} error={error} onRetry={() => void refetch()} /> : null}
    </DeskPanel>
  );
}

function Loaded({ request, refetch, close }: { request: SupplierServiceRequest; refetch: () => void; close: () => void }) {
  const { t } = useTranslation();
  const actions = useRequestActions(refetch);
  const desk = useSupplierDesk(request, actions);
  return (
    <DeskPanel
      kicker={t('requestDesk.supplier.kicker', { code: requestCode(request.id) })}
      title={requestTitle(request, t)}
      pill={<SupplierStatePill request={request} data-testid="supplier-request-state" />}
      sub={[request.clientName, request.propertyName ?? supplierPlaceLabel(request, t)].filter(Boolean).join(' · ')}
      close={close}
      footer={desk.footer}
      testId="supplier-request-drawer"
    >
      {desk.body}
      {actions.dialog}
    </DeskPanel>
  );
}
