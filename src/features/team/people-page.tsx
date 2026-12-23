import { useEffect } from 'react';
import { DETAIL_PARAM, searchWithDetail } from '@/lib/detail-address';
import { PERSON_DRAWER_KIND } from './person-drawer';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { ACCOUNT_BILLING_PATH } from '@/lib/billing-routes';
import { Info, ShieldCheck, UserPlus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ListView } from '@/components/shared/list-view/list-view';
import { Button } from '@/components/ui/button';
import { useListViewsScope } from '@/hooks/use-list-views-scope';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { reachableEntry } from '../account/account-home-model';
import { usePeopleList } from './people-list';
import { usePeopleRows } from './people-rows';
import { manageInvitesPath, ACCOUNT_ACTIVITIES_PATH, ACCOUNT_INVITE_PATH, ACCOUNT_ROLES_PATH } from './team-paths';

export function PeoplePage() {
  const { t } = useTranslation();
  const [search, setSearch] = useSearchParams();
  const viewsScope = useListViewsScope();
  const { seats, rows, readyForShortcut, isRefreshing, isLoading, isError, error, refetch, invitationsFailed, refetchInvitations } = usePeopleRows({ fresh: true });
  const { contexts, hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const activities = flags.agencyTier ? reachableEntry([ACCOUNT_ACTIVITIES_PATH], { contexts, hasPermission }) : undefined;
  const list = usePeopleList(seats);
  useEffect(() => {
    if (search.get('openPending') !== '1' || isLoading || isRefreshing) return;
    const next = new URLSearchParams(search);
    next.delete('openPending');
    const pending = rows?.filter(row => row.status === 'Pending');
    const single = readyForShortcut && next.get('chip') === 'invited' && !next.has(DETAIL_PARAM) && pending?.length === 1;
    setSearch(single ? searchWithDetail(next, { kind: PERSON_DRAWER_KIND, id: pending[0].key }) : next,
      { replace: true, preventScrollReset: true });
  }, [search, setSearch, rows, isLoading, isRefreshing, readyForShortcut]);

  const primary = seats && !seats.canInvite
    ? seats.pendingInvitations > 0 && !invitationsFailed
      ? search.get('chip') === 'invited' ? undefined : { label: t('teamView.manage'), to: manageInvitesPath(seats.pendingInvitations) }
      : { label: t('team.invite.seats.plan'), to: ACCOUNT_BILLING_PATH }
    : { label: t('team.invite.cta'), icon: UserPlus, to: ACCOUNT_INVITE_PATH, testId: 'people-invite' };

  return (
    <div className="min-w-0 space-y-4 [&_[data-testid=list-chips]]:gap-2.5 [&_[data-testid=list-chips]_button]:min-h-11" data-testid="people-page">
      <PageHeader
        title={t('team.title')}
        description={t('team.description')}
        crumbs="auto"
        sectionTabs={false}
        action={
          <Button asChild variant="outline">
            <Link to={ACCOUNT_ROLES_PATH} data-testid="people-roles"><ShieldCheck aria-hidden="true" className="size-4" />{t('team.roles.title')}</Link>
          </Button>
        }
        primary={primary}
        secondary={activities ? [{ label: t('nav.staffActivities'), to: activities.path, testId: 'people-activities' }] : undefined}
      />

      {seats && !isError && (
        <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2" aria-label={t('team.seatsLabel')}>
          <div className="min-w-0">
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('team.seatsLabel')}</span>
              <strong className="tabular-nums">{seats.unlimited ? seats.used : `${seats.used} / ${seats.max}`}</strong>
              <span className="text-muted-foreground">· {seats.unlimited ? t('team.seatsUnlimited') : seats.canInvite ? t('team.seatsLeft', { count: seats.available }) : t('teamView.full')}</span>
            </p>
            <p className="text-xs text-muted-foreground">{t('teamView.seatNote')}</p>
          </div>
          <p className="flex max-w-full items-start gap-2 rounded-md border border-info-border bg-info-soft px-3 py-2 text-xs text-info-foreground">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />{t('team.ownerNote')}
          </p>
        </section>
      )}

      {/* The members are there without their invitations: it is said, never guessed (nobody is "not invited" because a list failed). */}
      {invitationsFailed && !isError ? (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-warning-border bg-warning-soft p-4 text-sm text-warning-foreground" data-testid="people-invitations-note">
          <p className="min-w-0 break-words">{t('team.invitationsUnavailable')}</p>
          <Button type="button" variant="outline" size="sm" onClick={refetchInvitations}>
            {t('team.retry')}
          </Button>
        </div>
      ) : null}

      <ListView
        list={list}
        rows={rows ?? []}
        isLoading={isLoading}
        isError={isError}
        error={error}
        errorTitle={t('team.loadError')}
        onRetry={refetch}
        viewsScope={viewsScope}
        testId="people-list"
      />
    </div>
  );
}
