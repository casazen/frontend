import { useTranslation } from 'react-i18next';
import type { OrgRole } from '@/types/org-team.types';
import { orgRoleLabel } from '../account/account-roles';
import { ROLE_ICONS } from './team-icons';

export function RoleName({ role }: { role: OrgRole }) {
  const { t } = useTranslation();
  const Icon = ROLE_ICONS[role];
  return (
    <span className="inline-flex items-start gap-2 break-words">
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/60" />
      {orgRoleLabel(role, t)}
    </span>
  );
}
