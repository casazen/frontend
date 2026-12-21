import { UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { useStaffAccess } from './use-staff-access';
import { UserManagementTable } from './components/user-management-table';

export function AdminUsersPage() {
  const { t } = useTranslation();
  const user = useCommercialProfile();
  const canManage = useStaffAccess()('/app/admin/workspaces');

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin.users.title')}
        description={t('admin.users.description')}
        primary={canManage ? { label: t('admin.staffInvite.inviteUser'), icon: UserPlus, to: '/app/admin/suppliers/invite?type=host' } : undefined}
        mobilePrimary="none"
      />
      <UserManagementTable viewerId={user?.id} canManage={canManage} />
    </div>
  );
}
