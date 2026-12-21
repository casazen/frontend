import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { NavIcon } from '@/components/layout/nav-icon';
import { Badge } from '@/components/ui/badge';
import { AgencySettingsLayoutContext } from '@/contexts/agency-settings-layout-context';
import { cn } from '@/lib/utils';
import { findStaffSettingsPage, staffSettingsSections, STAFF_SETTINGS_PATH } from './staff-settings';
import { useStaffAccess } from './use-staff-access';

/**
 * A settings page of the staff console inside the menu of the settings: the trail «Impostazioni › <gruppo>», the groups on the left
 * with what each page holds and, on a phone, the pages as a row under the link back. A page that is not a setting is unchanged.
 */
export function StaffSettingsFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const allowed = useStaffAccess();
  const sections = staffSettingsSections(t, allowed, false);
  const current = findStaffSettingsPage(sections, pathname);
  if (!current) return <>{children}</>;
  const nested = current.link.path !== pathname.replace(/\/+$/, '');

  return (
    <div className="min-w-0 space-y-4" data-testid="staff-settings-frame">
      <nav aria-label={t('breadcrumb.ariaLabel')} className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link className="inline-flex min-h-10 items-center gap-2 rounded-sm font-medium text-foreground hover:underline" to={STAFF_SETTINGS_PATH}>
          <ArrowLeft className="size-4 xl:hidden" aria-hidden="true" />{t('nav.settings')}
        </Link>
        <ChevronRight className="size-4 max-xl:hidden" aria-hidden="true" />
        <span className="max-xl:hidden">{current.section.label}</span>
        {nested && <>
          <ChevronRight className="size-4 max-xl:hidden" aria-hidden="true" />
          <Link to={current.link.path} className="hover:underline max-xl:hidden">{current.link.label}</Link>
        </>}
      </nav>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label={t('admin.staffSettings.menu')} className="min-w-0 rounded-2xl border bg-card p-2 max-xl:hidden">
          {sections.map(section => (
            <div key={section.group} className="py-1">
              <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{section.label}</p>
              <ul>
                {section.links.map(link => (
                  <li key={link.path}>
                    <Link to={link.path} aria-current={link === current.link ? 'page' : undefined}
                      className={cn('flex min-h-11 items-start gap-2 rounded-lg border-s-2 border-transparent px-3 py-2 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring', link === current.link && 'border-s-primary bg-muted font-semibold')}>
                      <NavIcon name={link.icon} className="mt-0.5 size-4 shrink-0" />
                      <span className="min-w-0">
                        <span className="block">{link.label}</span>
                        {link.internalOnly
                          ? <Badge variant="outline" className="mt-1 font-normal">{t('ltrReferenceData.internalOnly')}</Badge>
                          : <span className="block text-xs font-normal text-muted-foreground">{link.summary}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <nav aria-label={t('admin.staffSettings.menu')} className="-mx-1 overflow-x-auto px-1 xl:hidden">
          <ul className="flex w-max gap-2">
            {sections.flatMap(section => section.links).map(link => (
              <li key={link.path}>
                <Link to={link.path} aria-current={link === current.link ? 'page' : undefined}
                  className={cn('inline-flex min-h-11 items-center rounded-full border bg-card px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring', link === current.link && 'border-primary bg-primary-soft text-primary-text')}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <AgencySettingsLayoutContext.Provider value>
          <div className="min-w-0">{children}</div>
        </AgencySettingsLayoutContext.Provider>
      </div>
    </div>
  );
}
