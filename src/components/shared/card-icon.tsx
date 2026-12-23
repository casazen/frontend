import type { LucideIcon } from 'lucide-react';

export function CardIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-text">
      <Icon className="size-4" />
    </span>
  );
}
