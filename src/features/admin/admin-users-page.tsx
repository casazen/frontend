import { UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { UserManagementTable } from './components/user-management-table';

export function AdminUsersPage() {
  const { t } = useTranslation();
  const user = useCommercialProfile();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin.users.title')}
        description={t('admin.users.description')}
        primary={{ label: t('admin.staffInvite.inviteUser'), icon: UserPlus, to: '/app/admin/suppliers/invite?type=host' }}
        mobilePrimary="none"
      />
      <UserManagementTable viewerId={user?.id} />
    </div>
  );
}
