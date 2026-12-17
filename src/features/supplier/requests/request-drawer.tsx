import { useTranslation } from 'react-i18next';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { ErrorState } from '@/components/shared/error-state';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useSupplierInboxItem } from '@/queries/supplier/use-inbox';
import { CategoryMark } from '@/features/marketplace/components/category-mark';
import { RequestDispute } from '../inquiry/dispute-block';
import { RequestWho } from './request-cells';
import { RequestChecklistPreview } from './request-checklist-preview';
import { requestTitle } from './request-model';
import { RequestFacts, RequestNow, RequestStateBadge } from './request-parts';
import { useRequestActions } from './use-request-actions';

export function RequestDrawerTitle({ id }: DetailTitleProps) {
  const { t } = useTranslation();
  const { data } = useSupplierInboxItem(id);
  return <>{data ? requestTitle(data, t) : ''}</>;
}

export function RequestDrawerContent({ id }: DetailContentProps) {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useSupplierInboxItem(id);
  const actions = useRequestActions(() => void refetch());

  if (isLoading) return <SkeletonLine lines={6} label={t('supplier.requests.loading')} />;
  if (isError || !data) {
    return <ErrorState testId="supplier-request-drawer-error" title={t('supplier.requests.loadError')} error={error} onRetry={() => void refetch()} />;
  }

  return (
    <div className="min-w-0 space-y-6" data-testid="supplier-request-drawer">
      <div className="flex min-w-0 items-start gap-3">
        <CategoryMark category={data.category} />
        <div className="min-w-0 space-y-1">
          <RequestStateBadge request={data} size="lg" />
          <RequestWho request={data} />
        </div>
      </div>
      <RequestChecklistPreview request={data} />
      <RequestNow request={data} actions={actions} inDrawer />
      <RequestDispute request={data} suspended={actions.suspended} />
      <RequestFacts request={data} compact />
      {actions.dialog}
    </div>
  );
}
