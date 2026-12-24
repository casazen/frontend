import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileText, Info, Landmark, Pencil, ShieldCheck } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { ManualHint } from '@/components/shared/manual-hint';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { IstatCoverageNotice } from '@/features/compliance/components/istat-coverage-notice';
import { TICINO_LAYER_KIND, ticinoLayerPath } from '@/features/compliance/ticino/ticino-layer-address';
import { TicinoStructureIdForm } from '@/features/compliance/ticino/ticino-structure-id-form';
import { POLICE_CREDENTIALS_SECTION } from '@/features/compliance/lib/connection-health-model';
import { useScrollIntoView } from '@/hooks/use-scroll-into-view';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { requiresItalianCin } from '@/lib/cin-format';
import type { PropertyDetailDto } from '@/types';
import { propertyEditPath } from '../properties-paths';
import { PropertyCinBadge } from './property-cin-badge';
import { PropertyDocumentsSection } from './property-documents-section';
import { PropertyInstitutionalPortals } from './property-institutional-portals';
import { SwissRegistrationGuidance } from './swiss-registration-guidance';

interface PropertyDocumentsTabProps {
  property: PropertyDetailDto;
  /** `property.write`: the CIN can be changed and the Alloggiati Web credentials set (the API checks the same permission). */
  canWrite: boolean;
  onEditCin: () => void;
}

export function PropertyDocumentsTab({ property, canWrite, onEditCin }: PropertyDocumentsTabProps) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const drawer = useDetailDrawer();
  const credentialsRef = useScrollIntoView(useSearchParams()[0].get('section') === POLICE_CREDENTIALS_SECTION);

  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 gap-4 @3xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] @3xl:items-start">
        <div className="min-w-0 space-y-4">
          {requiresItalianCin(property.country) ? (
            <InfoCard
              icon={ShieldCheck}
              title={t('property.detail.cinTitle')}
              hint={
                <ManualHint page="cin-identificazione-ticino" anchor="cin-cosa-e-e-cosa-controlla-casazen" title={t('property.detail.cinTitle')}>
                  {t('property.detail.cinDescription')}
                </ManualHint>
              }
              data-testid="property-cin-card"
            >
              <div className="flex flex-wrap items-center gap-3">
                <PropertyCinBadge cinStatus={property.cinStatus} cinCode={property.cinCode} />
                {canWrite ? (
                  <Button type="button" variant="outline" size="sm" onClick={onEditCin}>
                    <Pencil aria-hidden="true" className="size-4" />
                    {t('property.detail.editCin')}
                  </Button>
                ) : null}
              </div>
              {property.cinIstatMismatch ? (
                <div className="flex flex-wrap items-center gap-1" role="note" data-testid="property-cin-istat-mismatch">
                  <StatusPill tone="info" icon={Info}>{t('property.cin.istatMismatchShort')}</StatusPill>
                  <ManualHint page="cin-identificazione-ticino" anchor="cin-cosa-e-e-cosa-controlla-casazen" title={t('property.drawer.cin')}>
                    {t('property.cin.istatMismatch')}
                  </ManualHint>
                </div>
              ) : null}
            </InfoCard>
          ) : (
            <SwissRegistrationGuidance propertyId={property.id} variant="page" canWrite={canWrite} municipalityHref={propertyEditPath(property.id)} />
          )}

          {property.isInTicino ? (
            <InfoCard
              icon={Landmark}
              title={t('swiss.property.title')}
              hint={
                <ManualHint page="cin-identificazione-ticino" anchor="notificare-gli-ospiti-alla-polizia-del-ticino" title={t('swiss.property.title')}>
                  {t('swiss.property.description')}
                </ManualHint>
              }
              data-testid="swiss-property-card"
            >
              {flags.guestRegistrationRegimes ? null : canWrite ? (
                <TicinoStructureIdForm propertyId={property.id} value={property.ticinoStructureId} />
              ) : (
                <p className="text-sm">{property.ticinoStructureId ?? t('swiss.property.noId')}</p>
              )}
              <div>
                <Button asChild variant="outline" size="sm" className="min-h-11">
                  <Link
                    to={ticinoLayerPath(property.id)}
                    onClick={(event) => {
                      if (drawer.open(TICINO_LAYER_KIND, property.id, { opener: event.currentTarget })) event.preventDefault();
                    }}
                    data-testid="ticino-police-link"
                  >
                    {t('swiss.property.open')}
                  </Link>
                </Button>
              </div>
            </InfoCard>
          ) : null}

          {property.country === 'IT' && (
            <div ref={credentialsRef} data-guide="police-credentials" tabIndex={-1} className="min-w-0 scroll-mt-20 space-y-4 outline-none">
              <PropertyInstitutionalPortals key={property.id} property={property} canWrite={canWrite} />
              <IstatCoverageNotice propertyId={property.id} showProof compact proofOnly />
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          <PropertyDocumentsSection icon={FileText} propertyId={property.id} documents={property.documents} country={property.country} />
        </div>
      </div>
    </div>
  );
}
