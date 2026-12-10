import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { PropertyInstitutionalPortals } from '@/features/properties/components/property-institutional-portals';
import { propertyEditPath, propertyTabPath } from '@/features/properties/properties-paths';
import { useProperties, usePropertyDetail } from '@/queries/use-properties';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn } from '@/lib/utils';

import { PropertyCapacityForm } from './property-capacity-form';
import { PORTAL_SECTIONS } from './portal-sections';

type Section = keyof typeof PORTAL_SECTIONS;

export function AgencyPortalsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { hasPermission } = useWorkspace();
  const canOpen = useCommercialRouteAccess();
  const properties = useProperties({ mode: 'short' });
  const rows = properties.data ?? [];
  const current = rows.find(row => row.id === params.get('property')) ?? (rows.length === 1 ? rows[0] : undefined);
  const detail = usePropertyDetail(current?.id ?? '');
  const selected = params.get('portal');
  const section = Object.keys(PORTAL_SECTIONS).find(key => key === selected) as Section | undefined ?? 'general';
  const property = current && detail.data;
  const canWrite = hasPermission('short-rent', 'property.write') && canOpen('/app/short-rent/properties/create');
  const failure = properties.isError ? properties : detail.isError ? detail : undefined;
  return (
    <div className="space-y-5">
      <PageHeader title={t('accountSettings.portals.title')} crumbs={[
        { label: t('nav.accountSettings'), to: '/app/account/settings' },
        { label: t('accountSettings.portals.title'), to: '/app/account/settings?category=reference' },
        { label: t(PORTAL_SECTIONS[section]) },
      ]} />
      <Button asChild variant="outline" className="md:hidden"><Link to="/app/account/settings?category=reference">{t('accountSettings.portals.title')}</Link></Button>
      <label className="flex max-w-lg flex-wrap items-center gap-3 text-sm font-medium">
        {t('workspaceView.property')}
        <select className="min-h-11 rounded-lg border bg-background px-3" value={current?.id ?? ''} onChange={event => setParams({ portal: section, property: event.target.value })}>
          {!current && <option value="">{t('workspaceView.chooseProperty')}</option>}
          {rows.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select>
      </label>
      {failure && <p role="alert">{t('guestPortal.host.unavailable')} <Button variant="outline" onClick={() => void failure.refetch()}>{t('questuraCredentials.retry')}</Button></p>}
      {(properties.isPending || (current && detail.isPending)) && <p role="status">{t('guestPortal.host.loading')}</p>}
      {properties.isSuccess && rows.length === 0 && <p>{t('guestPortal.setup.noProperties')}</p>}
      {property && <div className="grid items-start gap-5 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label={t('accountSettings.portals.title')} className="grid gap-1 rounded-2xl border bg-card p-2">
          {Object.entries(PORTAL_SECTIONS).map(([key, label]) => <Link key={key} to={{ search: new URLSearchParams({ property: property.id, portal: key }).toString() }}
            aria-current={key === section ? 'page' : undefined}
            className={cn('flex min-h-11 items-center rounded-lg border-s-2 border-transparent px-3 text-sm hover:bg-muted', key === section && 'border-s-[#fa9064] bg-muted font-semibold')}>
            {t(label)}
          </Link>)}
        </nav>
        <div className="min-w-0 space-y-4" key={property.id}>
          {section === 'general' ? <section className="space-y-3 rounded-2xl border bg-card p-5">
            <h2 className="font-semibold">{t(PORTAL_SECTIONS.general)}</h2>
            <p className="text-lg font-medium">{property.name}</p>
            <p>{[property.address, property.postalCode, property.city].filter(Boolean).join(', ')}</p>
            {property.cinCode && <p>{t('property.detail.cinTitle')} · {property.cinCode}</p>}
            {canWrite && <Button asChild variant="outline"><Link to={propertyEditPath(property.id)}>{t('common.edit')}</Link></Button>}
          </section> : property.country === 'IT' ? <>
            <PropertyInstitutionalPortals property={property} canWrite={canWrite} section={section} />
            {section === 'istat' && <PropertyCapacityForm property={property} canWrite={canWrite} />}
          </> :
            <section className="space-y-3 rounded-2xl border bg-card p-5"><p>{t('accountSettings.portals.italy')}</p>
              <Button asChild variant="outline"><Link to={propertyTabPath(property.id, 'documents')}>{t('property.detail.tabs.documents')}</Link></Button>
            </section>}
        </div>
      </div>}
    </div>
  );
}
