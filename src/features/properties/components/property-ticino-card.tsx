import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { OverviewCard } from '@/components/shared/overview-card';
import { Button } from '@/components/ui/button';
import { TICINO_LAYER_KIND, ticinoLayerPath } from '@/features/compliance/ticino/ticino-layer-address';

export function PropertyTicinoCard({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const drawer = useDetailDrawer();
  return (
    <OverviewCard title={t('swiss.property.title')} data-testid="property-ticino-card">
      <p className="text-sm">{t('swiss.property.description')}</p>
      <Button asChild variant="ink" size="sm" className="self-start">
        <Link
          to={ticinoLayerPath(propertyId)}
          onClick={(event) => {
            if (drawer.open(TICINO_LAYER_KIND, propertyId, { opener: event.currentTarget })) event.preventDefault();
          }}
          data-testid="property-overview-ticino"
        >
          {t('swiss.property.open')}
        </Link>
      </Button>
    </OverviewCard>
  );
}
