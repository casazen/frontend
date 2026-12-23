import { useAdminServicePaymentCounts } from '@/queries/use-admin-service-payments';
import { PAYMENT_GROUPS } from '@/features/admin/lib/service-payment';
import { AgencySettingsLayoutContext } from '@/contexts/agency-settings-layout-context';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useContext } from 'react';
import { ArrowLeft } from 'lucide-react';
import { QueryClientContext } from '@tanstack/react-query';
import { Link, useInRouterContext, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RouteTabs, type RouteTabItem } from '@/components/ui/route-tabs';
import { getNavChildren, getNavSection, isSettingsHubPath, type AppContextKey, type RouteManifestEntry } from '@/config/route-manifest';
import { STAFF_PATHS, staffAccess, staffSteps, type StaffPath } from '@/config/staff-paths';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { usePendingApprovals } from '@/queries/approvalQueue';
import { useActivities } from '@/queries/internalActivities';
import { useGuestExtraRequestCount } from '@/queries/use-guest-extra-requests';
import { useNavCounts, type NavCounts } from '@/hooks/use-nav-counts';
import { getNavCountLabel, getNavLabel, getNavTabLabel } from '@/lib/nav-labels';

/**
 * The areas whose sections are tabs: the rental areas, the Amministrazione and the staff console, so that a section looks the same
 * wherever it is. The supplier area keeps the links to its sub-pages in the header of the page of the entry (`NavChildLinks`).
 */
const TAB_AREAS: readonly AppContextKey[] = ['short-rent', 'long-rent', 'account', 'admin'];

interface NavSectionTabsProps {
  className?: string;
  pathCounts?: Readonly<Record<string, number | undefined>>;
}

/**
 * The pages of one section of the menu as tabs (UI-04a): an entry of the menu and the pages that hang from it (`navParent` in the
 * route manifest) share the same strip on top of each of them, so that the menu has one entry for what used to be many ("Ospiti" and
 * "Recensioni" are tabs of "Prenotazioni"). It is drawn by `PageHeader`, so a page that has one shows it by itself; it is
 * read from the manifest, so a page that hangs from another shows up here without touching this file. A tab is there only for a
 * page the user may open, and nothing is drawn when the page is not in a section or has no other page in it.
 *
 * A page that hangs from the entry and has a counter (`navCount`: the messages not read yet on «Messaggi», NF-61) shows its number
 * beside its name, with the same words for a screen reader as the menu has; the counter is read from the query the app already makes for
 * it. The counter of the entry itself is in the menu, not on its tab, except in the staff console, whose boards show both.
 *
 * Like `NavChildLinks` it can be rendered where there is no workspace or no router, as an isolated test of a page does: without a
 * router there is nowhere to go (nothing is shown), without a workspace every page counts, and without a query client there is no
 * number to show.
 */
export function NavSectionTabs({ className, pathCounts }: NavSectionTabsProps) {
  const inRouter = useInRouterContext();
  return inRouter ? <SectionTabs className={className} pathCounts={pathCounts} /> : null;
}

function SectionTabs({ className, pathCounts }: NavSectionTabsProps) {
  const { pathname } = useLocation();
  const agencyLayout = useContext(AgencySettingsLayoutContext);
  const { t } = useTranslation();
  const workspace = useContext(WorkspaceContext);
  const { flags } = useFeatureFlags();
  const canOpenPath = useCommercialRouteAccess();
  const hasQueryClient = useContext(QueryClientContext) !== undefined;

  // With the staff console of the mockup a section is a menu entry and its tabs, as in the other areas, and the settings have their menu.
  if (pathname.startsWith('/app/admin/') && !flags.staffConsole) {
    const place = pathname.replace(/\/+$/, '');
    const group = (Object.keys(STAFF_PATHS) as StaffPath[]).find(key =>
      STAFF_PATHS[key].some(step => '/app/admin/' + step === place));
    if (group) {
      const allowed = staffAccess(workspace?.hasPermission, flags, canOpenPath);
      const steps = staffSteps(group, allowed);
      if (!steps.some(step => step.href === place)) return null;
      // The settings hub is still reachable from the regulatory registers.
      if (group === 'rules' && allowed('/app/admin/settings')) {
        steps.push({ href: '/app/admin/settings', label: 'nav.settings' });
      }
      return steps.length < 2 ? null : (
        <RouteTabs
          label={t('nav.sectionLabel', { section: t(`admin.staff.groups.${group}`) })}
          items={steps.map(step => ({ href: step.href, label: t(step.label) }))}
          className={className}
        />
      );
    }
  }

  const section = getNavSection(
    pathname,
    workspace ? (contextKey: AppContextKey, permission: string) => workspace.hasPermission(contextKey, permission) : undefined,
    flags,
    canOpenPath,
  );
  const [head, ...pages] = section;
  if (!head || !TAB_AREAS.includes(head.context)) return null;
  const place = pathname.replace(/\/+$/, '');
  // A tab of a tab is not among the tabs: the tab it belongs to is the chosen one.
  const standsFor = section.some((page) => page.path === place) ? undefined : section.find((page) => getNavChildren(page.path, undefined, flags).some((child) => child.path === place))?.path;
  if (isSettingsHubPath(head.path)) {
    if (agencyLayout || pathname.replace(/\/$/, '') === head.path) return null;
    return (
      <Link to={head.path} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary-text hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" />{t('nav.settings')}
      </Link>
    );
  }

  if (hasQueryClient && workspace && head.path === '/app/short-rent') {
    return <DashboardSectionTabs section={section} className={className} />;
  }
  return hasQueryClient && head.path !== '/app/short-rent' && countedPages(head, pages).some((page) => page.navCount) ? (
    <CountedSectionTabs section={section} className={className} current={standsFor} />
  ) : (
    <SectionTabStrip section={section} counts={{}} className={className} current={standsFor} pathCounts={pathCounts} />
  );
}

const countsItself = (head: RouteManifestEntry) => head.context === 'admin';
const countedPages = (head: RouteManifestEntry, pages: RouteManifestEntry[]) => (countsItself(head) ? [head, ...pages] : pages);

const NO_GROUPS = {} as Record<'check', null>;

function CountedSectionTabs({ section, className, current }: { section: RouteManifestEntry[]; className?: string; current?: string }) {
  const [head, ...pages] = section;
  const counts = useNavCounts(countedPages(head, pages));
  // Read here and not with the counts of the menu, which would ask for them on every page of the console.
  const payments = useAdminServicePaymentCounts<'check'>(pages.some(page => page.navCount === 'staffPayments') ? { check: PAYMENT_GROUPS.check } : NO_GROUPS);
  return <SectionTabStrip section={section} counts={payments.check === undefined ? counts : { ...counts, staffPayments: payments.check }} className={className} current={current} />;
}

function DashboardSectionTabs({ section, className }: { section: RouteManifestEntry[]; className?: string }) {
  const has = (key: keyof NavCounts) => section.some(page => page.navCount === key);
  const activities = useActivities({ enabled: has('activities') });
  const approvals = usePendingApprovals(has('approvals'), true);
  const guestRequests = useGuestExtraRequestCount(has('guestRequests'));
  const counts = {
    activities: Array.isArray(activities.data) ? activities.data.length : undefined,
    approvals: Array.isArray(approvals.data) ? approvals.data.length : undefined,
    guestRequests: typeof guestRequests.data === 'number' ? guestRequests.data : undefined,
  };
  return <SectionTabStrip section={section} counts={counts} className={className} />;
}

// A tab with a negative order comes before the tab of the entry itself (Ospiti, before Contatti in CRM).
const tabRank = (page: RouteManifestEntry, head: RouteManifestEntry) => (page === head ? 0 : page.navOrder ?? 99);

function SectionTabStrip({ section, counts, className, current, pathCounts }: { section: RouteManifestEntry[]; counts: NavCounts; className?: string; current?: string; pathCounts?: NavSectionTabsProps['pathCounts'] }) {
  const { t } = useTranslation();
  const [head] = section;

  const ordered = [...section].sort((a, b) => tabRank(a, head) - tabRank(b, head));
  const items: RouteTabItem[] = ordered.map((page) => {
    const count = (page !== head || countsItself(head)) && page.navCount ? (counts[page.navCount] ?? 0) : 0;
    return {
      ...(current ? { current: page.path === current } : {}),
      label: getNavTabLabel(page, t),
      href: page.path,
      testId: `nav-section-tab-${page.path.slice(`/app/${page.context}/`.length).replace(/\//g, '-')}`,
      ...(page.navCount && (count > 0 || (head.path === '/app/short-rent' && counts[page.navCount] !== undefined)) ? { count, showZero: head.path === '/app/short-rent', countLabel: head.path === '/app/short-rent' ? undefined : getNavCountLabel(page.navCount, count, t), solid: countsItself(head) ? 'staff' : page.navCount === 'guestRequests' } : {}),
      ...(pathCounts?.[page.path] !== undefined ? { count: pathCounts[page.path] } : {}),
    };
  });

  return (
    <RouteTabs
      label={t('nav.sectionLabel', { section: getNavLabel(head, t) })}
      items={items}
      className={className}
      selectTestId="nav-section-select"
      phoneChips={head.path === '/app/short-rent/properties'}
      selectLabel={head.context === 'admin' ? t('nav.section') : undefined}
    />
  );
}
