import { manageInvitesPath } from '../team/team-paths';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Building2, ChevronRight, CreditCard, MailPlus, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ActivityList, FocusBlock, PlainSection, StatStrip, StatTile, type CalmAction } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { SkeletonCard, SkeletonLine } from '@/components/ui/skeleton';
import { getArea } from '@/config/areas';
import type { AppContextKey } from '@/config/route-manifest';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { getProblemMessage } from '@/lib/api-errors';
import { getNavLabel } from '@/lib/nav-labels';
import { useCurrentUser } from '@/queries/use-users';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { useOpenBillingPortal } from '@/queries/use-billing';
import { useOrgMembers, useOrgOverview } from '@/queries/use-org-team';
import type { OrgActivityEntry, OrgOverview, OrgOverviewDetails } from '@/types/org-team.types';
import {
  ACCOUNT_ACTIVITY_PATH,
  ACCOUNT_CHANNELS_SETTINGS_PATH,
  ACCOUNT_PEOPLE_PATH,
  ACCOUNT_PORTALS_SETTINGS_PATH,
  ACCOUNT_PROFILE_PATH,
  ACCOUNT_PROPERTIES_PATH,
  activePeople,
  buildHomeItems,
  reachableEntry,
  type HomeItem,
  type HomeItemKind,
  type Reach,
} from './account-home-model';
import { activityActor, activityPhrase } from './activity-phrases';
import { ACCOUNT_BILLING_PATH } from '@/lib/billing-routes';

interface ItemWords {
  title: string;
  body?: string;
  /** The properties behind a count, one line each, when the overview names them. */
  lines?: string[];
}

/** The words of an item of the home: what it says and, when there is something to add, why, since when or which properties. */
function describeItem(item: HomeItem, t: TFunction, details?: OrgOverviewDetails, language = 'it', inAppPayments = false): ItemWords {
  switch (item.kind) {
    case 'billing': {
      const renewal = details?.renewal;
      const day = (instant: string) => formatRomeDateTime(asInstant(instant), language, { day: '2-digit', month: '2-digit' });
      const body =
        renewal?.paymentFailedAt && renewal.payBy
          ? t('account.home.items.billing.bodyDated', { failed: day(renewal.paymentFailedAt), payBy: day(renewal.payBy) })
          : t(inAppPayments ? 'account.home.items.billing.bodyInApp' : 'account.home.items.billing.body');
      return { title: t('account.home.items.billing.title'), body };
    }
    case 'invitations':
      return {
        title: t('account.home.items.invitations.title', { count: item.count }),
        body:
          item.days === null
            ? undefined
            : item.days === 0
              ? t('account.home.items.invitations.waitingToday')
              : t('account.home.items.invitations.waiting', { count: item.days }),
      };
    case 'properties': {
      const named = details?.propertiesToComplete;
      const title = t('account.home.items.properties.title', { count: item.count });
      if (!named?.length) return { title, body: t('account.home.items.properties.body') };
      const list = new Intl.ListFormat(language, { type: 'conjunction' });
      const lines = named.map((property) => {
        const label = [property.shortCode, property.name].filter(Boolean).join(' ');
        const missing = property.missing.map((code) => t([`account.home.missing.${code}`, 'account.home.missing.other']));
        const unique = [...new Set(missing)];
        return unique.length ? t('account.home.items.properties.missing', { property: label, list: list.format(unique), count: unique.length }) : label;
      });
      return { title, lines: withMore(lines, item.count, t) };
    }
    case 'alloggiati': {
      const named = details?.propertiesWithoutAlloggiati;
      const title = t('account.home.items.alloggiati.title', { count: item.count });
      if (!named?.length) return { title, body: t('account.home.items.alloggiati.body') };
      const codes = named.map((property) => property.shortCode || property.name).join(' · ');
      return { title, lines: withMore([codes], item.count - named.length + 1, t) };
    }
  }
}

/** The overview names at most a few properties: the rest of the count is said, never left out. */
function withMore(lines: string[], count: number, t: TFunction): string[] {
  const rest = count - lines.length;
  return rest > 0 ? [...lines, t('account.home.items.more', { count: rest })] : lines;
}

function asInstant(when: string): string {
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(when) ? when : `${when}Z`;
}

function onwardAction(reach: Reach, getDefaultRoute: (area: AppContextKey) => string, t: TFunction): CalmAction {
  const entry = reachableEntry([ACCOUNT_PEOPLE_PATH, ACCOUNT_PROPERTIES_PATH], reach);
  if (entry) return { label: t('account.home.open', { name: getNavLabel(entry, t) }), href: entry.path };

  const work = reach.contexts.find((context) => context.contextKey === 'short-rent' || context.contextKey === 'long-rent');
  if (work) return { label: t('account.home.open', { name: t(getArea(work.contextKey).nameKey) }), href: getDefaultRoute(work.contextKey) };

  return { label: t('account.home.open', { name: t('nav.profile') }), href: ACCOUNT_PROFILE_PATH };
}

const ITEM_ICONS: Record<HomeItemKind, LucideIcon> = { billing: CreditCard, invitations: MailPlus, properties: Building2, alloggiati: ShieldCheck };

/** A thing that waits for a look: a link to the page that solves it when there is one, otherwise only the sentence. */
function AttentionRow({ item, href, details }: { item: HomeItem; href: string | undefined; details?: OrgOverviewDetails }) {
  const { t, i18n } = useTranslation();
  const { title, body, lines } = describeItem(item, t, details, i18n.language, useFeatureFlags().flags.subscriptionInAppPayments);
  const Icon = ITEM_ICONS[item.kind];
  const text = (
    <span className="flex min-w-0 items-start gap-3">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground/70">
        <Icon className="size-[18px]" />
      </span>
      <span className="min-w-0">
        <span className="block break-words font-medium">{title}</span>
        {body ? <span className="mt-0.5 block break-words text-sm text-foreground/70">{body}</span> : null}
        {lines?.map((line) => (
          <span key={line} className="mt-0.5 block break-words text-sm text-foreground/70" data-testid={`home-item-${item.kind}-line`}>
            {line}
          </span>
        ))}
      </span>
    </span>
  );

  return (
    <li className="min-w-0">
      {href !== undefined ? (
        <Link
          to={href}
          className="flex min-h-11 items-center justify-between gap-3 rounded-lg p-3 outline-hidden hover:bg-primary-soft hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {text}
          <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      ) : (
        <div className="p-3">{text}</div>
      )}
    </li>
  );
}

function Shortcut({ to, title, body, action }: { to: string; title: string; body: string; action: string }) {
  return (
    <li className="min-w-0">
      <Link to={to} className="flex min-h-11 items-center justify-between gap-3 p-3 outline-hidden hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
        <span className="min-w-0">
          <strong className="block break-words">{title}</strong>
          <span className="block break-words text-sm text-muted-foreground">{body}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
          {action}
          <ChevronRight aria-hidden="true" className="size-4" />
        </span>
      </Link>
    </li>
  );
}

function RecentActivity({ entries, reach }: { entries: OrgActivityEntry[]; reach: Reach }) {
  const { t } = useTranslation();
  const members = useOrgMembers(entries.length > 0);

  const names = useMemo(() => {
    const byUserId = new Map<string, string>();
    for (const member of members.data?.items ?? []) {
      byUserId.set(member.userId, [member.firstName, member.lastName].filter(Boolean).join(' ') || member.email);
    }
    return byUserId;
  }, [members.data]);

  if (members.isError) return null;

  const logHref = reachableEntry([ACCOUNT_ACTIVITY_PATH], reach)?.path;
  const memberName = (userId: string) => names.get(userId);

  const list =
    entries.length === 0 ? (
      <div className="text-sm">
        <p className="font-medium">{t('account.home.activity.empty')}</p>
        <p className="text-foreground/70">{t('account.home.activity.emptyBody')}</p>
      </div>
    ) : members.isPending ? (
      <SkeletonLine lines={3} label={t('account.home.loading')} />
    ) : (
      <ActivityList
        items={entries.map((entry) => ({
          id: entry.id,
          at: asInstant(entry.when),
          text: activityPhrase(entry, { t, memberName }),
          actor: activityActor(entry, { t, memberName }),
        }))}
      />
    );

  return logHref ? (
    <PlainSection title={t('account.home.activity.title')} actionLabel={t('account.home.activity.seeAll')} href={logHref}>
      {list}
    </PlainSection>
  ) : (
    <PlainSection title={t('account.home.activity.title')}>{list}</PlainSection>
  );
}

function HomeBody({ overview }: { overview: OrgOverview }) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const details = flags.orgOverviewDetails ? overview.details : undefined;
  const { contexts, hasPermission, getDefaultRoute } = useWorkspace();
  const canEditOrganization = isOrgBillingAdmin(contexts) && hasPermission('account', 'org.settings.manage');
  const portal = useOpenBillingPortal('/app/account/billing');
  const reach: Reach = { contexts, hasPermission };

  const resolved: { item: HomeItem; action: CalmAction | null }[] = buildHomeItems(overview).map((item) => {
    const entry = item.kind === 'billing' ? undefined : reachableEntry(item.destinations, reach);
    const action: CalmAction | null =
      item.kind === 'billing'
        ? flags.subscriptionInAppPayments
          ? { label: t('account.home.items.billing.action'), href: `${ACCOUNT_BILLING_PATH}?section=payment` }
          : { label: t('account.home.items.billing.action'), onClick: () => portal.mutate(), loading: portal.isPending }
        : item.kind === 'alloggiati' && canEditOrganization
          ? { label: t('account.home.items.alloggiati.action'), href: ACCOUNT_PORTALS_SETTINGS_PATH }
          : entry
          ? { label: item.kind === 'invitations' ? t('teamView.manage') : t('account.home.open', { name: getNavLabel(entry, t) }), href: item.kind === 'invitations' ? manageInvitesPath(item.count) : entry.path + (entry.path === ACCOUNT_PROPERTIES_PATH ? '?chip=todo' : '') }
          : null;
    return { item, action };
  });

  const now = resolved.find((candidate): candidate is { item: HomeItem; action: CalmAction } => candidate.action !== null);
  const later = resolved.filter((candidate) => candidate !== now);
  const nowWords = now ? describeItem(now.item, t, details, i18n.language, flags.subscriptionInAppPayments) : null;
  const nowText = nowWords ? { title: nowWords.title, body: nowWords.body ?? nowWords.lines?.join(' · ') } : null;

  const people = activePeople(overview);
  const peopleHref = reachableEntry([ACCOUNT_PEOPLE_PATH], reach)?.path;
  const propertiesHref = reachableEntry([ACCOUNT_PROPERTIES_PATH], reach)?.path;

  return (
    <div className="space-y-8">
      {now && nowText ? (
        <FocusBlock tone={now.item.tone} kicker={t('account.home.now')} title={nowText.title} body={nowText.body} primary={now.action} />
      ) : (
        <FocusBlock
          tone="success"
          kicker={t('account.home.now')}
          title={t('account.home.noUrgent.title')}
          body={t('account.home.noUrgent.body')}
          primary={onwardAction(reach, getDefaultRoute, t)}
        />
      )}

      {later.length > 0 ? (
        <PlainSection title={t('account.home.attention')} count={later.length}>
          <ul role="list" className="divide-y border-y">
            {later.map(({ item, action }) => (
              <AttentionRow key={item.kind} item={item} href={action?.href} details={details} />
            ))}
          </ul>
        </PlainSection>
      ) : null}

      <PlainSection title={t('account.home.shortcuts.title')}>
        <nav aria-label={t('account.home.shortcuts.title')}>
          <ul role="list" className="grid divide-y border-y sm:grid-cols-2">
            {canEditOrganization ? (
              <Shortcut to="/app/account/settings?section=company" title={t('nav.organization')} body={t('teamView.company')} action={t('account.home.shortcuts.open')} />
            ) : null}
            <Shortcut to={ACCOUNT_PROFILE_PATH} title={t('nav.profile')} body={t('teamView.personal')} action={t('account.home.shortcuts.open')} />
            {canEditOrganization ? (
              <Shortcut
                to={ACCOUNT_CHANNELS_SETTINGS_PATH}
                title={t('account.home.shortcuts.integrations')}
                body={t('account.home.shortcuts.integrationsBody')}
                action={t('account.home.shortcuts.toSettings')}
              />
            ) : null}
            <Shortcut
              to={ACCOUNT_PROFILE_PATH}
              title={t('account.home.shortcuts.security')}
              body={t('account.home.shortcuts.securityBody')}
              action={t('account.home.shortcuts.toProfile')}
            />
          </ul>
        </nav>
      </PlainSection>

      <StatStrip>
        {overview.seats && people !== null ? (
          <StatTile
            label={t('account.home.numbers.people')}
            icon={Users}
            value={people}
            delta={overview.seats.unlimited ? t('account.home.numbers.seatsUnlimited') : t('teamView.reserved', overview.seats)}
            href={peopleHref}
          />
        ) : null}
        {overview.properties ? (
          <StatTile
            label={t('account.home.numbers.properties')}
            icon={Building2}
            value={overview.properties.total}
            delta={t('account.home.numbers.byMode', { short: overview.properties.short, long: overview.properties.long })}
            href={propertiesHref}
          />
        ) : null}
      </StatStrip>

      {details?.recentActivity || overview.recentActivity ? (
        <RecentActivity entries={details?.recentActivity ?? overview.recentActivity ?? []} reach={reach} />
      ) : null}
    </div>
  );
}

export function AccountHomePage() {
  const { t } = useTranslation();
  const overview = useOrgOverview();
  const { org } = useCurrentUser();

  return (
    <div className="space-y-6">
      <PageHeader title={org?.name || t('nav.accountHome')} description={t('account.home.description')} />

      {overview.data ? (
        <HomeBody overview={overview.data} />
      ) : overview.isError ? (
        <div role="alert" className="space-y-3">
          <div className="text-sm">
            <p className="font-medium text-destructive">{getProblemMessage(overview.error, t) ?? t('account.home.loadError')}</p>
            <p className="text-foreground/70">{t('account.home.loadErrorBody')}</p>
          </div>
          <Button type="button" variant="outline" onClick={() => void overview.refetch()}>
            {t('account.home.retry')}
          </Button>
        </div>
      ) : (
        <SkeletonCard lines={3} label={t('account.home.loading')} />
      )}
    </div>
  );
}
