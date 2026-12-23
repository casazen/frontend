import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { addDays, formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { useStayAvailability } from '@/queries/use-bookings';
import { useCalendarChanges } from '@/queries/use-calendar-changes';
import { propertyTabPath } from '@/features/properties/properties-paths';
import type { StayAvailabilityConflict } from '@/types';
import type { CalendarDayInfo } from '@/types/calendar-days.types';
import { propertyLineOf } from '../lib/calendar-change-words';

interface Props {
  propertyId: string;
  date: string;
  currentBlock?: string;
  info?: CalendarDayInfo;
  mirrored?: boolean;
}

function Conflict({ item, propertyId, currentBlock, date }: Props & { item: StayAvailabilityConflict }) {
  const { t } = useTranslation();
  const target = item.type === 'booking' ? '/app/short-rent/bookings/' + encodeURIComponent(item.id)
    : item.type === 'channelManager' ? '/app/short-rent/integrations/channel-manager'
      : item.type === 'ical' ? propertyTabPath(propertyId, 'ical')
        : '/app/short-rent/bookings/calendar?' + new URLSearchParams({ propertyId, from: date, view: 'timeline', focus: item.id });
  return (
    <li className="flex items-center justify-between gap-3 border-t py-2">
      <span className="min-w-0 break-words">
        <strong>{t(`nightCheck.${item.type}`)}</strong>
        {item.title && <span className="block text-xs">{item.title}</span>}
        <span className="block text-xs text-muted-foreground">{t(`nightCheck.${item.type}Hint`)}</span>
      </span>
      {item.id !== currentBlock && <Link to={target} className="inline-flex min-h-11 shrink-0 items-center font-medium text-primary">
        {t(`nightCheck.${item.type}Link`)}<ChevronRight className="size-4" aria-hidden="true" />
      </Link>}
    </li>
  );
}

function LastChanges({ propertyId, date }: Props) {
  const { t, i18n } = useTranslation();
  const list = useCalendarChanges();
  const seen = new Set<string>();
  const items = [...(list.data ?? [])].sort((a, b) => Date.parse(b.requestedAt) - Date.parse(a.requestedAt))
    .flatMap(change => {
      const property = change.properties.find(p => p.propertyId === propertyId);
      const from = property?.from ?? change.from;
      const to = property?.to ?? change.to;
      if (!property || !from || !to || date < from || date > to || seen.has(change.kind)) return [];
      seen.add(change.kind);
      const status = propertyLineOf({change, property, read:'ok', watchOver:list.watchOver, mayRetry:false});
      return [{ change, status, from, to }];
    });
  if (list.isLoading) return <p>{t('nightCheck.loading')}</p>;
  if (list.isError) return <p>{t('booking.calendar.change.result.unreadable')}</p>;
  if (!items.length) return null;
  return (
    <div className="space-y-2 border-t pt-3" data-testid="night-changes">
      <h4 className="font-semibold">{t('nightCheck.sends')}</h4>
      {items.map(({change, status, from, to}) => (
        <div key={change.id} className="text-xs">
          <strong>{t(`nightCheck.${change.kind}`)}</strong> · {formatRomeDateTime(change.requestedAt,i18n.language)}
          {from !== to && <span className="block">{formatStayDate(from,i18n.language)} – {formatStayDate(to,i18n.language)}</span>}
          <p>{t(`booking.calendar.change.result.${status.kind}`)}</p>
          {status.reasonKey && <p>{t(status.reasonKey)}</p>}
        </div>
      ))}
      <button type="button" className="min-h-11 font-medium underline" onClick={() => list.checkAgain()}>
        {t('booking.calendar.change.result.checkAgain')}
      </button>
    </div>
  );
}

function NightResult(props: Props) {
  const { propertyId, date, info, mirrored } = props;
  const { t } = useTranslation();
  const connector = useFeatureFlags().flags.octorateConnector;
  const query = useStayAvailability({propertyId, from: date, to: addDays(date, 1)});
  const data = query.data;
  const incomplete = !data || query.isError || data.state === 'invalid' || data.channelManagerChecked === false ||
    (mirrored && data.channelManagerChecked !== true) || (data.state !== 'ok' && data.state !== 'belowMinimum' && !data.conflicts.length);
  const restrictions = info?.closedToSale || info?.closedToArrival || info?.closedToDeparture || info?.taken || (info?.minNights ?? 1) > 1;
  return (
    <div className="space-y-2 pb-2" data-testid="night-result">
      {query.isFetching ? <p role="status">{t('nightCheck.loading')}</p> : <>
        {incomplete && <p role="status">{t('nightCheck.incomplete')}</p>}
        {!query.isError && data && <>
          {data.conflicts.length > 1 && <p>{t('nightCheck.multiple')}</p>}
          <ul>{data.conflicts.map(item => <Conflict key={item.type + item.id} {...props} item={item} />)}</ul>
          {data.state === 'belowMinimum' && data.minNights != null && <p>{t('nightCheck.minimum', {count:data.minNights})}</p>}
          {restrictions && data.conflicts.length === 0 && <p>{t('nightCheck.rules')}</p>}
          {!incomplete && !restrictions && !data.conflicts.length && data.state === 'ok' && <p>{t('nightCheck.clear')}</p>}
        </>}
        <button type="button" className="min-h-11 font-medium underline" onClick={() => void query.refetch()}>
          {t('nightCheck.refresh')}
        </button>
      </>}
      {connector && mirrored !== false && <LastChanges {...props} />}
    </div>
  );
}

export function NightAvailability(props: Props) {
  const { t, i18n } = useTranslation();
  const [open,setOpen] = useState(false);
  return (
    <section className="border-y text-sm">
      <button type="button" aria-expanded={open} data-testid="night-availability-open" onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-semibold">
        {t('nightCheck.title', {date:formatStayDate(props.date,i18n.language,{day:'numeric',month:'long'})})}
        <ChevronDown className={open ? 'size-4 rotate-180' : 'size-4'} aria-hidden="true" />
      </button>
      {open && <NightResult {...props} />}
    </section>
  );
}
