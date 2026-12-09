import { Building2, Calculator, ClipboardList, Home, ShieldCheck, Sun, type LucideIcon } from 'lucide-react';
import type { OrgRole } from '@/types/org-team.types';
import type { RentalArea } from './team-properties';

export const ROLE_ICONS: Record<OrgRole, LucideIcon> = {
  Owner: ShieldCheck,
  Admin: ShieldCheck,
  PropertyManager: Building2,
  Collaborator: ClipboardList,
  Accountant: Calculator,
};

export const AREA_ICONS: Record<RentalArea, LucideIcon> = { 'short-rent': Sun, 'long-rent': Home };
