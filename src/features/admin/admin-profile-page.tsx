import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { PanelFacts, PanelSection } from '@/components/shared/panel-section';
import { Avatar } from '@/components/ui/avatar';
import { ApiAccessTokenCard } from '@/features/profile/components/api-access-token-card';
import { useAuth } from '@/hooks/use-auth';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useUserRoles } from '@/hooks/use-user-roles';
import { ROLE_ADMIN } from '@/lib/auth-roles';
import { getRoleLabel } from '@/lib/i18n-labels';
import { getInitials } from '@/lib/utils';
import { useMe } from '@/queries/use-users';

export function AdminProfilePage() {
  const { t } = useTranslation();
  const { isLoading, user } = useAuth();
  const roles = useUserRoles();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const { data: profile, isLoading: profileLoading } = useMe();

  if (isLoading || profileLoading || !user) {
    return <LoadingScreen className="h-auto flex-1" />;
  }

  const isAdmin = roles.includes(ROLE_ADMIN);
  const role = roles[0] ?? profile?.role;
  const name = user.name || [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || t('profile.unknownUser');

  return (
    <div className="space-y-5 max-md:space-y-3">
      <PageHeader title={t('admin.profile.title')} description={t('admin.profile.description')} />
      <div className="grid gap-3.5 max-md:gap-2.5 lg:grid-cols-2">
        <PanelSection level={2} title={t('admin.profile.account')}>
          {!isPhone && (
            <div className="flex items-center gap-2">
              <Avatar className="size-12 shrink-0">
                {user.picture
                  ? <img src={user.picture} alt="" className="size-full object-cover" />
                  : <span aria-hidden="true" className="grid size-full place-items-center bg-(--ink-700) font-semibold text-white">{getInitials(name)}</span>}
              </Avatar>
              <p className="min-w-0 text-sm font-semibold wrap-anywhere">{name}</p>
            </div>
          )}
          <PanelFacts items={[
            ...(isPhone ? [[t('admin.profile.name'), name] as const] : []),
            [t('profile.email'), user.email || profile?.email || '—'],
            [t('profile.userId'), <span className="font-mono text-[13px] max-md:font-sans max-md:text-sm">{'sub' in user && user.sub ? user.sub : '—'}</span>],
            [t('profile.role'), isAdmin ? t('admin.profile.superAdmin') : role ? getRoleLabel(role, t) : '—'],
          ]} />
        </PanelSection>
        {isAdmin ? <ApiAccessTokenCard /> : null}
      </div>
    </div>
  );
}
