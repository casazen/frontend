import type { ReactNode } from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CardIcon } from '@/components/shared/card-icon';
import { SettingsCard } from '@/components/shared/settings-card';

export function ProfileCard({ icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return <SettingsCard title={<span className="flex items-center gap-3"><CardIcon icon={icon} />{title}</span>}>{children}</SettingsCard>;
}

export function ProfileLink({ to, state, children }: { to: string; state?: unknown; children: ReactNode }) {
  return (
    <Link to={to} state={state} className="inline-flex items-center gap-1 rounded-sm text-sm font-semibold text-primary-text underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11">
      {children}<ChevronRight aria-hidden="true" className="size-4" />
    </Link>
  );
}
