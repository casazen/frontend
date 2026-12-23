import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { OverviewActions, OverviewFact, OverviewRow } from '@/components/shared/overview-card';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { ConnectionHealthPanel } from '@/features/compliance/components/connection-health-panel';
import { POLICE_CREDENTIALS_SECTION } from '@/features/compliance/lib/connection-health-model';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { formatMoney } from '@/lib/money-format';
import { formatDate } from '@/lib/utils';
import { useMunicipalityRate } from '@/queries/use-checkin-wizard';
import { useDirectRoutes } from '@/queries/use-direct-routes';
import { useQuesturaCredentialsStatus } from '@/queries/use-questura-credentials';
import type { PropertyDetailDto } from '@/types';
import { propertyTabPath } from '../properties-paths';
import { TAX_RATE_PARAM } from '../lib/tax-rate-address';

const policeSettingsPath = (propertyId: string) => `${propertyTabPath(propertyId, 'documents')}&section=${POLICE_CREDENTIALS_SECTION}`;

export function PropertyPoliceCard({ property, canWrite }: { property: PropertyDetailDto; canWrite: boolean }) {
  const { t } = useTranslation();
  const routes = useDirectRoutes(property.id);
  const canGoDirect = canWrite && routes.data?.alloggiatiAvailable === true && !routes.data.effectiveFrom.alloggiati;
  const credentials = useQuesturaCredentialsStatus(property.id).data;
  const configured = credentials?.configured === true;
  const credentialsText = !configured
    ? t('property.police.credentialsMissing')
    : credentials.configuredAt
      ? t('property.police.credentialsSince', { date: formatDate(credentials.configuredAt) })
      : t('property.police.credentialsSet');

  return (
    <ConnectionHealthPanel
      propertyId={property.id}
      timeZone={property.timezone}
      policeDetail={credentials ? credentialsText : undefined}
      policeAction={
        credentials && canWrite ? (
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link to={policeSettingsPath(property.id)} data-testid="property-police-credentials">{t(configured ? 'institutionalPortals.verifyAccount' : 'property.police.setCredentials')}</Link>
          </Button>
        ) : undefined
      }
      extraRow={<TouristTaxRow property={property} canWrite={canWrite} />}
    >
      {canGoDirect ? (
        <OverviewActions>
          <Button asChild variant="ink" size="sm">
            <Link to={policeSettingsPath(property.id)} data-testid="property-direct-send">{t('institutionalPortals.chooseDirect')}</Link>
          </Button>
        </OverviewActions>
      ) : null}
    </ConnectionHealthPanel>
  );
}

function TouristTaxRow({ property, canWrite }: { property: PropertyDetailDto; canWrite: boolean }) {
  const { t, i18n } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const tax = useMunicipalityRate(property.id);
  if (!tax.data) return null;
  const { rate, officialRateInForce } = tax.data;
  const known = Boolean(rate) || officialRateInForce;
  const municipality = t('property.police.municipality', { city: tax.data.city || property.city });
  const price = rate ? formatMoney(rate.ratePerPersonPerNight, 'EUR', i18n.language, t) : null;
  const pill = known ? (
    <StatusPill tone="success">{t('property.police.taxSet')}</StatusPill>
  ) : (
    <StatusPill tone="warning" icon={AlertTriangle}>{t('property.police.taxMissing')}</StatusPill>
  );
  const setTax = !known && canWrite ? (
    <Button asChild variant="outline" size="sm">
      <Link to={`?${TAX_RATE_PARAM}=1`} preventScrollReset>{t('property.police.setTax')}</Link>
    </Button>
  ) : null;

  if (phone) {
    return (
      <>
        <OverviewFact label={t('institutionalPortals.tax')} data-testid="property-tourist-tax-row">{price ?? pill}</OverviewFact>
        {setTax ? <OverviewActions>{setTax}</OverviewActions> : null}
      </>
    );
  }

  return (
    <OverviewRow title={t('institutionalPortals.tax')} detail={[municipality, price && t('property.police.perNight', { amount: price })].filter(Boolean).join(' · ')} className="last:border-b" data-testid="property-tourist-tax-row">
      {pill}
      {setTax}
    </OverviewRow>
  );
}
