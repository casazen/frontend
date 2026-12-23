import type { CalendarChange } from '@/types/calendar-changes.types';
import { changeGroupOf } from '../lib/calendar-change-words';

export interface ChannelAlert {
  kind: 'failed' | 'waiting';
  count: number;
  change: CalendarChange['kind'];
  propertyName: string;
  from?: string;
  to?: string;
}

// A change just sent is on its way for a few seconds: it becomes an alert only once the channel manager has missed an attempt.
const isLate = (change: CalendarChange) => changeGroupOf(change) === 'waiting' && !!change.nextAttemptAt;

export function channelAlertsOf(changes: readonly CalendarChange[], propertyName: (propertyId: string) => string): ChannelAlert[] {
  const alertOf = (kind: ChannelAlert['kind'], list: readonly CalendarChange[]): ChannelAlert[] => {
    const [first] = list;
    if (!first) return [];
    const property = first.properties.find((candidate) => candidate.state === (kind === 'failed' ? 'Failed' : 'Pending')) ?? first.properties[0];
    return [{
      kind,
      count: list.length,
      change: first.kind,
      propertyName: property ? propertyName(property.propertyId) : '',
      from: property?.from ?? first.from,
      to: property?.to ?? first.to,
    }];
  };
  return [...alertOf('failed', changes.filter((change) => changeGroupOf(change) === 'failed')), ...alertOf('waiting', changes.filter(isLate))];
}
