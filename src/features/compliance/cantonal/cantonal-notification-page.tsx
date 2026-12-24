import { Landmark } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { ComplianceRow, ROW_BUTTON } from '@/features/compliance/components/compliance-row';
import { layerIdOf } from '@/features/compliance/lib/layer-address';
import { SWISS_LAYER_KIND, swissLayerPath } from '@/features/compliance/swiss/swiss-layer-address';
import { TICINO_LAYER_KIND, ticinoLayerPath } from '@/features/compliance/ticino/ticino-layer-address';
import { useComplianceSummary } from '@/features/compliance/use-compliance';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { formatStayDate } from '@/lib/stay-dates';
import { useProperties } from '@/queries/use-properties';
import type { Property } from '@/types';

const NO_PROPERTIES: Property[] = [];

export function CantonalNotificationPage() {
  const { t, i18n } = useTranslation();
  const drawer = useDetailDrawer();
  const { flags } = useFeatureFlags();
  const properties = useProperties({ mode: 'short' });
  const summary = useComplianceSummary();
  const swiss = (Array.isArray(properties.data) ? properties.data : NO_PROPERTIES).filter(
    (property) => property.isInTicino || (property.country === 'CH' && flags.guestRegistrationRegimes),
  );
  const pending = [...(summary.data?.ticinoNotifications?.items ?? []), ...(summary.data?.swissNotifications?.items ?? [])];

  return (
    <AppShell>
      <div className="space-y-6" data-testid="cantonal-page">
        <PageHeader title={t('nav.cantonalNotification')} description={t('cantonalPage.description')} crumbs="auto" />
        {properties.isError ? (
          <ErrorState title={t('cantonalPage.loadError')} error={properties.error} onRetry={() => void properties.refetch()} />
        ) : properties.isLoading ? (
          <SkeletonLine lines={3} />
        ) : swiss.length === 0 ? (
          <EmptyState icon={Landmark} title={t('cantonalPage.empty.title')} description={t('cantonalPage.empty.description')} />
        ) : (
          <ul role="list" className="divide-y divide-border border-y bg-card">
            {swiss.map((property) => {
              const days = pending.flatMap((item) => (item.propertyId === property.id && item.period ? [item.period] : [])).sort();
              const kind = property.isInTicino ? TICINO_LAYER_KIND : SWISS_LAYER_KIND;
              const path = property.isInTicino ? ticinoLayerPath(property.id, days[0]) : swissLayerPath(property.id, days[0]);
              const layerId = layerIdOf(property.id, days[0]);
              return (
                <ComplianceRow
                  key={property.id}
                  icon={Landmark}
                  title={property.name}
                  sub={property.city}
                  detail={days.length > 0 ? t('cantonalPage.days', { days: days.map((day) => formatStayDate(day, i18n.language, { day: 'numeric', month: 'long' })).join(', ') }) : undefined}
                  testId={`cantonal-row-${property.id}`}
                  action={
                    <Button asChild size="sm" variant={days.length > 0 ? 'default' : 'outline'} className={ROW_BUTTON}>
                      <Link
                        to={path}
                        aria-label={`${t('cantonalPage.open')}: ${property.name}`}
                        onClick={(event) => {
                          if (layerId && drawer.open(kind, layerId, { opener: event.currentTarget })) event.preventDefault();
                        }}
                      >
                        {t('cantonalPage.open')}
                      </Link>
                    </Button>
                  }
                />
              );
            })}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
