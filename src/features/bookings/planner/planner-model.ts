import type { HostCalendarGroup, HostCalendarItem, HostCalendarProperty } from '@/types/host-calendar.types';
import type { DaySpan, TimelineRow } from '../lib/host-timeline';

export type PlannerDensity = 'comfortable' | 'compact';
export type PlannerQuick = 'arrivals' | 'departures';

export function quickOf(value: string | null): PlannerQuick | null {
  return value === 'arrivals' || value === 'departures' ? value : null;
}

/**
 * Arrival in the afternoon and departure in the morning: a bar starts in the middle of its first day and ends in the middle of the
 * day after its last night, so a turnover shows the gap where the cleaning goes. A stay cut by the window keeps its edge on the border.
 */
export function halfDayPlacement(span: DaySpan, days: number): { left: number; width: number } {
  const left = span.index + (span.clippedStart ? 0 : 0.5);
  const right = Math.min(days, span.index + span.length + (span.clippedEnd ? 0 : 0.5));
  return { left, width: Math.max(0.5, right - left) };
}

export interface PlannerSection {
  group: HostCalendarGroup | null;
  rows: TimelineRow[];
  currencies: string[];
}

/** Groups in their order, then the properties without a group; a group with no property in the window is not drawn. */
export function plannerSections(rows: readonly TimelineRow[], groups: readonly HostCalendarGroup[]): PlannerSection[] {
  const sorted = [...groups].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  const sections: PlannerSection[] = sorted.map((group) => ({ group, rows: rows.filter((row) => row.property.groupId === group.id), currencies: [] }));
  const known = new Set(sorted.map((group) => group.id));
  const loose = rows.filter((row) => !row.property.groupId || !known.has(row.property.groupId));
  if (loose.length > 0) sections.push({ group: null, rows: loose, currencies: [] });
  return sections
    .filter((section) => section.rows.length > 0)
    .map((section) => ({ ...section, currencies: [...new Set(section.rows.map((row) => row.property.currency).filter((value): value is string => !!value))] }));
}

/** The bookings as the planner draws them: by section, then by unit, then by arrival; a collapsed group shows none. */
export function plannerBookingOrder(rows: readonly TimelineRow[], groups: readonly HostCalendarGroup[], collapsed: ReadonlySet<string>): string[] {
  return plannerSections(rows, groups)
    .filter((section) => !section.group || !collapsed.has(section.group.id))
    .flatMap((section) => section.rows)
    .flatMap((row) => row.bars.filter((bar) => bar.item.type === 'Booking').sort((a, b) => a.item.from.localeCompare(b.item.from) || a.lane - b.lane))
    .map((bar) => bar.item.id);
}

export function plannerNameOf(property: HostCalendarProperty): string {
  return property.plannerName?.trim() || property.name;
}

export function quickCounts(items: readonly HostCalendarItem[], today: string): Record<PlannerQuick, number> {
  const bookings = items.filter((item) => item.type === 'Booking');
  return {
    arrivals: bookings.filter((item) => item.from === today).length,
    departures: bookings.filter((item) => item.to === today).length,
  };
}

export function matchesQuick(item: HostCalendarItem, quick: PlannerQuick | null, today: string): boolean {
  if (!quick) return true;
  if (item.type !== 'Booking') return false;
  return quick === 'arrivals' ? item.from === today : item.to === today;
}

export interface PlannerView {
  density: PlannerDensity;
  groups: readonly HostCalendarGroup[];
  collapsed: ReadonlySet<string>;
  onToggleGroup: (groupId: string) => void;
  quick: PlannerQuick | null;
  today: string;
  /** Present with `plannerDragMove` on a wide screen: a bar it accepts can be dropped on another unit, which asks for confirmation. */
  move?: PlannerMove;
}

export interface PlannerMove {
  canDrag: (item: HostCalendarItem) => boolean;
  onDrop: (item: HostCalendarItem, propertyId: string) => void;
}
