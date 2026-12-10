import type { SettingsGroup } from '@/config/route-manifest';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { NavIcon } from '@/components/layout/nav-icon';
import { getNavLabel } from '@/lib/nav-labels';
import { settingsGroupLabel, type SettingsLinkGroup } from './settings-groups';

export function SettingsLinkGroups({ groups, labels, descriptions, hrefFor, categoryHref }: { groups: readonly SettingsLinkGroup[]; labels?: Partial<Record<SettingsGroup, string>>; descriptions?: ReadonlyMap<string, string>; hrefFor?: (path: string) => string; categoryHref?: (group: SettingsGroup) => string }) {
  const { t } = useTranslation();
  return (
    <div className={labels ? 'grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3' : 'grid items-start gap-6 lg:grid-cols-2'}>
      {groups.map(({ group, links }) => (
        <section key={group} className={labels && 'min-w-0 rounded-2xl border bg-card p-2 shadow-sm'} aria-labelledby={`settings-${group}`}>
          <h2 id={`settings-${group}`} className={labels ? 'rounded-lg bg-primary/[0.08] px-3 py-2 text-base font-semibold text-foreground' : 'mb-3 text-base font-semibold'}>{categoryHref ? <Link className="flex min-h-8 items-center justify-between gap-2 rounded-sm hover:underline" to={categoryHref(group)}>
            {labels?.[group] ?? settingsGroupLabel(group, t)}<ChevronRight aria-hidden="true" className="size-4" />
          </Link> : settingsGroupLabel(group, t)}</h2>
          <ul className={labels ? 'divide-y px-1' : 'divide-y rounded-2xl border bg-card p-2'}>
            {links.map((entry) => (
              <li key={entry.path}>
                <Link to={hrefFor?.(entry.path) ?? entry.path} className="flex min-h-14 items-center gap-3 rounded-lg px-3 font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  {entry.navKey === 'nav.stripeConnect' ? (
                    <img src="/brand/stripe.svg" width="20" height="20" alt="" />
                  ) : (
                    <NavIcon name={entry.icon} className="size-5 text-muted-foreground" />
                  )}
                  <span className="min-w-0">
                    {getNavLabel(entry, t)}
                    {descriptions?.get(entry.path) && <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{descriptions.get(entry.path)}</span>}
                  </span>
                  {!labels && <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
