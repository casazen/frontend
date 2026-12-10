import type { SettingsGroup } from '@/config/route-manifest';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { NavIcon } from '@/components/layout/nav-icon';
import { getNavLabel } from '@/lib/nav-labels';
import { settingsGroupLabel, type SettingsLinkGroup } from './settings-groups';

export function SettingsLinkGroups({ groups, labels }: { groups: readonly SettingsLinkGroup[]; labels?: Partial<Record<SettingsGroup, string>> }) {
  const { t } = useTranslation();
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      {groups.map(({ group, links }) => (
        <section key={group} className={labels && 'rounded-2xl border bg-card p-4'} aria-labelledby={`settings-${group}`}>
          <h2 id={`settings-${group}`} className="mb-3 text-base font-semibold">{labels?.[group] ?? settingsGroupLabel(group, t)}</h2>
          <ul className={labels ? 'divide-y border-t' : 'divide-y rounded-2xl border bg-card p-2'}>
            {links.map((entry) => (
              <li key={entry.path}>
                <Link to={entry.path} className="flex min-h-14 items-center gap-3 rounded-lg px-3 font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  {entry.navKey === 'nav.stripeConnect' ? (
                    <img src="/brand/stripe.svg" width="20" height="20" alt="" />
                  ) : (
                    <NavIcon name={entry.icon} className="size-5 text-muted-foreground" />
                  )}
                  {getNavLabel(entry, t)}
                  <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
