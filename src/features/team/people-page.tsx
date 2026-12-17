import { useEffect } from 'react';
import { DETAIL_PARAM, searchWithDetail } from '@/lib/detail-address';
import { PERSON_DRAWER_KIND } from './person-drawer';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { ACCOUNT_BILLING_PATH } from '@/lib/billing-routes';
import { UserPlus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ListView } from '@/components/shared/list-view/list-view';
import { Button } from '@/components/ui/button';
import { useListViewsScope } from '@/hooks/use-list-views-scope';
import { usePeopleList } from './people-list';
import { usePeopleRows } from './people-rows';
import { manageInvitesPath, ACCOUNT_INVITE_PATH, ACCOUNT_ROLES_PATH } from './team-paths';

export function PeoplePage() {
  const { t } = useTranslation();
  const [search, setSearch] = useSearchParams();
  const viewsScope = useListViewsScope();
  const { seats, rows, readyForShortcut, isRefreshing, isLoading, isError, error, refetch, invitationsFailed, refetchInvitations } = usePeopleRows({ fresh: true });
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
        description={seats ? undefined : t('team.description')}
        crumbs="auto"
        primary={primary}
        secondary={[{ label: t('team.roles.title'), to: ACCOUNT_ROLES_PATH, testId: 'people-roles' }]}
      />

      {seats && !isError && (
        <section className="border-y py-3" aria-label={t('team.title')}>
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <strong>{t(seats.unlimited ? 'teamView.unlimited' : 'teamView.reserved', { used: seats.used, max: seats.max })}</strong>
            {!seats.canInvite && <span className="text-sm font-medium">{t('teamView.full')}</span>}
          </div>
          <p className="text-sm text-muted-foreground">{t('teamView.seatNote')}</p>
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
