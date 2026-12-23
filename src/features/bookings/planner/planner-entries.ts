import type { TFunction } from 'i18next';
import { getServiceRequestStatusLabel } from '@/lib/i18n-labels';
import { addDays, formatRomeDateTime } from '@/lib/stay-dates';
import type { HostCalendarItem, HostCalendarProperty, HostCalendarResponse } from '@/types/host-calendar.types';
import type { CalendarActivity } from '../use-calendar-activities';
import { calendarKindInfo, type CalendarKind } from '../lib/calendar-kinds';
import { clockOf } from '../lib/clock-of';
import { buildTimelineRows, daysBetween, serviceItemTitle, stayItemTitle } from '../lib/host-timeline';
import { plannerBarTitle, plannerNameOf } from './planner-model';

export type PlannerEntryTarget = { type: 'item'; item: HostCalendarItem } | { type: 'activity'; activity: CalendarActivity };

export interface PlannerEntry {
  key: string;
  kind: CalendarKind;
  title: string;
  code: string;
  propertyName: string;
  detail: string;
  time: string | null;
  arrival: boolean;
  target: PlannerEntryTarget;
}

interface EntriesInput {
  calendar: HostCalendarResponse;
  from: string;
  to: string;
  today: string;
  activities: readonly CalendarActivity[];
  drawnServices: ReadonlySet<string>;
  language: string;
}

export function plannerEntriesByDay({ calendar, from, to, today, activities, drawnServices, language }: EntriesInput, t: TFunction): Map<string, PlannerEntry[]> {
  const byDay = new Map<string, PlannerEntry[]>();
  const add = (day: string, entry: PlannerEntry) => {
    const list = byDay.get(day);
    if (list) list.push(entry);
    else byDay.set(day, [entry]);
  };
  const properties = new Map(calendar.properties.map((property) => [property.id, property]));
  const place = (property: HostCalendarProperty | undefined, fallback = '') => ({ code: property?.shortCode?.trim() ?? '', propertyName: property ? plannerNameOf(property) : fallback });

  for (const row of buildTimelineRows(calendar, from, daysBetween(from, to) + 1, today)) {
    for (const { item, kind: stayKind, conflict, span } of row.bars) {
      const kind = conflict ? 'conflict' : stayKind;
      const arrivalTime = item.type === 'Booking' ? clockOf(item.expectedArrivalTime) : '';
      for (let offset = 0; offset < span.length; offset += 1) {
        const day = addDays(from, span.index + offset);
        const arrival = item.type === 'Booking' && day === item.from;
        add(day, {
          key: `${item.id}|${day}`,
          kind,
          title: plannerBarTitle(item, stayItemTitle(item, t), t),
          ...place(row.property),
          detail: t(calendarKindInfo(kind).labelKey),
          time: arrival && arrivalTime ? arrivalTime : null,
          arrival,
          target: { type: 'item', item },
        });
      }
    }
  }
  for (const item of calendar.items) {
    if (item.type !== 'Service' || drawnServices.has(item.id) || item.from < from || item.from > to) continue;
    add(item.from, {
      key: item.id,
      kind: 'service',
      title: serviceItemTitle(item, t),
      ...place(properties.get(item.propertyId)),
      detail: [item.supplierName, getServiceRequestStatusLabel(item.serviceStatus ?? '', t)].filter(Boolean).join(' · '),
      time: item.startAt ? formatRomeDateTime(item.startAt, language, { hour: '2-digit', minute: '2-digit' }) : null,
      arrival: false,
      target: { type: 'item', item },
    });
  }
  for (const activity of activities) {
    if (activity.date < from || activity.date > to) continue;
    add(activity.date, {
      key: activity.id,
      kind: 'service',
      title: activity.kind === 'cleaning' || activity.kind === 'maintenance' ? t(`calendarAgenda.${activity.kind}`) : activity.title,
      ...place(properties.get(activity.propertyId), activity.propertyName),
      detail: [activity.supplierName, activity.status].filter(Boolean).join(' · '),
      time: activity.startTime,
      arrival: false,
      target: { type: 'activity', activity },
    });
  }
  for (const list of byDay.values()) list.sort((a, b) => (a.kind === 'service' ? 1 : 0) - (b.kind === 'service' ? 1 : 0));
  return byDay;
}

export function byClock(entries: readonly PlannerEntry[]): PlannerEntry[] {
  return [...entries].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
}
