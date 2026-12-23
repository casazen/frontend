import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Search } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Input } from '@/components/ui/input';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { searchStaffSettings, staffSettingsSections } from './staff-settings';
import { useStaffAccess } from './use-staff-access';

export function StaffSettingsIndex() {
  const { t } = useTranslation();
  const allowed = useStaffAccess();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [query, setQuery] = useState('');
  const sections = staffSettingsSections(t, allowed, true);
  const visible = searchStaffSettings(sections, query, t);

  return (
    <div className="workspace-page space-y-5 md:space-y-6">
      <PageHeader title={t('nav.settings')} description={t('admin.staffSettings.description.index')} />
      <label className="relative block md:max-w-120">
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" className="min-h-11 ps-9" aria-label={t('workspaceView.search')} placeholder={t(isPhone ? 'admin.staffSettings.searchShort' : 'admin.staffSettings.search')}
          value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {query.trim() && visible.length === 0 && <p role="status">{t('workspaceView.noMatches')}</p>}
      {visible.map(section => (
        <section key={section.group} aria-labelledby={`staff-settings-${section.group}`}>
          <h2 id={`staff-settings-${section.group}`} className="mb-3 font-sans text-[13px] font-semibold tracking-normal md:mb-4 md:text-xs">{section.label}</h2>
          <ul className="grid gap-3.5 max-md:gap-0 max-md:divide-y max-md:overflow-hidden max-md:rounded-xl max-md:border max-md:bg-card md:grid-cols-2 xl:grid-cols-3">
            {section.links.map(link => {
              const Icon = link.icon;
              return (
                <li key={link.path} className="min-w-0">
                  <Link to={link.path} className="flex h-full items-center gap-3 px-3 py-2.5 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:items-start md:rounded-lg md:border md:bg-card md:p-4 md:hover:border-input">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-text md:size-8" aria-hidden="true">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold max-md:text-primary-text">{link.label}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground md:hidden">{link.internalOnly ? t('ltrReferenceData.internalOnly') : link.summary}</span>
                      <span className="mt-0.5 block text-[13px] text-muted-foreground max-md:hidden">{link.description}</span>
                      {link.internalOnly && (
                        <span className="mt-1 inline-flex rounded-sm border border-info-border bg-info-soft px-2 py-0.5 text-xs font-semibold text-info-foreground max-md:hidden">{t('ltrReferenceData.internalOnly')}</span>
                      )}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-primary-text md:hidden" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
