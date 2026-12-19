import { createElement } from 'react';
import { Link } from 'react-router-dom';
import '../requests/supplier-request-drawer';
import { useTranslation } from 'react-i18next';
import { AlertCircle, AlertTriangle, Ban, CheckCircle2, Moon, Plane, type LucideIcon } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { categoryIcon } from '@/features/marketplace/lib/category-icons';
import { cn } from '@/lib/utils';
import type { ServiceRequestStatus } from '@/types/service-request';
import type { SupplierConflictSeverity } from '@/types/supplier';
import { DAY_STATE_LABEL_KEYS, type DayEvent, type DayState } from '../lib/supplier-agenda';
import { KINDS, eventSubtitle, eventTitle, useAgendaEventTarget } from './agenda-event-model';

const ROW_ICON = 'size-4';
const STACK_ICON = 'size-3.5 shrink-0';

function ConflictPill({ severity }: { severity: SupplierConflictSeverity }) {
  const { t } = useTranslation();
  const danger = severity === 'danger';
  const Icon = danger ? AlertCircle : AlertTriangle;
  return (
    <span
      data-testid="availability-event-conflict"
      data-severity={severity}
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset',
        danger ? 'bg-danger-soft text-danger-foreground ring-danger-border' : 'bg-warning-soft text-warning-foreground ring-warning-border',
      )}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {t(danger ? 'supplier.agenda.conflicts.danger' : 'supplier.agenda.conflicts.warning')}
    </span>
  );
}

interface AgendaEventItemProps {
  event: DayEvent;
  layout: 'row' | 'stack';
}

export function AgendaEventItem({ event, layout }: AgendaEventItemProps) {
  const { t } = useTranslation();
  const { href: target, open } = useAgendaEventTarget(event);
  const meta = KINDS[event.kind];
  // The label of a request is its category code; the subtitle still names the kind.
  const icon = event.kind === 'request' ? categoryIcon(event.label) : meta.icon;
  const time = event.timeRange ?? t('supplier.allDay');

  const body =
    layout === 'row' ? (
      <>
        <span aria-hidden="true" className={cn('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full', meta.tone)}>
          {createElement(icon, { className: ROW_ICON })}
        </span>
        <span className="min-w-0">
          <span className="block break-words font-medium first-letter:uppercase">{eventTitle(event, t)}</span>
          <span className="block break-words text-sm text-foreground/70 first-letter:uppercase">{eventSubtitle(event, t)}</span>
        </span>
      </>
    ) : (
      <span className="min-w-0">
        <span className="block break-words text-sm font-medium first-letter:uppercase">{eventTitle(event, t)}</span>
        <span className="mt-0.5 flex items-center gap-1 text-xs text-foreground/70">
          {createElement(icon, { 'aria-hidden': true, className: STACK_ICON })}
          <span className="min-w-0 break-words first-letter:uppercase">{eventSubtitle(event, t)}</span>
        </span>
      </span>
    );
  const content = open ? (
    <button
      type="button"
      onClick={open}
      className="flex min-h-11 min-w-0 items-start gap-2 rounded-md py-1 text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {body}
    </button>
  ) : target ? (
    <Link
      to={target}
      className="flex min-h-11 min-w-0 items-start gap-2 rounded-md py-1 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {body}
    </Link>
  ) : (
    <div className="flex min-w-0 items-start gap-2 py-1">{body}</div>
  );
  const status =
    event.kind === 'request' && event.status ? (
      <StatusBadge kind="request" status={event.status as ServiceRequestStatus} perspective="supplier" />
    ) : null;
  const flags =
    status || event.conflict ? (
      <div className="flex flex-wrap items-center gap-2">
        {event.conflict ? <ConflictPill severity={event.conflict} /> : null}
        {status}
      </div>
    ) : null;
  const timeClass = 'font-semibold tabular-nums text-foreground/70 first-letter:uppercase';

  if (layout === 'row') {
    return (
      <li
        data-testid={`availability-event-${event.kind}`}
        className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 py-2 sm:grid-cols-[6.5rem_minmax(0,1fr)_auto] sm:items-center"
      >
        <p className={cn('pt-2 text-sm', timeClass)}>{time}</p>
        {content}
        {flags ? <div className="col-start-2 sm:col-start-3">{flags}</div> : null}
      </li>
    );
  }
  return (
    <li data-testid={`availability-event-${event.kind}`} className="space-y-0.5 py-2">
      <p className={cn('text-xs', timeClass)}>{time}</p>
      {content}
      {flags}
    </li>
  );
}

const STATES: Record<DayState, { icon: LucideIcon; tone: string }> = {
  open: { icon: CheckCircle2, tone: 'text-success-foreground' },
  rest: { icon: Moon, tone: 'text-foreground/70' },
  closed: { icon: Ban, tone: 'text-foreground/70' },
  closedByCalendar: { icon: Ban, tone: 'text-foreground/70' },
  timeOff: { icon: Plane, tone: 'text-foreground/70' },
};

export function DayStateLabel({ state }: { state: DayState }) {
  const { t } = useTranslation();
  const { icon: Icon, tone } = STATES[state];
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5 font-semibold', tone)} data-day-state={state}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 break-words">{t(DAY_STATE_LABEL_KEYS[state])}</span>
    </span>
  );
}

export function PendingDayBadge({ date }: { date: string }) {
  const { t } = useTranslation();
  return (
    <span
      data-testid={`availability-pending-${date}`}
      className="inline-flex items-center rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning-foreground ring-1 ring-inset ring-warning-border"
    >
      {t('supplier.freeEventPendingBadge')}
    </span>
  );
}
