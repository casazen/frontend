import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChartColumn, Landmark, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { InfoCard } from '@/components/shared/calm';
import { ManualHint } from '@/components/shared/manual-hint';
import { Button } from '@/components/ui/button';
import { ComplianceDrawerButton } from '@/features/compliance/compliance-drawer/compliance-drawer-button';
import { Ross1000Panel } from '@/features/compliance/components/ross1000-panel';
import { IstatCredentialsCard } from '@/features/compliance/components/istat-credentials-card';
import { senderWizardPath } from '@/features/compliance/lib/connection-health-model';
import { istatAreaText } from '@/features/compliance/lib/istat-area';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import type { PropertyDetailDto } from '@/types';
import { useIstatCoverage } from '@/queries/use-istat-regions';
import { useDirectRoutes } from '@/queries/use-direct-routes';
import { DirectPortalActivation } from './direct-portal-activation';
import { ComoStayTourReport } from '@/features/reports/tourist-tax/como-staytour-report';
import { QuesturaCredentialsCard } from './questura-credentials-card';

export function PropertyInstitutionalPortals({ property, canWrite, section }: { property: PropertyDetailDto; canWrite: boolean; section?: 'alloggiati' | 'istat' | 'tax' }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const routes = useDirectRoutes(property.id);
  const coverage = useIstatCoverage(property.id, section === 'istat' && flags.octorateOnboarding);
  const direct = routes.isSuccess ? routes.data : undefined;
  const migrated = Boolean(direct?.effectiveFrom.alloggiati || direct?.effectiveFrom.istat);
  const senderPath = canWrite ? senderWizardPath(property.id, hasPermission) : null;
  const canReadReport = hasPermission('short-rent', 'payment.read');
  const isComo = property.comuneIstatCode
    ? property.comuneIstatCode === '013075'
    : property.city?.trim().toLowerCase() === 'como';

  const istatConfigured = flags.octorateOnboarding || direct?.istatSupported || direct?.effectiveFrom.istat;
  const hasRossPanel = property.comuneIstatCode?.startsWith('013');
  const areaText = istatAreaText(direct?.istatArea?.status);
  return (
    <>
      {routes.isError && section !== 'istat' && section !== 'tax' && (
        <p role="alert" className="text-sm @3xl:col-span-2">
          {t('institutionalPortals.routeError')} <Button variant="ghost" onClick={() => void routes.refetch()}>{t('questuraCredentials.retry')}</Button>
        </p>
      )}
      {(!section || section === 'alloggiati') && <InfoCard
        icon={ShieldCheck}
        title={t('connectionHealth.topic.Alloggiati')}
        hint={
          <ManualHint page="alloggiati-istat" anchor="cosa-ti-serve-per-inviare-le-credenziali-di-alloggiati-web" title={t('connectionHealth.topic.Alloggiati')}>
            {t('questuraCredentials.description')}
          </ManualHint>
        }
        action={!migrated && senderPath ? { label: t('institutionalPortals.sender'), href: senderPath } : undefined}
        data-testid="institutional-portal-alloggiati"
      >
        <QuesturaCredentialsCard propertyId={property.id} canEdit={canWrite} embedded />
        {direct && <DirectPortalActivation propertyId={property.id} service="alloggiati" routes={direct} canWrite={canWrite} />}
        {!migrated && <ComplianceDrawerButton target={{ topic: 'Alloggiati', propertyId: property.id }} subject="Alloggiati Web" />}
      </InfoCard>}
      {section === 'istat' && !istatConfigured && !hasRossPanel && !routes.isError && <p role="status">{t(routes.isPending ? 'guestPortal.host.loading' : areaText ?? 'accountSettings.portals.istatUnavailable')}</p>}
      {(!section || section === 'istat') && istatConfigured && (
        <InfoCard
          icon={ChartColumn}
          title={t(section === 'istat' ? 'accountSettings.portals.transmission' : 'connectionHealth.topic.Istat')}
          hint={
            <ManualHint page="alloggiati-istat" anchor="comunicare-l-istat-della-tua-regione" title={t(section === 'istat' ? 'accountSettings.portals.transmission' : 'connectionHealth.topic.Istat')}>
              {t('istatCredentials.description')} {t('istatCredentials.hints.structureCode')}
            </ManualHint>
          }
          data-testid="institutional-portal-istat"
        >
          {section === 'istat' && direct && <DirectPortalActivation propertyId={property.id} service="istat" routes={direct} canWrite={canWrite} settingsSwitch />}
          {section === 'istat' && <dl className="grid gap-3 text-sm">
            {[[t('accountSettings.portals.service'), coverage.data?.system || (property.regionCode === 'LOM' ? 'ROSS1000' : null)], [t('accountSettings.portals.region'), coverage.data?.regionName || property.regionCode]].map(([label, value]) => <div key={label} className="grid items-center gap-1 sm:grid-cols-[minmax(9rem,1fr)_2fr] sm:gap-x-4">
              <dt className="font-medium">{label}</dt><dd className="rounded-md border bg-muted/40 px-3 py-2">{value || '—'}</dd>
            </div>)}
          </dl>}
          {areaText && !direct?.effectiveFrom.istat && <p className="text-sm" data-testid="istat-area-note">{t(areaText)}</p>}
          {!section && property.regionCode === 'LOM' && (
            <p className="flex flex-wrap items-center gap-2 text-sm font-medium" data-testid="institutional-portal-ross1000">
              <BrandLogo brand="Ross1000" variant="chip" />
              {t('institutionalPortals.ross1000')}
            </p>
          )}
          <IstatCredentialsCard propertyId={property.id} canEdit={canWrite} embedded rows={section === 'istat'} />
          {!section && direct && <DirectPortalActivation propertyId={property.id} service="istat" routes={direct} canWrite={canWrite} />}
          {!migrated && <ComplianceDrawerButton target={{ topic: 'Istat', propertyId: property.id }} subject="ISTAT" />}
        </InfoCard>
      )}
      {(!section || section === 'istat') && hasRossPanel && (
        <Ross1000Panel propertyId={property.id} canWrite={canWrite} canSend={Boolean(direct?.istatAvailable && direct?.effectiveFrom.istat)} />
      )}
      {(!section || section === 'tax') && <InfoCard
        icon={Landmark}
        title={t('institutionalPortals.tax')}
        hint={
          <ManualHint
            page="imposta-soggiorno-documenti"
            anchor={isComo ? 'come-viene-rendicontata' : 'come-casazen-calcola-l-imposta-di-soggiorno'}
            title={t('institutionalPortals.tax')}
          >
            {t(isComo ? 'institutionalPortals.como' : 'institutionalPortals.municipality')}
          </ManualHint>
        }
        data-testid="institutional-portal-tax"
      >
        <div className="flex flex-wrap gap-2">
          {canReadReport && (
            <Button asChild variant="outline" size="sm"><Link to="/app/short-rent/reports/tourist-tax">{t('institutionalPortals.report')}</Link></Button>
          )}
          {isComo && (
            <Button asChild variant="outline" size="sm">
              <a href="https://imposta-soggiorno.org/como/index_op.php" target="_blank" rel="noopener noreferrer">{t('institutionalPortals.openComo')}</a>
            </Button>
          )}
        </div>
        {isComo && canReadReport && <ComoStayTourReport propertyId={property.id} propertyName={property.name} />}
      </InfoCard>}
    </>
  );
}
