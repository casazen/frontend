import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { NavIcon } from '@/components/layout/nav-icon';
import { getNavLabel } from '@/lib/nav-labels';
import { cn } from '@/lib/utils';
import { AgencySettingsLayoutContext } from '@/contexts/agency-settings-layout-context';
import { useWorkspace } from '@/hooks/use-workspace';
import { AGENCY_SETTINGS_PATH, agencySettingsHref, categoryHref } from './agency-settings-navigation';
import { useAgencySettingsCatalog } from './use-agency-settings-catalog';

export function AgencySettingsDetail({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { contexts, hasPermission } = useWorkspace();
  const { groups, labels, descriptions } = useAgencySettingsCatalog();
  const params = new URLSearchParams(search);
  const home = pathname === AGENCY_SETTINGS_PATH;
  const key = ['section', 'option', 'portal'].find(param => params.has(param));
  const propertyOption = pathname.startsWith('/app/short-rent/properties/') && params.get('agencyOption');
  const path = propertyOption ? AGENCY_SETTINGS_PATH + '?option=' + propertyOption : home && key ? pathname + '?' + key + '=' + params.get(key) : pathname;
  const group = groups.find(item => home && params.has('category') ? item.group === params.get('category') :
    item.links.some(link => link.path === path) || (pathname === '/app/account/billing' && item.group === 'money'));
  if (!group || !contexts.some(context => context.contextKey === 'account') || !hasPermission('account', 'org.settings.manage')) return <>{children}</>;
  const landing = home && params.has('category');
  const title = labels[group.group];
  const current = group.links.find(link => link.path === path);
  return <div className="min-w-0 space-y-4">
    <nav aria-label={t('breadcrumb.ariaLabel')} className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <Link className="inline-flex min-h-10 items-center gap-2 rounded-sm font-medium text-foreground hover:underline" to={AGENCY_SETTINGS_PATH}>
        <ArrowLeft className="size-4" aria-hidden="true" />{t('accountSettings.title')}
      </Link>
      <ChevronRight className="size-4" aria-hidden="true" />
      {landing ? <span aria-current="page">{title}</span> : <Link to={categoryHref(group.group)} className="hover:underline">{title}</Link>}
    </nav>
    {landing ? <section className="space-y-4">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <ul className="grid gap-3 md:grid-cols-2">
        {group.links.map(link => <li key={link.path}><Link to={agencySettingsHref(link.path)} className="flex h-full items-center gap-3 rounded-xl border bg-card p-4 hover:bg-muted">
          <NavIcon name={link.icon} className="size-5 shrink-0 text-primary" />
          <span className="min-w-0"><span className="block font-semibold">{getNavLabel(link, t)}</span><span className="text-sm text-muted-foreground">{descriptions.get(link.path)}</span></span>
          <ChevronRight className="ms-auto size-4 shrink-0" aria-hidden="true" />
        </Link></li>)}
      </ul>
    </section> : <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label={title} className="hidden rounded-2xl border bg-card p-2 xl:block">
        <p className="px-3 py-2 text-sm font-semibold">{title}</p>
        {group.links.map(link => <Link key={link.path} to={agencySettingsHref(link.path)} aria-current={current === link ? 'page' : undefined}
          className={cn('flex min-h-10 items-center gap-2 rounded-lg border-s-2 border-transparent px-3 py-2 text-sm hover:bg-muted', current === link && 'border-s-[#fa9064] bg-muted font-semibold')}>
          <NavIcon name={link.icon} className="size-4 shrink-0" />{getNavLabel(link, t)}
        </Link>)}
      </nav>
      <label className="grid gap-1 text-sm font-medium xl:hidden">{title}
        <select className="min-h-11 w-full rounded-lg border bg-card px-3" value={current?.path ?? ''} onChange={event => navigate(agencySettingsHref(event.target.value))}>
          {!current && <option value="">{t('nav.billing')}</option>}
          {group.links.map(link => <option key={link.path} value={link.path}>{getNavLabel(link, t)}</option>)}
        </select>
      </label>
      <AgencySettingsLayoutContext.Provider value>
        <section className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 md:p-5" aria-label={current ? getNavLabel(current, t) : title}>
          {children}
        </section>
      </AgencySettingsLayoutContext.Provider>
    </div>}
  </div>;
}
