import * as React from 'react';
import { Check } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { TILE_PRESS_FEEDBACK } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { ChoiceLookContext } from './choice-look';

export interface ChoiceCardProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'title' | 'className'> {
  type?: 'radio' | 'checkbox';
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: LucideIcon;
  media?: React.ReactNode;
  className?: string;
}

/**
 * A choice that takes space and says what it is: an icon, a title, a line of explanation (UI-07). Under it there is a real
 * `<input type="radio">` or `<input type="checkbox">`, only not drawn: the name, the value, the keyboard (arrows in a group
 * of radios, Space on a checkbox), the form and `react-hook-form` work as with any input; the card is its label.
 *
 * What is chosen shows in more than one way, so that it does not depend on seeing a color: a thick dark outline, a grey
 * background and a dark tick in the corner that is empty when not chosen (the ink of the text, not the accent of the area: a
 * choice reads the same in every area, as in the flows the product takes after; the accent stays for the buttons). The tile
 * sinks a little under the finger. The one with the keyboard focus has its own outline.
 *
 * Put them in a `ChoiceGroup`, which is the `fieldset` and names the question.
 */
export const ChoiceCard = React.forwardRef<HTMLInputElement, ChoiceCardProps>(function ChoiceCard(
  { type = 'radio', title, description, icon: Icon, media, className, ...input },
  ref,
) {
  const look = React.useContext(ChoiceLookContext);
  if (look !== 'tile') {
    return (
      <label
        className={cn(
          'relative flex min-h-11 min-w-0 cursor-pointer items-start gap-3 rounded-lg border border-border-strong bg-card px-3.5 py-3 text-left hover:bg-surface-2',
          'has-checked:border-(--ink-800) has-checked:bg-surface-2 has-checked:shadow-[inset_0_0_0_1px_var(--ink-800)]',
          'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
          'has-disabled:cursor-not-allowed has-disabled:opacity-60',
          className,
        )}
      >
        <input ref={ref} type={type} className="mt-0.5 size-4.5 shrink-0 accent-(--ink-800) outline-none" {...input} />
        <span className="flex min-w-0 flex-col gap-0.5">
          {Icon && look === 'row' ? <Icon aria-hidden="true" className="size-4.5 text-foreground/70" strokeWidth={1.75} /> : null}
          <span className="wrap-break-word text-sm font-bold leading-normal text-foreground/85">{title}</span>
          {description ? <span className="wrap-break-word text-[13px] leading-normal text-muted-foreground">{description}</span> : null}
        </span>
      </label>
    );
  }
  return (
    <label
      className={cn(
        'cz-choice relative flex min-h-11 min-w-0 cursor-pointer flex-col gap-2 rounded-lg border bg-card p-4 pr-11 text-left transition-[background-color,box-shadow,scale] duration-150 hover:bg-muted/40',
        TILE_PRESS_FEEDBACK,
        'has-checked:bg-muted/60 has-checked:ring-2 has-checked:ring-foreground',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
        'has-disabled:cursor-not-allowed has-disabled:opacity-60 has-disabled:hover:bg-background',
        className,
      )}
    >
      <input ref={ref} type={type} className="peer sr-only" {...input} />
      {media ? (
        <span aria-hidden="true" className="block overflow-hidden rounded-lg">
          {media}
        </span>
      ) : Icon ? (
        <span
          aria-hidden="true"
          className="cz-choice-icon grid h-10 w-10 place-items-center rounded-lg bg-muted text-foreground/70 transition-colors peer-checked:bg-foreground peer-checked:text-background"
        >
          <Icon className="h-5 w-5" />
        </span>
      ) : null}
      <span className="break-words font-semibold leading-snug">{title}</span>
      {description ? <span className="break-words text-sm text-foreground/70">{description}</span> : null}
      <span
        aria-hidden="true"
        className={cn(
          'absolute right-3 top-3 grid h-6 w-6 place-items-center text-transparent ring-2 ring-inset ring-muted-foreground transition-colors',
          'peer-checked:bg-foreground peer-checked:text-background peer-checked:ring-foreground',
          type === 'radio' ? 'rounded-full' : 'rounded-md',
        )}
      >
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
      </span>
    </label>
  );
});

export interface ChoiceGroupProps {
  legend: React.ReactNode;
  legendVisible?: boolean;
  minCardWidth?: number;
  /** Two choices on a line of a phone, where the flow draws them as rows: they show their icon and not the radio. */
  phoneColumns?: 2;
  children: React.ReactNode;
  className?: string;
}

export function ChoiceGroup({ legend, legendVisible = false, minCardWidth = 11, phoneColumns, children, className }: ChoiceGroupProps) {
  const look = React.useContext(ChoiceLookContext);
  const row = look === 'row';
  return (
    <fieldset className={cn('m-0 min-w-0 border-0 p-0', className)}>
      <legend className={row ? 'mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground' : legendVisible ? 'mb-2 text-sm font-medium' : 'sr-only'}>{legend}</legend>
      <div
        className={cn(
          look === 'tile' ? 'gap-3' : 'gap-2',
          look === 'list' ? 'grid' : 'grid [grid-template-columns:repeat(auto-fit,minmax(min(100%,var(--choice-min)),1fr))]',
          row && phoneColumns && 'max-md:grid-cols-2! max-md:[&_input]:absolute max-md:[&_input]:opacity-0',
        )}
        style={{ '--choice-min': `${minCardWidth}rem` } as React.CSSProperties}
      >
        {children}
      </div>
    </fieldset>
  );
}
