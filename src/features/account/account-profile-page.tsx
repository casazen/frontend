import { useLocation } from 'react-router-dom';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { useTranslation } from 'react-i18next';
import { Bell, Building2, ShieldCheck, UserRound } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ProfileCard, ProfileLink } from './profile-card';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { useAuth } from '@/hooks/use-auth';
import { useWorkspace } from '@/hooks/use-workspace';
import { useMe } from '@/queries/use-users';
import { getRentalTypeLabel, getRoleLabel } from '@/lib/i18n-labels';
import { accountRoleLabel } from './account-roles';

export function AccountProfilePage() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { isLoading, user } = useAuth();
  const { contexts, hasPermission } = useWorkspace();
  const { data: profile, isLoading: profileLoading } = useMe();

  if (isLoading || profileLoading || !user) {
    return <LoadingScreen className="h-auto flex-1" />;
  }

  const roleKey = contexts.find((context) => context.contextKey === 'account')?.roleKey;
  const notifications = contexts.some(c => c.contextKey === 'short-rent');
  const privacy = isOrgBillingAdmin(contexts) && hasPermission('account', 'org.settings.manage');
  const role = accountRoleLabel(roleKey, t);
  const facts = [
    { label: t('profile.user'), value: user.name || [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || t('profile.unknownUser') },
    { label: t('profile.email'), value: user.email || profile?.email || t('profile.notAvailable') },
    { label: t('profile.role'), value: role ? getRoleLabel(role, t) : t('profile.user') },
    { label: t('profile.userId'), value: ('id' in user && user.id) || ('sub' in user && user.sub) || t('profile.notAvailable'), code: true },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title={t('profile.title')} description={t('teamView.personal')} />

      <div className="grid gap-4 md:grid-cols-2">
        <ProfileCard icon={UserRound} title={t('profile.profileInformation')}>
          <dl className="grid grid-cols-[minmax(7rem,1fr)_minmax(0,2fr)] gap-x-4 gap-y-2 text-sm">
            {facts.map((fact) => (
              <div key={fact.label} className="contents">
                <dt className="text-muted-foreground">{fact.label}</dt>
                <dd className={fact.code ? 'break-all font-mono text-xs leading-5' : 'break-words font-medium'}>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </ProfileCard>
        {roleKey === 'org_owner' && (
          <ProfileCard icon={Building2} title={t('profile.operatorType')}>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('profile.currentType')}</p>
              <p className="mt-1 text-sm font-semibold">{profile?.rentalType ? getRentalTypeLabel(profile.rentalType, t) : t('profile.notConfigured')}</p>
            </div>
            <ProfileLink to="/onboarding?mode=edit" state={{ from: pathname }}>{t('profile.editType')}</ProfileLink>
            <p className="text-xs text-muted-foreground">{t('profile.ownerOnly')}</p>
          </ProfileCard>
        )}
        {notifications && (
          <ProfileCard icon={Bell} title={t('nav.notificationPreferences')}>
            <p className="text-sm">{t('profile.notificationsText')}</p>
            <ProfileLink to="/app/short-rent/profile/notifications">{t('profile.openNotifications')}</ProfileLink>
          </ProfileCard>
        )}
        {privacy && (
          <ProfileCard icon={ShieldCheck} title={t('teamView.privacy')}>
            <p className="text-sm">{t('profile.privacyText')}</p>
            <ProfileLink to="/app/account/settings?section=privacy">{t('profile.openPrivacy')}</ProfileLink>
          </ProfileCard>
        )}
      </div>
    </div>
  );
}
