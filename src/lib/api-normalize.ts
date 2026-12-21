import { DIRECTORY_ROLES } from '@/types/users.types';
import type { UserSummary } from '@/types';

export function normalizeUserSummary(raw: Record<string, unknown>): UserSummary {
  const roles = raw.directoryRoles ?? raw.DirectoryRoles;
  return {
    directoryRoles: Array.isArray(roles) ? DIRECTORY_ROLES.filter((role) => roles.includes(role)) : undefined,
    id: String(raw.id ?? raw.Id ?? ''),
    email: String(raw.email ?? raw.Email ?? ''),
    firstName: String(raw.firstName ?? raw.FirstName ?? ''),
    lastName: String(raw.lastName ?? raw.LastName ?? ''),
    role: (raw.role ?? raw.Role ?? 'Guest') as UserSummary['role'],
    rentalType: (raw.rentalType ?? raw.RentalType ?? null) as UserSummary['rentalType'],
    isActive: Boolean(raw.isActive ?? raw.IsActive ?? true),
    createdAt: String(raw.createdAt ?? raw.CreatedAt ?? ''),
    orgId: (raw.orgId ?? raw.OrgId ?? null) as string | null,
    orgName: (raw.orgName ?? raw.OrgName ?? null) as string | null,
    planTier: (raw.planTier ?? raw.PlanTier ?? null) as UserSummary['planTier'],
  };
}
