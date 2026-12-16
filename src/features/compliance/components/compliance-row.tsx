import * as React from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { LightState } from '../lib/compliance-light';
import { ComplianceLight } from './compliance-light';

const OPEN =
  'group/open flex min-h-11 min-w-0 flex-col justify-center rounded-md text-left outline-hidden ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

/** At least 44 px high on every device, and a long label wraps instead of pushing the page sideways (the calm blocks' rule). */
export const ROW_BUTTON = 'h-auto min-h-11 whitespace-normal py-2 text-center leading-tight';

interface ComplianceRowProps {
  icon?: LucideIcon;
  media?: React.ReactNode;
  title: string;
  to?: string;
  sub?: string;
  detail?: string;
  /**
   * The traffic light of the row (NF-52): its pill, with the icon and the words of the light, and the reason in plain words under the title.
   * A row without one (the CIN page, the Alloggiati dashboard) has no light at all; `unknown` draws "Da verificare", never green.
   */
  light?: LightState;
  reason?: string;
  badge?: React.ReactNode;
  note?: React.ReactNode;
  action?: React.ReactNode;
  testId?: string;
  /** The `data-testid` of the title: of the link when there is one, of the plain text otherwise. */
  titleTestId?: string;
  urgent?: boolean;
}

/**
 * A row of the pages of the adempimenti (cockpit, CIN, Alloggiati Web): what it is about, where it is and what it lacks, one
 * state, and the one button that does what it asks. On a phone it is a single column with the button under the text.
 */
export function ComplianceRow({ icon: Icon, media, title, to, sub, detail, light, reason, badge, note, action, testId, titleTestId, urgent = false }: ComplianceRowProps) {
  const text = (
    <>
      <span className={cn('block break-words font-semibold', to && 'group-hover/open:underline')}>{title}</span>
      {sub ? <span className="block break-words text-sm text-foreground/70">{sub}</span> : null}
    </>
  );

  const lead = media ? (
    <span aria-hidden="true" className="flex size-9 items-center justify-center">
      {media}
    </span>
  ) : Icon ? (
    <span aria-hidden="true" className={cn('grid size-9 place-items-center', urgent ? 'text-danger-foreground' : 'text-foreground/70')}>
      <Icon className="size-[18px]" />
    </span>
  ) : null;

  return (
    <li
      data-testid={testId}
      className={cn(
        'grid min-w-0 gap-x-2 gap-y-1 px-2 py-2.5 sm:items-center sm:px-4',
        urgent && 'border-l-2 border-l-destructive',
        lead ? 'grid-cols-[2.25rem_minmax(0,1fr)] sm:grid-cols-[2.25rem_minmax(0,1fr)_auto]' : 'grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-4',
      )}
    >
      {lead}

      <div className="min-w-0 space-y-0.5">
        {to ? (
          <Link to={to} className={OPEN} data-testid={titleTestId}>
            {text}
          </Link>
        ) : (
          <div className="min-w-0" data-testid={titleTestId}>
            {text}
          </div>
        )}
        {reason ? (
          <p className="break-words text-sm text-foreground/80" data-testid="compliance-reason">
            {reason}
          </p>
        ) : null}
        {detail ? <p className="break-words text-sm text-foreground/70">{detail}</p> : null}
        {light || badge || note ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
            {light ? <ComplianceLight state={light} reason={reason} data-testid="compliance-light" /> : null}
            {badge}
            {note}
          </div>
        ) : null}
      </div>

      {action ? (
        <div className={cn('flex flex-wrap items-center gap-2 pt-1 sm:justify-end sm:pt-0', lead ? 'col-span-2 sm:col-span-1 sm:col-start-3' : 'col-start-1 sm:col-start-2')}>{action}</div>
      ) : null}
    </li>
  );
}
