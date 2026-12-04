import { Building2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { OrgRole } from '@/types/org-team.types';
import { orgRoleLabel } from '../account/account-roles';
import { AREA_ICONS, ROLE_ICONS } from './team-icons';
import { areaName } from './team-labels';
import type { RentalArea } from './team-properties';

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

export function AreaNames({ areas }: { areas: readonly string[] }) {
  const { t } = useTranslation();
  if (areas.length === 0) return <span className="block break-words">{t('team.list.noAreas')}</span>;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {areas.map((area) => {
        const Icon = AREA_ICONS[area as RentalArea] ?? Building2;
        return (
          <span key={area} className="inline-flex items-center gap-1.5">
            <Icon aria-hidden="true" className="size-4 shrink-0 text-foreground/60" />
            {areaName(area, t)}
          </span>
        );
      })}
    </span>
  );
}
