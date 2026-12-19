import { useState } from 'react';
import { useAppShell } from '@/components/layout/app-shell-context';
import { PropertySettingsLinks } from './property-settings-links';
import { canOpenHouseGuide, propertySettingsOptions } from './property-settings-options';
import { WorkspaceViewDialog } from '@/components/layout/workspace-view-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, SlidersHorizontal } from 'lucide-react';
import { getNavChildren } from '@/config/route-manifest';
import { useWorkspace } from '@/hooks/use-workspace';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { PageHeader } from '@/components/layout/page-header';
import { groupSettingsEntries } from './settings-groups';
import { SettingsLinkGroups } from './settings-link-groups';
import { StaffSettingsIndex } from '@/features/admin/staff-settings-index';

export function SettingsIndex() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canOpen = useCommercialRouteAccess();
  const entries = getNavChildren(pathname.replace(/\/$/, ''), hasPermission, flags, canOpen);
  const [query, setQuery] = useState('');
  const shell = useAppShell();
  const [personalizing, setPersonalizing] = useState(false);
  const propertySettings = shell?.contextKey === 'short-rent' && hasPermission('short-rent', 'property.read') && canOpen('/app/short-rent/properties');
  const propertyOptions = propertySettings ? propertySettingsOptions(t, query, hasPermission('short-rent', 'property.write') && canOpen('/app/short-rent/properties/create'), canOpenHouseGuide(hasPermission, flags, canOpen)) : [];
  const longRent = shell?.contextKey === 'long-rent';
  const descriptions = new Map([
    ['/app/admin/settings/e-invoicing-service', t('admin.sdiService.search')],
    ['/app/admin/settings/invoicing', t('admin.fiscalSettings.search')],
    ...(longRent
      ? [
          ['/app/long-rent/settings/organization', t('settingsIndex.longRent.organization')],
          ['/app/long-rent/settings/invitations', t('settingsIndex.longRent.invitations')],
          ['/app/long-rent/settings/plan', t('settingsIndex.longRent.plan')],
          ['/app/long-rent/settings/billing', t('settingsIndex.longRent.billing')],
        ] as const
      : []),
  ]);
  const visible = groupSettingsEntries(entries, query, t, undefined, descriptions);
  if (shell?.contextKey === 'admin' && flags.staffConsole) return <StaffSettingsIndex />;
  return (
    <div className="workspace-page space-y-8">
      <PageHeader title={t('nav.settings')} description={longRent ? t('settingsIndex.longRentDescription') : undefined} action={shell?.viewKey && (
        <Button variant="outline" onClick={() => setPersonalizing(true)}>
          <SlidersHorizontal aria-hidden="true" className="size-4" />{t('workspaceView.title')}
        </Button>
      )} />
      {personalizing && shell?.viewKey && <WorkspaceViewDialog key={shell.viewKey} viewKey={shell.viewKey} contextKey={shell.contextKey} onClose={() => setPersonalizing(false)} />}
      {(propertySettings || entries.length > 0) && <label className="relative block max-w-md">
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" className="min-h-11 ps-10" aria-label={t('workspaceView.search')} placeholder={t('workspaceView.search')} value={query} onChange={event => setQuery(event.target.value)} />
      </label>}
      {propertyOptions.length > 0 && <PropertySettingsLinks options={propertyOptions} searching={Boolean(query.trim())} />}
      {query.trim() && !propertyOptions.length && !visible.length && <p role="status">{t('workspaceView.noMatches')}</p>}
      {!propertySettings && entries.length === 0 && <p>{t('nav.settingsGroups.empty')}</p>}
      <SettingsLinkGroups groups={visible} descriptions={descriptions} />
    </div>
  );
}
