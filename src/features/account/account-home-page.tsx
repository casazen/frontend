import { manageInvitesPath } from '../team/team-paths';
import { useId, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { AlertTriangle, Building2, ChevronRight, CircleCheck, CreditCard, Lock, MailPlus, Plug, ShieldCheck, UserRound, Users, type LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import type { CalmAction, CalmTone } from '@/components/shared/calm';
import { CalmActionButton } from '@/components/shared/calm/calm-action';
import { CardIcon } from '@/components/shared/card-icon';
import { SettingsCard } from '@/components/shared/settings-card';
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
import { PersonAvatar } from '@/features/team/person-avatar';
import { cn } from '@/lib/utils';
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
function AttentionRow({ item, action, details }: { item: HomeItem; action: CalmAction | null; details?: OrgOverviewDetails }) {
  const { t, i18n } = useTranslation();
  const { title, body, lines } = describeItem(item, t, details, i18n.language, useFeatureFlags().flags.subscriptionInAppPayments);
  const content = (
    <>
      <CardIcon icon={ITEM_ICONS[item.kind]} />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-semibold">{title}</span>
        {body ? <span className="block break-words text-xs text-muted-foreground">{body}</span> : null}
        {lines?.map((line) => (
          <span key={line} className="block break-words text-xs text-muted-foreground" data-testid={`home-item-${item.kind}-line`}>{line}</span>
        ))}
      </span>
      {action?.href !== undefined && <RowAction label={action.label} />}
    </>
  );
  return <li>{action?.href !== undefined ? <Link to={action.href} className={ROW_LINK}>{content}</Link> : <div className={ROW}>{content}</div>}</li>;
}

const ROW = 'flex min-h-14 min-w-0 items-center gap-3 px-4 py-2.5 sm:px-5';
const ROW_LINK = `${ROW} outline-hidden hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`;

function RowAction({ label }: { label: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-primary-text">
      {label}<ChevronRight aria-hidden="true" className="size-3.5" />
    </span>
  );
}

function Shortcut({ to, icon, title, body, action }: { to: string; icon: LucideIcon; title: string; body: string; action: string }) {
  return (
    <li>
      <Link to={to} className={ROW_LINK}>
        <CardIcon icon={icon} />
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold">{title}</span>
          <span className="block break-words text-xs text-muted-foreground">{body}</span>
        </span>
        <RowAction label={action} />
      </Link>
    </li>
  );
}

function CountCard({ icon, value, label, detail, href }: { icon: LucideIcon; value: number; label: string; detail: string; href?: string }) {
  const content = (
    <>
      <CardIcon icon={icon} />
      <span className="min-w-0">
        <span className="block text-xl font-bold leading-tight tabular-nums">{value}</span>
        <span className="block break-words text-sm font-medium">{label}</span>
        <span className="block break-words text-xs text-muted-foreground">{detail}</span>
      </span>
    </>
  );
  const box = 'flex min-w-0 items-start gap-3 rounded-lg border bg-card p-4';
  return href ? <Link to={href} className={cn(box, 'outline-hidden hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-ring')}>{content}</Link> : <div className={box}>{content}</div>;
}

const ACTIVITY_TIME = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } as const;

function RecentActivity({ entries, reach }: { entries: OrgActivityEntry[]; reach: Reach }) {
  const { t, i18n } = useTranslation();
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
      <ol className="-mx-4 -my-4 divide-y sm:-mx-5">
        {entries.map((entry) => {
          const actor = activityActor(entry, { t, memberName });
          const at = asInstant(entry.when);
          return (
            <li key={entry.id} className={ROW}>
              <PersonAvatar name={actor} />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold">{activityPhrase(entry, { t, memberName })}</span>
                <span className="block break-words text-xs text-muted-foreground">
                  {actor}{Number.isNaN(Date.parse(at)) ? null : <> · <time dateTime={at}>{formatRomeDateTime(at, i18n.language, ACTIVITY_TIME)}</time></>}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    );

  return (
    <SettingsCard
      title={t('account.home.activity.title')}
      action={logHref && (
        <Link to={logHref} className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary-text underline-offset-4 hover:underline">
          {t('account.home.activity.seeAll')}<ChevronRight aria-hidden="true" className="size-3.5" />
        </Link>
      )}
    >
      {list}
    </SettingsCard>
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
    <div className="space-y-4">
      {now && nowText ? (
        <NowBlock tone={now.item.tone} title={nowText.title} body={nowText.body} action={now.action} />
      ) : (
        <NowBlock tone="success" title={t('account.home.noUrgent.title')} body={t('account.home.noUrgent.body')} action={onwardAction(reach, getDefaultRoute, t)} />
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4 empty:hidden">
          {later.length > 0 ? (
            <SettingsCard title={t('account.home.attention')} bodyClassName="p-0 sm:p-0">
              <ul role="list" className="divide-y">
                {later.map(({ item, action }) => <AttentionRow key={item.kind} item={item} action={action} details={details} />)}
              </ul>
            </SettingsCard>
          ) : null}
          {details?.recentActivity || overview.recentActivity ? (
            <RecentActivity entries={details?.recentActivity ?? overview.recentActivity ?? []} reach={reach} />
          ) : null}
        </div>

        <div className="min-w-0 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 empty:hidden">
            {overview.seats && people !== null ? (
              <CountCard
                icon={Users}
                value={people}
                label={t('account.home.numbers.people')}
                detail={overview.seats.unlimited ? t('account.home.numbers.seatsUnlimited') : t('teamView.reserved', overview.seats)}
                href={peopleHref}
              />
            ) : null}
            {overview.properties ? (
              <CountCard
                icon={Building2}
                value={overview.properties.total}
                label={t('account.home.numbers.properties')}
                detail={t('account.home.numbers.byMode', { short: overview.properties.short, long: overview.properties.long })}
                href={propertiesHref}
              />
            ) : null}
          </div>
          <SettingsCard title={t('account.home.shortcuts.title')} bodyClassName="p-0 sm:p-0">
            <nav aria-label={t('account.home.shortcuts.title')}>
              <ul role="list" className="divide-y">
                {canEditOrganization ? (
                  <Shortcut icon={Building2} to="/app/account/settings?section=company" title={t('nav.organization')} body={t('teamView.company')} action={t('account.home.shortcuts.open')} />
                ) : null}
                <Shortcut icon={UserRound} to={ACCOUNT_PROFILE_PATH} title={t('nav.profile')} body={t('teamView.personal')} action={t('account.home.shortcuts.open')} />
                {canEditOrganization ? (
                  <Shortcut
                    icon={Plug}
                    to={ACCOUNT_CHANNELS_SETTINGS_PATH}
                    title={t('account.home.shortcuts.integrations')}
                    body={t('account.home.shortcuts.integrationsBody')}
                    action={t('account.home.shortcuts.toSettings')}
                  />
                ) : null}
                <Shortcut
                  icon={Lock}
                  to={ACCOUNT_PROFILE_PATH}
                  title={t('account.home.shortcuts.security')}
                  body={t('account.home.shortcuts.securityBody')}
                  action={t('account.home.shortcuts.toProfile')}
                />
              </ul>
            </nav>
          </SettingsCard>
        </div>
      </div>
    </div>
  );
}

const NOW_TONE: Partial<Record<CalmTone, { box: string; accent: string; icon: LucideIcon }>> = {
  success: { box: 'border-success-border bg-success-soft', accent: 'text-success-foreground', icon: CircleCheck },
  danger: { box: 'border-danger-border bg-danger-soft', accent: 'text-danger-foreground', icon: AlertTriangle },
};
const NOW_WARNING = { box: 'border-warning-border bg-warning-soft', accent: 'text-warning-foreground', icon: AlertTriangle };

/** The one thing to do now, with the button that solves it at its side. */
function NowBlock({ tone, title, body, action }: { tone: CalmTone; title: string; body?: string; action: CalmAction }) {
  const { t } = useTranslation();
  const titleId = useId();
  const { box, accent, icon: Icon } = NOW_TONE[tone] ?? NOW_WARNING;
  return (
    <section aria-labelledby={titleId} data-tone={tone} className={cn('flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border p-4 sm:px-5', box)}>
      <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-md border bg-card', accent)}><Icon className="size-4" /></span>
      <div className="min-w-0 flex-1 basis-56">
        <p className={cn('text-xs font-semibold uppercase tracking-wide', accent)}>{t('account.home.now')}</p>
        <h2 id={titleId} className="break-words text-base font-semibold">{title}</h2>
        {body ? <p className="break-words text-sm text-foreground/80">{body}</p> : null}
      </div>
      <CalmActionButton action={action} className="max-sm:w-full" />
    </section>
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
