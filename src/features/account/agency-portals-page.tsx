import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { SettingsCard } from '@/components/shared/settings-card';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { PropertyInstitutionalPortals } from '@/features/properties/components/property-institutional-portals';
import { propertyEditPath, propertyTabPath } from '@/features/properties/properties-paths';
import { useProperties, usePropertyDetail } from '@/queries/use-properties';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { isValidCin, requiresItalianCin } from '@/lib/cin-format';
import { useWorkspace } from '@/hooks/use-workspace';

import { PropertyCapacityForm } from './property-capacity-form';
const CIN_BADGE = { valid: 'success', missing: 'warning', invalid: 'destructive' } as const;

export function AgencyPortalsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { hasPermission } = useWorkspace();
  const canOpen = useCommercialRouteAccess();
  const properties = useProperties({ mode: 'short' });
  const rows = properties.data ?? [];
  const current = rows.find(row => row.id === params.get('property')) ?? rows[0];
  const detail = usePropertyDetail(current?.id ?? '');
  const selected = params.get('portal');
  const property = current && detail.data;
  const cin = !property?.cinCode?.trim() ? 'missing' : isValidCin(property.cinCode) ? 'valid' : 'invalid';
  const canWrite = hasPermission('short-rent', 'property.write') && canOpen('/app/short-rent/properties/create');
  const failure = properties.isError ? properties : detail.isError ? detail : undefined;
  const shown = property?.id;
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown && selected) card.current?.querySelector(`[data-portal="${CSS.escape(selected)}"]`)?.scrollIntoView?.({ block: 'start' });
  }, [shown, selected]);

  return (
    <div className="space-y-4" ref={card}>
      <PageHeader title={t('accountSettings.portals.title')} />
      <Field label={t('workspaceView.property')}>
        <Select value={current?.id ?? ''} onChange={event => setParams({ property: event.target.value })}>
          {rows.map(row => <option key={row.id} value={row.id}>{row.shortCode ? `${row.shortCode} · ${row.name}` : row.name}</option>)}
        </Select>
      </Field>
      {failure && <p role="alert">{t('guestPortal.host.unavailable')} <Button variant="outline" onClick={() => void failure.refetch()}>{t('questuraCredentials.retry')}</Button></p>}
      {(properties.isPending || (current && detail.isPending)) && <p role="status">{t('guestPortal.host.loading')}</p>}
      {properties.isSuccess && rows.length === 0 && <p>{t('guestPortal.setup.noProperties')}</p>}
      {property && <div className="min-w-0 space-y-4" key={property.id}>
        <Alert variant="info" action={
          <Button asChild variant="outline" size="sm"><Link to={propertyTabPath(property.id, 'documents')}>{t('accountSettings.portals.documents')}</Link></Button>
        }>{t('accountSettings.portals.italy')}</Alert>
        {property.country === 'IT' && <>
          <div data-portal="alloggiati" className="scroll-mt-20"><PropertyInstitutionalPortals property={property} canWrite={canWrite} section="alloggiati" /></div>
          <div data-portal="istat" className="scroll-mt-20 space-y-4">
            <PropertyInstitutionalPortals property={property} canWrite={canWrite} section="istat" />
            <PropertyCapacityForm property={property} canWrite={canWrite} />
          </div>
        </>}
        {requiresItalianCin(property.country) && <div data-portal="general" className="scroll-mt-20">
          <SettingsCard title={t('accountSettings.portals.cin')} bodyClassName="flex flex-wrap items-center justify-between gap-3 space-y-0">
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
              {property.cinCode && <span className="font-mono">{property.cinCode}</span>}
              <Badge variant={CIN_BADGE[cin]}>{t(`accountSettings.portals.cinStatus.${cin}`)}</Badge>
            </div>
            {canWrite && <Button asChild variant="outline" size="sm"><Link to={propertyEditPath(property.id)}>{t('common.edit')}</Link></Button>}
          </SettingsCard>
        </div>}
        {property.country === 'IT' && <div data-portal="tax" className="scroll-mt-20"><PropertyInstitutionalPortals property={property} canWrite={canWrite} section="tax" /></div>}
      </div>}
    </div>
  );
}
