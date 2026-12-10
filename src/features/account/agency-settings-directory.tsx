import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { SettingsLinkGroups } from '@/features/settings/settings-link-groups';
import { useAgencySettingsCatalog } from './use-agency-settings-catalog';
import { agencySettingsHref, categoryHref } from './agency-settings-navigation';

export function AgencySettingsDirectory() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const { groups, labels, descriptions } = useAgencySettingsCatalog(query);
  return (
    <div className="space-y-5">
      <label className="relative block">
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" className="min-h-11 ps-10" aria-label={t('accountSettings.search')} placeholder={t('accountSettings.search')} value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {!groups.length && <p role="status">{t('workspaceView.noMatches')}</p>}
      <SettingsLinkGroups hrefFor={agencySettingsHref} categoryHref={categoryHref} groups={groups} labels={labels} descriptions={descriptions} />
    </div>
  );
}
