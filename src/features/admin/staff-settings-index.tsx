import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Search } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { NavIcon } from '@/components/layout/nav-icon';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { searchStaffSettings, staffSettingsSections } from './staff-settings';
import { useStaffAccess } from './use-staff-access';

export function StaffSettingsIndex() {
  const { t } = useTranslation();
  const allowed = useStaffAccess();
  const [query, setQuery] = useState('');
  const sections = staffSettingsSections(t, allowed, true);
  const visible = searchStaffSettings(sections, query, t);

  return (
    <div className="workspace-page space-y-8">
      <PageHeader title={t('nav.settings')} description={t('admin.staffSettings.description.index')} />
      <label className="relative block max-w-xl">
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" className="min-h-11 ps-10" aria-label={t('workspaceView.search')} placeholder={t('admin.staffSettings.search')}
          value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {query.trim() && visible.length === 0 && <p role="status">{t('workspaceView.noMatches')}</p>}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {visible.map(section => (
          <section key={section.group} aria-labelledby={`staff-settings-${section.group}`}>
            <h2 id={`staff-settings-${section.group}`} className="mb-3 text-base font-semibold">{section.label}</h2>
            <ul className="divide-y rounded-2xl border bg-card p-2">
              {section.links.map(link => (
                <li key={link.path}>
                  <Link to={link.path} className="flex min-h-14 items-center gap-3 rounded-lg px-3 py-2 font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                    <NavIcon name={link.icon} className="size-5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        {link.label}
                        {link.internalOnly && <Badge variant="outline" className="font-normal">{t('ltrReferenceData.internalOnly')}</Badge>}
                      </span>
                      <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{link.description}</span>
                    </span>
                    <ChevronRight className="ms-auto size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
