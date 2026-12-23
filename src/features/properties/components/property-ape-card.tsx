import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { OverviewActions, OverviewCard } from '@/components/shared/overview-card';
import { Button } from '@/components/ui/button';
import { hasApeIdentification, latestApeDocument } from '@/lib/ape-documents';
import type { PropertyDetailDto } from '@/types';
import { propertyTabPath } from '../properties-paths';
import { ApeIdentificationForm } from './ape-identification-form';
import { ApeIdentificationText } from './ape-identification-text';

export function PropertyApeCard({ property, canWrite }: { property: PropertyDetailDto; canWrite: boolean }) {
  const { t } = useTranslation();
  const document = latestApeDocument(property.documents);

  return (
    <OverviewCard title={t('property.ape.title')} data-testid="property-ape-card">
      {!document ? (
        <>
          <p className="text-[0.8125rem]">{t('property.ape.missing')}</p>
          {canWrite ? (
            <OverviewActions>
              <Button asChild variant="outline" size="sm">
                <Link to={propertyTabPath(property.id, 'documents')}>{t('property.ape.upload')}</Link>
              </Button>
            </OverviewActions>
          ) : null}
        </>
      ) : canWrite ? (
        <ApeIdentificationForm key={`${document.id}:${document.apeCode ?? ''}`} propertyId={property.id} document={document} look="card" />
      ) : (
        <p className="text-[0.8125rem]">
          {hasApeIdentification(document)
            ? <ApeIdentificationText code={document.apeCode} energyClass={document.apeEnergyClass} />
            : t('property.documents.apeIdentificationMissing')}
        </p>
      )}
    </OverviewCard>
  );
}
