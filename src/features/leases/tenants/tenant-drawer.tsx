import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { DetailPosition } from '@/components/shared/detail-drawer/detail-position';
import { neighbours } from '@/components/shared/detail-drawer/list-neighbours';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { readListState } from '@/components/shared/list-view/list-state';
import { ErrorState } from '@/components/shared/error-state';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import { useShownTenants, useTenant } from '@/queries/use-long-rent-tenants';
import type { TenantDetail, TenantErasureResult } from '@/types';
import { TENANT_DRAWER_KIND, TENANTS_PAGE_SIZE } from './paths';
import { TenantErasureResultDialog } from './tenant-erasure-result-dialog';
import { TenantSections, TenantSkeleton } from './tenant-detail-page';
import { tenantCitizenshipText, tenantName } from './tenant-format';
import { tenantViewOfChip, useTenantsList } from './tenants-list';

export function TenantDrawerTitle({ id }: DetailTitleProps) {
  const { data } = useTenant(id);
  return <>{data ? tenantName(data.tenant) : ''}</>;
}

export function TenantDrawerContent({ id }: DetailContentProps) {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useTenant(id);
  const [erased, setErased] = useState<TenantErasureResult | null>(null);

  let content;
  if (isLoading) content = <TenantSkeleton label={t('longRentTenants.detail.loading')} />;
  else if (isError && getHttpStatus(error) !== 404) {
    content = <ErrorState testId="tenant-panel-error" title={t('longRentTenants.detail.loadError')} error={error} onRetry={() => void refetch()} />;
  } else if (!data) {
    content = (
      <div className="py-8 text-center" data-testid="tenant-panel-not-found">
        <h2 className="mb-2 text-lg font-semibold">{t('longRentTenants.detail.notFound')}</h2>
        <p className="text-muted-foreground">{t('longRentTenants.detail.notFoundDescription')}</p>
      </div>
    );
  } else content = <TenantPanel data={data} onErased={setErased} />;

  return (
    <>
      {content}
      <TenantErasureResultDialog result={erased} onClose={() => setErased(null)} />
    </>
  );
}

function TenantPanel({ data, onErased }: { data: TenantDetail; onErased: (result: TenantErasureResult) => void }) {
  const { t } = useTranslation();
  const drawer = useDetailDrawer();
  const { hasPermission } = useWorkspace();
  const canManage = hasPermission('long-rent', 'lease.create');
  const [params] = useSearchParams();
  const list = useTenantsList(canManage, true);
  const state = readListState(list, params);
  const search = state.q.trim();
  const shown = useShownTenants({ view: tenantViewOfChip(state.chip), q: search || undefined, page: state.page, pageSize: TENANTS_PAGE_SIZE });
  const rows = shown.data?.items ?? [];
  const { index, previous, next } = neighbours(rows, data.tenant.id);

  return (
    <div className="space-y-6" data-testid="tenant-panel">
      {index >= 0 ? (
        <DetailPosition
          label={t('longRentTenants.panel.position', { index: (state.page - 1) * TENANTS_PAGE_SIZE + index + 1, count: Math.max(shown.data?.total ?? 0, rows.length) })}
          previousLabel={t('longRentTenants.panel.previous')}
          nextLabel={t('longRentTenants.panel.next')}
          onPrevious={previous ? () => drawer.open(TENANT_DRAWER_KIND, previous.id) : undefined}
          onNext={next ? () => drawer.open(TENANT_DRAWER_KIND, next.id) : undefined}
          testId="tenant-panel"
        />
      ) : null}
      <p className="text-sm text-muted-foreground">{t('longRentTenants.detail.description', { citizenship: tenantCitizenshipText(data.tenant, t) })}</p>
      <TenantSections data={data} canManage={canManage} onErased={onErased} stacked />
    </div>
  );
}
