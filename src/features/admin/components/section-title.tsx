import type { LucideIcon } from 'lucide-react';

/** The title of a card of the staff boards with its icon tile, which a phone does without. */
export function SectionTitle({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span aria-hidden="true" className="cz-icon-tile bg-primary-soft text-primary-text [--cz-icon-size:1rem] [--cz-icon-tile-size:2rem] max-md:hidden"><Icon /></span>
      {children}
    </span>
  );
}
