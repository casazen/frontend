import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { OverviewCard } from '@/components/shared/overview-card';
import { Button } from '@/components/ui/button';
import { hasApeIdentification, latestApeDocument } from '@/lib/ape-documents';
import type { PropertyDetailDto } from '@/types';
import { propertyTabPath } from '../properties-paths';
import { ApeIdentificationForm } from './ape-identification-form';

export function PropertyApeCard({ property, canWrite }: { property: PropertyDetailDto; canWrite: boolean }) {
  const { t } = useTranslation();
  const document = latestApeDocument(property.documents);

  return (
    <OverviewCard title={t('property.ape.title')} data-testid="property-ape-card">
      {!document ? (
        <>
          <p className="text-sm">{t('property.ape.missing')}</p>
          {canWrite ? (
            <Button asChild variant="outline" size="sm" className="self-start">
              <Link to={propertyTabPath(property.id, 'documents')}>{t('property.ape.upload')}</Link>
            </Button>
          ) : null}
        </>
      ) : canWrite ? (
        <ApeIdentificationForm key={`${document.id}:${document.apeCode ?? ''}`} propertyId={property.id} document={document} look="card" />
      ) : (
        <p className="text-sm">
          {hasApeIdentification(document)
            ? t('property.documents.apeIdentification', { code: document.apeCode, energyClass: document.apeEnergyClass })
            : t('property.documents.apeIdentificationMissing')}
        </p>
      )}
    </OverviewCard>
  );
}
