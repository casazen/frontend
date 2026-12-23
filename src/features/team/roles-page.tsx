import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UserPlus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { SettingsCard } from '@/components/shared/settings-card';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useOrgMembers, useOrgRoles } from '@/queries/use-org-team';
import { orgRoleLabel } from '../account/account-roles';
import { ACCOUNT_PEOPLE_PATH } from '../account/account-home-model';
import { RoleMatrix, RoleMatrixLegend } from './role-matrix';
import { countPeopleByRole } from './roles-matrix-model';
import { orgRoleDescription } from './team-labels';
import { ACCOUNT_INVITE_PATH } from './team-paths';

export function RolesPage() {
  const { t } = useTranslation();
  const rolesQuery = useOrgRoles();
  const membersQuery = useOrgMembers(true);

  const roles = Array.isArray(rolesQuery.data?.roles) ? rolesQuery.data.roles : undefined;
  const members = Array.isArray(membersQuery.data?.items) ? membersQuery.data.items : undefined;
  const counts = members ? countPeopleByRole(members) : null;

  return (
    <div className="min-w-0 space-y-5" data-testid="roles-page">
      <PageHeader
        title={t('team.roles.title')}
        description={t('team.roles.description')}
        crumbs="auto"
        primary={{ label: t('team.invite.cta'), icon: UserPlus, to: ACCOUNT_INVITE_PATH, testId: 'roles-invite' }}
      />

      {rolesQuery.isPending ? (
        <SkeletonLine lines={6} />
      ) : !roles ? (
        <ErrorState title={t('team.roles.loadError')} error={rolesQuery.error} onRetry={() => void rolesQuery.refetch()} />
      ) : (
        <>
          <ul role="list" aria-label={t('team.roles.listTitle')} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="roles-list">
            {roles.map((info) => (
              <li key={info.role} className="min-w-0 rounded-lg border bg-card p-4" data-testid={`roles-item-${info.role}`}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 break-words text-base font-semibold">{orgRoleLabel(info.role, t)}</h2>
                  {counts ? (
                    <span className="shrink-0 rounded-full border bg-background px-2 py-0.5 text-xs font-medium tabular-nums">
                      {t('team.roles.people', { count: counts[info.role] ?? 0 })}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 break-words text-sm text-muted-foreground">{orgRoleDescription(info.role, t)}</p>
              </li>
            ))}
          </ul>

          <SettingsCard title={t('team.roles.matrixTitle')} action={<RoleMatrixLegend />}>
            <RoleMatrix roles={roles} />
            <p className="break-words text-sm text-muted-foreground">
              {t('team.roles.narrowing')}{' '}
              <Link to={ACCOUNT_PEOPLE_PATH} className="font-medium text-primary-text underline underline-offset-2">
                {t('team.roles.openPeople')}
              </Link>
            </p>
          </SettingsCard>

          <SettingsCard title={t('team.roles.notYetTitle')} testId="roles-not-yet">
            <p className="break-words text-sm">{t('team.roles.notYetBody')}</p>
          </SettingsCard>
        </>
      )}
    </div>
  );
}
