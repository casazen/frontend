import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getManifestEntry, hasEntryPermission } from '@/config/route-manifest';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn } from '@/lib/utils';

export const PROPERTY_LIST_PATH = '/app/short-rent/properties';
export const PROPERTY_ACCESS_PATH = '/app/account/properties';

type PropertyView = 'list' | 'access';

const VIEWS: readonly { view: PropertyView; path: string; labelKey: string }[] = [
  { view: 'list', path: PROPERTY_LIST_PATH, labelKey: 'accountProperties.views.list' },
  { view: 'access', path: PROPERTY_ACCESS_PATH, labelKey: 'accountProperties.views.access' },
];

/**
 * One list of the properties, two views at their own addresses: the work list of short rent and the people in charge and access of
 * Amministrazione. The switch is there only for who can open both.
 */
export function PropertyViewSwitch({ current }: { current: PropertyView }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { contexts = [], hasPermission } = useWorkspace();
  const reachable = VIEWS.every(({ path }) => {
    const entry = getManifestEntry(path);
    return entry !== undefined && contexts.some((context) => context.contextKey === entry.context) && hasEntryPermission(entry, hasPermission);
  });
  if (!flags.unifiedNavigation || !reachable) return null;

  return (
    <nav aria-label={t('accountProperties.views.label')} data-testid="property-view-switch">
      <ul role="list" className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-lg bg-muted p-1 [scrollbar-width:none]">
        {VIEWS.map(({ view, path, labelKey }) => {
          const active = view === current;
          return (
            <li key={view}>
              <Link
                to={path}
                aria-current={active ? 'page' : undefined}
                data-testid={`property-view-${view}`}
                className={cn(
                  'inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors pointer-coarse:min-h-11',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active ? 'bg-background font-semibold text-foreground shadow-sm' : 'text-foreground/65 hover:text-foreground',
                )}
              >
                {t(labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
