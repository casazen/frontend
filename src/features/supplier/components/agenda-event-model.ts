import type { TFunction } from 'i18next';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, DoorOpen, Lock, Plane, Wrench, type LucideIcon } from 'lucide-react';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import type { ServiceRequestStatus } from '@/types/service-request';
import { useSupplierPortal } from '../delegation/supplier-portal-context';
import { REQUEST_DRAWER_KIND, phaseOf, type RequestPhase } from '../requests/request-model';
import type { DayEvent, DayEventKind } from '../lib/supplier-agenda';

// Each kind of entry has its icon, its color and its name, so that none is told apart by color alone.
export const KINDS: Record<DayEventKind, { icon: LucideIcon; labelKey: string; tone: string }> = {
  guestOrder: { icon: Wrench, labelKey: 'supplier.eventGuestOrder', tone: 'bg-primary-soft text-primary-text' },
  request: { icon: Wrench, labelKey: 'supplier.eventRequest', tone: 'bg-primary-soft text-primary-text' },
  calendar: { icon: CalendarClock, labelKey: 'supplier.eventFromCalendar', tone: 'bg-muted text-foreground' },
  block: { icon: Lock, labelKey: 'supplier.eventBlock', tone: 'bg-muted text-foreground' },
  extra: { icon: DoorOpen, labelKey: 'supplier.eventExtraOpening', tone: 'bg-success-soft text-success-foreground' },
  timeOff: { icon: Plane, labelKey: 'supplier.eventTimeOff', tone: 'bg-info-soft text-info-foreground' },
};

const TIME_OFF_REASONS = ['Vacation', 'Holiday', 'Illness', 'Other'];

export function eventTitle(event: DayEvent, t: TFunction): string {
  if (event.kind === 'request') return event.serviceName?.trim() || getServiceCategoryLabel(event.label, t);
  if (event.label) return event.label;
  if (event.kind === 'timeOff' && event.reason && TIME_OFF_REASONS.includes(event.reason)) {
    return t(`supplier.agenda.reasons.${event.reason}`);
  }
  return t(KINDS[event.kind].labelKey);
}

export function eventSubtitle(event: DayEvent, t: TFunction): string {
  const kind = t(KINDS[event.kind].labelKey);
  if (event.kind !== 'request') return kind;
  return [kind, event.clientLabel?.trim(), event.comune?.trim(), event.fromShowcase ? t('supplier.agenda.fromShowcase') : null]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Where an entry of the agenda leads: the page of its request or of its guest order. With the portal of the mockup (board 61) a request opens
 * in the drawer, the agenda staying where it is; the agency working on the supplier's behalf keeps the page, whose address it owns.
 */
export function useAgendaEventTarget(event: DayEvent): { href: string | null; open?: () => void } {
  const { paths, delegation } = useSupplierPortal();
  const { flags } = useFeatureFlags();
  const drawer = useDetailDrawer();
  const navigate = useNavigate();
  const href = event.guestOrderId ? (delegation ? null : paths.guestOrder(event.guestOrderId)) : event.requestId ? paths.request(event.requestId) : null;
  const requestId = event.requestId;
  if (!href || !requestId || event.guestOrderId || delegation || !flags.supplierPortalLayout) return { href };
  return { href, open: () => { if (!drawer.open(REQUEST_DRAWER_KIND, requestId)) navigate(href); } };
}


export type GridKind = 'job' | 'request' | 'guestOrder' | 'calendar' | 'conflict' | 'closed';

/** The kinds of the legend, each with a colour and a mark of its own, so that none is told apart by colour alone. */
export const GRID_KINDS: Record<GridKind, { labelKey: string; tone: string }> = {
  job: { labelKey: 'supplier.agenda.grid.kinds.job', tone: 'border-primary bg-primary-soft text-primary-text' },
  request: { labelKey: 'supplier.agenda.grid.kinds.request', tone: 'border-dashed border-warning-border bg-warning-soft text-warning-foreground' },
  guestOrder: { labelKey: 'supplier.agenda.grid.kinds.guestOrder', tone: 'border-info-border bg-info-soft text-info-foreground' },
  calendar: { labelKey: 'supplier.agenda.grid.kinds.calendar', tone: 'border-border bg-muted text-foreground' },
  conflict: { labelKey: 'supplier.agenda.grid.kinds.conflict', tone: 'border-danger-border bg-danger-soft text-danger-foreground' },
  closed: { labelKey: 'supplier.agenda.grid.kinds.closed', tone: 'border-border bg-muted/60 text-foreground/70' },
};

const REQUEST_PHASES: ReadonlySet<RequestPhase> = new Set(['toAnswer', 'backupWaiting', 'backupActive', 'proposalPending', 'quotePending']);

export function gridKindOf(event: DayEvent): GridKind {
  if (event.conflict) return 'conflict';
  if (event.kind === 'guestOrder') return 'guestOrder';
  if (event.kind === 'calendar' || event.kind === 'block' || event.kind === 'extra') return 'calendar';
  if (event.kind === 'timeOff') return 'closed';
  const phase = event.status ? phaseOf({ status: event.status as ServiceRequestStatus }) : 'unknown';
  return REQUEST_PHASES.has(phase) ? 'request' : 'job';
}

/** The hour an entry starts at (`09:30–11:00` → 9), or `null` for an entry of the whole day. */
export function startHourOf(event: DayEvent): number | null {
  const match = event.timeRange ? /^(\d{2}):(\d{2})/.exec(event.timeRange) : null;
  return match ? Number(match[1]) : null;
}
