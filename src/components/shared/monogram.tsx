import { initialsOf, monogramTone } from '@/lib/monogram';
import { cn } from '@/lib/utils';

/** The initials of a company or of a person with no logo or photo of their own, in a colour of their own. Decorative: the name is written next to it. */
export function Monogram({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('flex size-12 shrink-0 select-none items-center justify-center rounded-2xl text-sm font-semibold', monogramTone(name), className)} data-monogram="">
      {initialsOf(name)}
    </span>
  );
}
