import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Settings } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { PropertyCinDialog } from '@/features/properties/components/property-cin-dialog';
import { PropertyDocumentsTab } from '@/features/properties/components/property-documents-tab';
import { useWorkspace } from '@/hooks/use-workspace';
import { useUpdatePropertyCin } from '@/queries/use-cin';
import { usePropertyDetail } from '@/queries/use-properties';
import type { Property } from '@/types';

/** CIN, Alloggiati, ISTAT and the documents of one property; the agency-wide channels stay in Impostazioni › Adempimenti. */
export function SheetComplianceSection({ property }: { property: Property }) {
  const { t } = useTranslation();
  const detail = usePropertyDetail(property.id);
  const { hasPermission } = useWorkspace();
  const updateCin = useUpdatePropertyCin();
  const [cinOpen, setCinOpen] = useState(false);
  const canWrite = hasPermission('short-rent', 'property.write');

  if (detail.isLoading) return <Skeleton className="h-48 w-full" />;
  if (detail.isError || !detail.data) return <ErrorState title={t('propertySheet.loadError')} error={detail.error} onRetry={() => void detail.refetch()} />;

  return (
    <div className="space-y-4" data-testid="sheet-compliance">
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Settings aria-hidden="true" className="size-4" />
        {t('propertySheet.compliance.agencyHint')}
        <Link className="font-medium text-primary-text underline-offset-4 hover:underline" to={`${SETTINGS_ROOT}/compliance/portals`}>
          {t('propertySheet.compliance.configure')}
        </Link>
      </p>
      <PropertyDocumentsTab property={detail.data} canWrite={canWrite} onEditCin={() => setCinOpen(true)} />
      <PropertyCinDialog
        propertyId={property.id}
        open={cinOpen}
        onOpenChange={setCinOpen}
        cinStatus={detail.data.cinStatus}
        cinCode={detail.data.cinCode}
        isSaving={updateCin.isPending}
        onSave={async (cinCode) => {
          await updateCin.mutateAsync({ propertyId: property.id, cinCode });
        }}
      />
    </div>
  );
}
