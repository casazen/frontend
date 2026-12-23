import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { OverviewRow } from '@/components/shared/overview-card';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { ConnectionHealthPanel } from '@/features/compliance/components/connection-health-panel';
import { POLICE_CREDENTIALS_SECTION } from '@/features/compliance/lib/connection-health-model';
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

  return (
    <ConnectionHealthPanel
      propertyId={property.id}
      timeZone={property.timezone}
      policeDetail={<PoliceCredentials propertyId={property.id} canWrite={canWrite} />}
      extraRow={<TouristTaxRow property={property} canWrite={canWrite} />}
    >
      {canGoDirect ? (
        <Button asChild variant="ink" size="sm" className="self-start">
          <Link to={policeSettingsPath(property.id)} data-testid="property-direct-send">{t('institutionalPortals.chooseDirect')}</Link>
        </Button>
      ) : null}
    </ConnectionHealthPanel>
  );
}

function PoliceCredentials({ propertyId, canWrite }: { propertyId: string; canWrite: boolean }) {
  const { t } = useTranslation();
  const credentials = useQuesturaCredentialsStatus(propertyId);
  if (!credentials.data) return null;
  const { configured, configuredAt } = credentials.data;
  const state = configured
    ? configuredAt
      ? t('property.police.credentialsSince', { date: formatDate(configuredAt) })
      : t('property.police.credentialsSet')
    : t('property.police.credentialsMissing');

  return (
    <div className="flex flex-wrap items-center justify-between gap-2" data-testid="property-police-credentials">
      <p className="text-[0.8125rem] text-foreground/70">{state}</p>
      {canWrite ? (
        <Button asChild variant="outline" size="sm">
          <Link to={policeSettingsPath(propertyId)}>{t(configured ? 'institutionalPortals.verifyAccount' : 'property.police.setCredentials')}</Link>
        </Button>
      ) : null}
    </div>
  );
}

function TouristTaxRow({ property, canWrite }: { property: PropertyDetailDto; canWrite: boolean }) {
  const { t, i18n } = useTranslation();
  const tax = useMunicipalityRate(property.id);
  if (!tax.data) return null;
  const { rate, officialRateInForce } = tax.data;
  const known = Boolean(rate) || officialRateInForce;
  const municipality = t('property.police.municipality', { city: tax.data.city || property.city });
  const amount = rate ? t('property.police.perNight', { amount: formatMoney(rate.ratePerPersonPerNight, 'EUR', i18n.language, t) }) : null;

  return (
    <OverviewRow title={t('institutionalPortals.tax')} detail={[municipality, amount].filter(Boolean).join(' · ')} data-testid="property-tourist-tax-row">
      {known ? (
        <StatusPill tone="success" icon={CheckCircle2}>{t('property.police.taxSet')}</StatusPill>
      ) : (
        <StatusPill tone="warning" icon={AlertTriangle}>{t('property.police.taxMissing')}</StatusPill>
      )}
      {!known && canWrite ? (
        <Button asChild variant="outline" size="sm">
          <Link to={`?${TAX_RATE_PARAM}=1`} preventScrollReset>{t('property.police.setTax')}</Link>
        </Button>
      ) : null}
    </OverviewRow>
  );
}
