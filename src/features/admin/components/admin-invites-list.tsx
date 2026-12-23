import { useMemo, useState } from 'react';
import { Clock, Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { StatusPill } from '@/components/shared/status/status-pill';
import { HOST_INVITE_STATE_VIEW } from '@/features/invites/host-invite-state';
import { getProblemMessage } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useHostInvites, useResendHostInvite, useRevokeHostInvite } from '@/queries/use-host-invites';
import { HOST_INVITE_STATES, type HostInvite, type HostInviteState } from '@/types/host-invites';

const PAGE_SIZE = 20;
const DATE_ONLY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

export function AdminInvitesList() {
  const { t, i18n } = useTranslation();
  const [asked, setAsked] = useState<{ action: 'resend' | 'revoke'; invite: HostInvite } | null>(null);
  const resend = useResendHostInvite('admin');
  const revoke = useRevokeHostInvite('admin');
  const busyId = resend.isPending ? resend.variables : revoke.isPending ? revoke.variables : null;

  const list = useMemo(() => {
    const date = (value: string) => formatRomeDateTime(value, i18n.language, DATE_ONLY);
    const inviter = (invite: HostInvite) => (invite.invitedBy ? t('hostInvites.list.inviter', { name: invite.invitedBy.name, org: invite.invitedBy.orgName }) : t('hostInvites.list.noInviter'));
    const history = (invite: HostInvite) => (invite.state === 'Used' && invite.usedAt ? t('hostInvites.list.usedOn', { date: date(invite.usedAt) }) : t('hostInvites.list.sentOn', { date: date(invite.createdAt) }));
    const state = (invite: HostInvite) => {
      const view = HOST_INVITE_STATE_VIEW[invite.state];
      return <StatusPill tone={view?.tone ?? 'neutral'} icon={view?.icon ?? Clock} data-testid={`host-invite-state-${invite.id}`}>{t(`hostInvites.stateLabel.${invite.state}`)}</StatusPill>;
    };
    return defineList<HostInvite>({
      key: 'admin-invites',
      title: t('admin.staffInvite.listTitle'),
      rowKey: (invite) => invite.id,
      rowLabel: (invite) => invite.email,
      search: { label: t('hostInvites.list.searchPlaceholder'), placeholder: t('hostInvites.list.searchPlaceholder') },
      cardsUntil: 'lg',
      singleRow: true,
      inlineMenu: true,
      csv: false,
      filters: [{
        type: 'select', id: 'state', label: t('hostInvites.list.state'), allLabel: t('hostInvites.list.allStates'),
        options: HOST_INVITE_STATES.map((value) => ({ value, label: t(`hostInvites.stateLabel.${value}`) })),
      }],
      columns: [
        {
          id: 'email', label: t('hostInvites.list.email'), rowHeader: true, always: true, priority: 1,
          render: (invite) => (
            <span className="block [overflow-wrap:anywhere] xl:min-w-48">
              <span className="font-semibold">{invite.email}</span>
              <span className="block text-xs font-normal text-muted-foreground">{history(invite)}</span>
            </span>
          ),
        },
        { id: 'inviter', label: t('hostInvites.list.invitedBy'), default: true, render: (invite) => <span className="block [overflow-wrap:anywhere] xl:min-w-20" data-testid={`host-invite-inviter-${invite.id}`}>{inviter(invite)}</span> },
        { id: 'state', label: t('admin.suppliers.table.status'), default: true, cardStatus: true, render: state },
        { id: 'expiresAt', label: t('hostInvites.list.expiresAt'), default: true, render: (invite) => (invite.state === 'Used' ? '—' : <span className="block xl:min-w-14">{date(invite.expiresAt)}</span>) },
      ],
      primaryAction: (invite) => (invite.state === 'Pending' || invite.state === 'Expired'
        ? { label: t('hostInvites.list.resend'), variant: 'outline', disabled: busyId === invite.id, onSelect: () => setAsked({ action: 'resend', invite }), testId: `host-invite-resend-${invite.id}` }
        : null),
      menu: (invite) => (invite.state === 'Pending'
        ? [{ label: t('hostInvites.list.revoke'), variant: 'danger-outline', danger: true, disabled: busyId === invite.id, onSelect: () => setAsked({ action: 'revoke', invite }), testId: `host-invite-revoke-${invite.id}` }]
        : []),
      card: (invite) => ({
        title: invite.email,
        sub: invite.state === 'Used' ? history(invite) : `${inviter(invite)} · ${t('admin.staffInvite.expiresShort', { date: date(invite.expiresAt) })}`,
        status: state(invite),
      }),
      countLabel: (count) => t('admin.staffInvite.count', { count }),
      empty: { icon: Mail, title: t('hostInvites.list.empty'), description: t('admin.staffInvite.emptyDescription') },
      noResults: { title: t('hostInvites.list.emptyFiltered') },
    });
  }, [t, i18n.language, busyId]);

  const { state } = useListState(list);
  const query = useHostInvites('admin', {
    search: state.q.trim() || undefined,
    state: HOST_INVITE_STATES.find((value): value is HostInviteState => value === state.filters.state),
    page: state.page,
    pageSize: PAGE_SIZE,
  });

  const confirm = async () => {
    if (!asked) return;
    const { action, invite } = asked;
    try {
      await (action === 'resend' ? resend : revoke).mutateAsync(invite.id);
      toast.success(t(action === 'resend' ? 'hostInvites.toast.resent' : 'hostInvites.toast.revoked', { email: invite.email }));
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('hostInvites.toast.error'));
    }
  };

  return (
    <>
      <ListView
        list={list}
        mode="server"
        rows={query.data?.items ?? []}
        totalCount={query.data?.totalCount}
        pageSize={PAGE_SIZE}
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        errorTitle={t('hostInvites.list.loadError')}
        onRetry={() => void query.refetch()}
        testId="admin-invites-list"
      />
      <ConfirmationDialog
        open={asked !== null}
        onOpenChange={(open) => !open && setAsked(null)}
        title={t(asked?.action === 'revoke' ? 'hostInvites.revokeDialog.title' : 'hostInvites.resendDialog.title')}
        description={t(asked?.action === 'revoke' ? 'hostInvites.revokeDialog.description' : 'hostInvites.resendDialog.description', { email: asked?.invite.email ?? '' })}
        confirmLabel={t(asked?.action === 'revoke' ? 'hostInvites.list.revoke' : 'hostInvites.list.resend')}
        variant={asked?.action === 'revoke' ? 'danger-outline' : 'ink'}
        isLoading={resend.isPending || revoke.isPending}
        onConfirm={confirm}
      />
    </>
  );
}
