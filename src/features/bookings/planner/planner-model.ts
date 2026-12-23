import type { TFunction } from 'i18next';
import type { HostCalendarGroup, HostCalendarItem, HostCalendarItemChannel, HostCalendarProperty, HostCalendarStayItem } from '@/types/host-calendar.types';
import type { DaySpan, TimelineRow } from '../lib/host-timeline';

export type PlannerDensity = 'comfortable' | 'compact';
export type PlannerQuick = 'arrivals' | 'departures';

export function quickOf(value: string | null): PlannerQuick | null {
  return value === 'arrivals' || value === 'departures' ? value : null;
}

const ARRIVAL_POINT = 0.58;
const DEPARTURE_POINT = 0.42;

/**
 * Arrival in the afternoon and departure in the morning: a bar starts just after the middle of its first day and ends just before the
 * middle of the day after its last night, so a turnover shows the gap where the cleaning goes. A stay cut by the window keeps its edge
 * on the border.
 */
export function halfDayPlacement(span: DaySpan, days: number): { left: number; width: number } {
  const left = span.index + (span.clippedStart ? 0 : ARRIVAL_POINT);
  const right = Math.min(days, span.index + span.length + (span.clippedEnd ? 0 : DEPARTURE_POINT));
  return { left, width: Math.max(0.42, right - left) };
}

export interface PlannerSection {
  group: HostCalendarGroup | null;
  rows: TimelineRow[];
  currencies: string[];
  /** The city the units of the group share, or their country when the cities differ. */
  place: string;
}

const distinct = (values: readonly (string | null | undefined)[]): string[] => [...new Set(values.filter((value): value is string => !!value))];
const onlyOne = (values: readonly string[]): string => (values.length === 1 ? values[0] : '');

function placeOf(rows: readonly TimelineRow[], language: string): string {
  const city = onlyOne(distinct(rows.map((row) => row.property.city)));
  if (city) return city;
  const country = onlyOne(distinct(rows.map((row) => row.property.country?.toUpperCase())));
  return /^[A-Z]{2}$/.test(country) ? new Intl.DisplayNames([language], { type: 'region' }).of(country) ?? '' : '';
}

/** Groups in their order, then the properties without a group; a group with no property in the window is not drawn. */
export function plannerSections(rows: readonly TimelineRow[], groups: readonly HostCalendarGroup[], language = 'it'): PlannerSection[] {
  const sorted = [...groups].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  const sections: PlannerSection[] = sorted.map((group) => ({ group, rows: rows.filter((row) => row.property.groupId === group.id), currencies: [], place: '' }));
  const known = new Set(sorted.map((group) => group.id));
  const loose = rows.filter((row) => !row.property.groupId || !known.has(row.property.groupId));
  if (loose.length > 0) sections.push({ group: null, rows: loose, currencies: [], place: '' });
  return sections
    .filter((section) => section.rows.length > 0)
    .map((section) => ({ ...section, currencies: distinct(section.rows.map((row) => row.property.currency)), place: placeOf(section.rows, language) }));
}

/** The bookings as the planner draws them: by section, then by unit, then by arrival; a collapsed group shows none. */
export function plannerBookingOrder(rows: readonly TimelineRow[], groups: readonly HostCalendarGroup[], collapsed: ReadonlySet<string>): string[] {
  return plannerSections(rows, groups)
    .filter((section) => !section.group || !collapsed.has(section.group.id))
    .flatMap((section) => section.rows)
    .flatMap((row) => row.bars.filter((bar) => bar.item.type === 'Booking').sort((a, b) => a.item.from.localeCompare(b.item.from) || a.lane - b.lane))
    .map((bar) => bar.item.id);
}

const CHANNEL_CODES: Partial<Record<HostCalendarItemChannel, string>> = {
  Airbnb: 'Ab', BookingCom: 'Bk', Vrbo: 'Vr', Expedia: 'Ex', TripAdvisor: 'Ta', Agoda: 'Ag', Direct: 'CZ', Manual: 'Ma', Other: 'Al',
};

export function channelCode(channel: HostCalendarItemChannel | null | undefined): string {
  return channel ? (CHANNEL_CODES[channel] ?? 'Al') : '';
}

/** What a bar is called on the planner: the guest, the note of a block, whose stay it is and the calendar a block comes from. */
export function plannerBarTitle(item: HostCalendarStayItem, title: string, t: TFunction): string {
  if (item.type === 'Ical') return t('planner.bar.ical', { source: title });
  const note = item.type === 'Block' ? item.note?.trim() : '';
  if (item.type === 'Block' && item.reason === 'Owner') return note ? t('planner.bar.ownerNote', { note }) : t('planner.bar.owner');
  return note || title;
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
  phone?: boolean;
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
