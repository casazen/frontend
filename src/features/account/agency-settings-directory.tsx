import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { prepareCommands, searchCommands } from '@/components/shared/command-palette/search';
import { HighlightedText } from '@/components/shared/command-palette/highlighted-text';
import { SettingsLinkGroups } from '@/features/settings/settings-link-groups';
import { useAgencySettingsCatalog } from './use-agency-settings-catalog';
import { agencySettingsCommands } from './use-agency-settings-commands';
import { agencySettingsHref, categoryHref } from './agency-settings-navigation';

export function AgencySettingsDirectory() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const catalog = useAgencySettingsCatalog();
  const prepared = useMemo(() => prepareCommands(agencySettingsCommands(catalog, t)), [catalog, t]);
  const hits = searchCommands(prepared, query, { activeArea: 'account' })[0]?.hits ?? [];
  const searching = Boolean(query.trim());
  const first = hits[0]?.item.to;
  return (
    <div className="space-y-5">
      <label className="relative block">
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" className="min-h-11 ps-10" aria-label={t('accountSettings.search')} placeholder={t('accountSettings.search')} value={query}
          onChange={event => setParams(event.target.value ? { q: event.target.value } : {}, { replace: true, preventScrollReset: true })} onKeyDown={event => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing && first) {
              event.preventDefault();
              navigate(first);
            }
          }} />
      </label>
      {searching ? <>
        <p role="status" className="text-sm text-muted-foreground">{hits.length ? t('commandPalette.status.results', { count: hits.length }) : t('workspaceView.noMatches')}</p>
        {hits.length > 0 && <ul className="divide-y rounded-2xl border bg-card px-2">
          {hits.map(({ item, titleRanges, subtitleRanges }) => <li key={item.id}>
            <Link to={item.to!} className="flex min-h-14 items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted">
              <item.icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0"><span className="block font-medium"><HighlightedText text={item.label} ranges={titleRanges} /></span>
                <span className="block text-sm text-muted-foreground"><HighlightedText text={item.subtitle ?? ''} ranges={subtitleRanges} /></span>
              </span><ChevronRight aria-hidden="true" className="ms-auto size-4 shrink-0" />
            </Link>
          </li>)}
        </ul>}
      </> : <SettingsLinkGroups hrefFor={agencySettingsHref} categoryHref={categoryHref} {...catalog} />}
    </div>
  );
}
