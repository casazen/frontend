import { useMemo, useState } from 'react';
import { Ban, ShieldCheck, Trash2, UserCheck, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Monogram } from '@/components/shared/monogram';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { formatUserDisplayName } from '@/lib/user-display';
import { ChangeRoleDialog } from './change-role-dialog';
import { DeactivateUserDialog } from './deactivate-user-dialog';
import { DeleteUserDialog } from './delete-user-dialog';
import { Badge } from '@/components/ui/badge';
import { DIRECTORY_ROLES } from '@/types/users.types';
import type { UserRole, UserSummary } from '@/types';
import { getRoleLabel } from '@/lib/i18n-labels';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useReactivateUser, useUsers } from '@/queries/use-users';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

const PAGE_SIZE = 20;
const ROLES: UserRole[] = ['PropertyManager', 'Guest', 'Staff', 'LongTermLandlord'];

export function UserManagementTable({ viewerId, canManage = true }: { viewerId?: string; canManage?: boolean }) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const [roleTarget, setRoleTarget] = useState<UserSummary | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<UserSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserSummary | null>(null);
  const { mutate: reactivate, isPending: isReactivating } = useReactivateUser();

  const list = useMemo(() => {
    const superAdmin = t('admin.users.directory.SuperAdmin');
    const roleLabels = (user: UserSummary) => {
      const labels = (user.directoryRoles ?? []).map((role) => t(`admin.users.directory.${role}`));
      if (ROLES.includes(user.role) || !labels.length) labels.push(user.role === 'Admin' ? superAdmin : getRoleLabel(user.role, t));
      return labels;
    };
    return defineList<UserSummary>({
    key: 'admin-users',
    title: t('admin.users.title'),
    rowKey: (user) => user.id,
    rowLabel: formatUserDisplayName,
    search: { label: t('admin.users.searchPlaceholder'), placeholder: t('admin.users.searchPlaceholder') },
    cardsUntil: 'xl',
    singleRow: true,
    csv: false,
    chips: [
      { id: 'all', label: t('listView.filters.all') },
      { id: 'active', label: t('admin.users.filter.active') },
      { id: 'inactive', label: t('admin.users.filter.inactive') },
    ],
    filters: [
      {
        type: 'select', id: 'role', label: t('admin.users.table.role'), allLabel: t('admin.users.filter.allRoles'),
        options: [
          ...DIRECTORY_ROLES.map((value) => ({ value: value === 'SuperAdmin' ? 'Admin' : value, label: t(`admin.users.directory.${value}`) })),
          ...ROLES.map((value) => ({ value, label: getRoleLabel(value, t) })),
        ],
      },
      {
        type: 'select', id: 'orgId', param: 'orgId', label: t('admin.workspaces.name'), allLabel: t('admin.users.filter.allWorkspaces'),
        options: (rows) => [...new Map(rows.flatMap((user) => user.orgId ? [[user.orgId, user.orgName || user.orgId] as const] : []))].map(([value, label]) => ({ value, label })),
      },
    ],
    columns: [
      {
        id: 'name', label: t('admin.users.table.name'), rowHeader: true, always: true, priority: 1,
        render: (user) => {
          const name = formatUserDisplayName(user);
          return (
            <span className="flex min-w-0 items-center gap-3">
              <Monogram name={name} className="size-8 rounded-full bg-(--ink-600) text-xs text-white" />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className="font-semibold">{name}</span>
                {user.id === viewerId && <span className="ml-1 text-xs text-foreground/70">({t('admin.users.self')})</span>}
                {user.email && user.email !== name && <span className="block text-xs font-normal text-muted-foreground">{user.email}</span>}
              </span>
            </span>
          );
        },
      },
      {
        id: 'role', label: t('admin.users.table.role'), default: true, priority: 2,
        render: (user) => {
          const labels = roleLabels(user);
          return <span className="flex flex-wrap gap-1">
            {labels.map((label) => label === superAdmin
              ? <Badge key={label} variant="outline" className="gap-1 rounded-full border-info-border bg-info-soft font-semibold text-info-foreground"><ShieldCheck className="size-3.5" aria-hidden="true" />{label}</Badge>
              : <Badge key={label} variant="outline" className="rounded-full bg-muted font-semibold">{label}</Badge>)}
          </span>;
        },
      },
      {
        id: 'workspace', label: t('admin.users.primaryWorkspace'), default: true, priority: 3,
        render: (user) => user.orgId ? !canManage ? user.orgName || user.orgId : (
          <Link className="inline-flex min-h-11 items-center text-primary underline-offset-4 [overflow-wrap:anywhere] hover:underline focus-visible:ring-2"
            to={`/app/admin/workspaces?q=${encodeURIComponent(user.orgId)}`}>
            {user.orgName || user.orgId}
          </Link>
        ) : t('admin.users.noWorkspace'),
      },
      {
        id: 'isActive', label: t('admin.users.table.status'), default: true, cardStatus: true,
        render: (user) => <StatusBadge kind="member" status={user.isActive ? 'Active' : 'Deactivated'} />,
      },
      {
        id: 'createdAt', label: t('admin.users.table.createdAt'), default: true, priority: 4,
        render: (user) => formatRomeDateTime(user.createdAt, i18n.language, { dateStyle: 'medium' }),
      },
    ],
    primaryAction: !canManage ? undefined : (user) => user.isActive ? {
      label: t('admin.users.table.roleAction'), icon: ShieldCheck, variant: 'outline', onSelect: () => setRoleTarget(user),
    } : {
      label: t('admin.users.table.reactivateAction'), icon: UserCheck, variant: 'outline', disabled: isReactivating, onPhone: true, onSelect: () => reactivate(user.id),
    },
    menu: (user) => !canManage || user.id === viewerId ? [] : [
      ...(user.isActive ? [
        { label: t('admin.users.table.deactivateAction'), icon: Ban, onSelect: () => setDeactivateTarget(user) },
        'separator' as const,
      ] : []),
      { label: t('admin.users.table.removeAction'), icon: Trash2, danger: true, onSelect: () => setDeleteTarget(user) },
    ],
    card: (user) => ({
      lead: <Monogram name={formatUserDisplayName(user)} className="size-10 rounded-full bg-(--ink-600) text-xs text-white" />,
      title: canManage && user.isActive
        ? <button type="button" className="text-start font-semibold [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setRoleTarget(user)}>{formatUserDisplayName(user)}{user.id === viewerId && ` (${t('admin.users.self')})`}</button>
        : <>{formatUserDisplayName(user)}{user.id === viewerId && ` (${t('admin.users.self')})`}</>,
      sub: [user.orgId ? null : user.email, ...roleLabels(user), user.orgId ? user.orgName || user.orgId : null].filter(Boolean).join(' · '),
      status: <StatusBadge kind="member" status={user.isActive ? 'Active' : 'Deactivated'} />,
    }),
    countLabel: (count) => t('admin.users.count', { count }),
    empty: { icon: Users, title: t('admin.users.table.empty'), description: t('admin.users.emptyDescription') },
    noResults: { title: t('admin.users.table.empty'), description: t('admin.users.noResults') },
    });
  }, [t, i18n.language, viewerId, canManage, isReactivating, reactivate]);
  const { state } = useListState(list);
  const query = useUsers({
    orgId: state.filters.orgId,
    search: state.q.trim() || undefined,
    role: state.filters.role,
    isActive: state.chip === 'all' ? undefined : state.chip === 'active',
    page: state.page,
    pageSize: PAGE_SIZE,
  });

  const rows = query.data?.items ?? [];
  const at = roleTarget ? rows.findIndex((user) => user.id === roleTarget.id) : -1;

  return (
    <>
      <ListView
        list={list}
        mode="server"
        rows={rows}
        totalCount={query.data?.totalCount}
        pageSize={PAGE_SIZE}
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        errorTitle={t('admin.users.loadError')}
        onRetry={() => void query.refetch()}
        testId="admin-users"
      />
      <ChangeRoleDialog
        user={roleTarget}
        open={canManage && roleTarget !== null}
        onOpenChange={(open) => { if (!open) setRoleTarget(null); }}
        panel={flags.staffConsole && roleTarget ? {
          onPrevious: at > 0 ? () => setRoleTarget(rows[at - 1]) : undefined,
          onNext: at >= 0 && at < rows.length - 1 ? () => setRoleTarget(rows[at + 1]) : undefined,
          workspaceHref: roleTarget.orgId ? `/app/admin/workspaces?q=${encodeURIComponent(roleTarget.orgId)}` : undefined,
          ...(roleTarget.id === viewerId ? {} : {
            ...(roleTarget.isActive ? { onDeactivate: () => { setDeactivateTarget(roleTarget); setRoleTarget(null); } } : {}),
            onRemove: () => { setDeleteTarget(roleTarget); setRoleTarget(null); },
          }),
        } : undefined}
      />
      <DeactivateUserDialog
        user={deactivateTarget}
        open={canManage && deactivateTarget !== null}
        onOpenChange={(open) => { if (!open) setDeactivateTarget(null); }}
      />
      <DeleteUserDialog
        user={deleteTarget}
        open={canManage && deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
      />
    </>
  );
}
