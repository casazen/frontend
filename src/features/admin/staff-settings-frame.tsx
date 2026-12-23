import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from 'lucide-react';
import { AgencySettingsLayoutContext } from '@/contexts/agency-settings-layout-context';
import { cn } from '@/lib/utils';
import { findStaffSettingsPage, staffSettingsSections, STAFF_SETTINGS_PATH } from './staff-settings';
import { useStaffAccess } from './use-staff-access';

/**
 * A settings page of the staff console inside the menu of the settings: the trail «Impostazioni › <gruppo>», the groups on the left
 * with what each page holds and, where there is no room for the menu, a list to choose the page from. On a phone the way back is in
 * the top bar (`PageHeader`). A page that is not a setting is unchanged.
 */
export function StaffSettingsFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const allowed = useStaffAccess();
  const sections = staffSettingsSections(t, allowed, false);
  const current = findStaffSettingsPage(sections, pathname);
  if (!current) return <>{children}</>;
  const nested = current.link.path !== pathname.replace(/\/+$/, '');

  return (
    <div className="min-w-0 space-y-3 md:space-y-4" data-testid="staff-settings-frame">
      <nav aria-label={t('breadcrumb.ariaLabel')} className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground max-md:hidden">
        <Link className="inline-flex min-h-8 items-center gap-1.5 rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11" to={STAFF_SETTINGS_PATH}>
          <ChevronLeft className="size-4" aria-hidden="true" />{t('nav.settings')}
        </Link>
        <span aria-hidden="true">›</span>
        <span>{current.section.label}</span>
      </nav>
      <div className="grid min-w-0 items-start gap-3 md:gap-6 xl:grid-cols-[16.25rem_minmax(0,1fr)]">
        <nav aria-label={t('admin.staffSettings.menu')} className="min-w-0 rounded-lg border bg-card p-2 max-xl:hidden">
          {sections.map(section => (
            <div key={section.group}>
              <p className="px-2.5 pb-1.5 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{section.label}</p>
              <ul>
                {section.links.map(link => (
                  <li key={link.path}>
                    <Link to={link.path} aria-current={link === current.link ? 'page' : undefined}
                      className={cn('block min-h-11 rounded-md border-s-3 border-transparent py-1.5 pe-2.5 ps-1.75 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', link === current.link && 'border-s-primary bg-primary-soft font-semibold text-primary-text hover:bg-primary-soft')}>
                      <span className="block">{link.label}</span>
                      <span className="block text-xs text-muted-foreground">{link.internalOnly ? t('ltrReferenceData.internalOnly') : link.summary}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <label className={cn('block xl:hidden', (nested || current.section.group === 'personal') && 'max-md:hidden')}>
          <span className="mb-1 block text-[13px] font-medium text-muted-foreground">{t('nav.settings')}</span>
          <select value={current.link.path} onChange={event => navigate(event.target.value)} data-testid="staff-settings-select"
            className="min-h-11 w-full rounded-md border border-input bg-card px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:max-w-105 md:text-sm">
            {sections.map(section => (
              <optgroup key={section.group} label={section.label}>
                {section.links.map(link => <option key={link.path} value={link.path}>{link.label}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <AgencySettingsLayoutContext.Provider value>
          <div className="min-w-0">
            {nested && <Link to={current.link.path} className="mb-1.5 inline-flex items-center rounded-sm text-sm text-primary-text underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:hidden pointer-coarse:min-h-11">{current.link.label}</Link>}
            {children}
          </div>
        </AgencySettingsLayoutContext.Provider>
      </div>
    </div>
  );
}
