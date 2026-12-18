import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useWorkspace } from '@/hooks/use-workspace';
import { useProperties } from '@/queries/use-properties';
import { propertySheetPath } from '../property-sheet/property-sheet-model';

export function PropertySheetsPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const properties = useProperties({ mode: 'short' });
  const canCreate = hasPermission('short-rent', 'property.write');
  return (
    <div className="space-y-5" data-testid="settings-property-sheets">
      <PageHeader
        title={t('settingsCenter.pages.properties.title')}
        description={t('settingsCenter.pages.properties.description')}
        action={canCreate ? (
          <Button asChild variant="outline">
            <Link to="/app/short-rent/properties/create"><Plus aria-hidden="true" />{t('settingsCenter.propertySheets.create')}</Link>
          </Button>
        ) : undefined}
      />
      {properties.isPending ? (
        <div role="status" aria-busy="true" className="space-y-2">
          <span className="sr-only">{t('settingsCenter.propertySheets.loading')}</span>
          <Skeleton className="h-14 w-full" /><Skeleton className="h-14 w-full" />
        </div>
      ) : properties.isError ? (
        <ErrorState title={t('settingsCenter.propertySheets.loadError')} error={properties.error} onRetry={() => void properties.refetch()} />
      ) : (
        <ul className="divide-y rounded-xl border">
          {(properties.data ?? []).map((property) => (
            <li key={property.id}>
              <Link to={propertySheetPath(property.id)} className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {property.shortCode && <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold">{property.shortCode}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{property.name}</span>
                  <span className="block text-sm text-muted-foreground">{property.city}</span>
                </span>
                <span className="text-sm font-semibold text-primary-text">{t('settingsCenter.propertySheets.open')}</span>
                <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
