import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarActivityLayer } from '@/features/bookings/components/calendar-activities';
import { timelineQuery } from '@/features/bookings/lib/host-timeline';
import type { CalendarActivity } from '@/features/bookings/use-calendar-activities';
import { addDays } from '@/lib/stay-dates';
import { flattenTasks } from '@/features/stay-journey/stay-journey-model';
import { StayTaskPanel } from '@/features/stay-journey/task-panel/stay-task-panel';
import { useHostCalendar } from '@/queries/use-host-calendar';
import { useStayTasks } from '@/queries/use-stay-journey';
import type { DashboardToday } from '@/types/dashboard.types';
import type { HostCalendarItem } from '@/types/host-calendar.types';
import type { HomeRow } from '../lib/home-model';
import { balanceRows, buildWorkItems, isCheckInWork, propertyLabel, stayOf, stayTaskRows, workRows, type WorkItem } from '../lib/work-model';
import { HomeWeek, WEEK_DAYS } from './home-week';
import { WorkContext, type WorkSubject } from './work-context';
import { WorkList, type WorkFilter } from './work-list';

export type WorkPick =
  | { kind: 'item'; id: string }
  | { kind: 'bar'; item: Extract<HostCalendarItem, { type: 'Booking' }> }
  | { kind: 'activity'; activity: CalendarActivity };

interface HomeWorkProps {
  children: ReactNode;
  today: DashboardToday;
  rows: readonly HomeRow[];
  propertyId: string;
  phone: boolean;
  allHref?: string;
  canReadProperties: boolean;
  /** The stay tasks of the agency, with their panel, as the «Da fare oggi» card of the stay journey had them. */
  stayJourney: boolean;
  canRecordPayment: boolean;
  assignCleaning: boolean;
  /** «Trova i check-in incompleti» of «Oggi» narrows the work to the check-ins until its chip is removed. */
  onlyCheckIn: boolean;
  onClearCheckIn: () => void;
}

/**
 * «Su cosa lavorare», «Di cosa si tratta» and the week of the Planner share one choice: what is picked in one is lit in the others, and
 * a bar of the week narrows the work to its booking.
 */
export function HomeWork({ children, today, rows, propertyId, phone, allHref, canReadProperties, stayJourney, canRecordPayment, assignCleaning, onlyCheckIn, onClearCheckIn }: HomeWorkProps) {
  const { t, i18n } = useTranslation();
  const [pick, setPick] = useState<WorkPick | null>(null);
  const query = useMemo(() => timelineQuery(today.today, WEEK_DAYS, propertyId), [today.today, propertyId]);
  const calendar = useHostCalendar(query);
  const stayList = useStayTasks({ who: 'me' }, stayJourney);
  const stayTasks = useMemo(() => (stayJourney ? flattenTasks(stayList.data) : []), [stayJourney, stayList.data]);
  const allRows = useMemo(() => workRows(
    rows,
    stayTaskRows(stayTasks, propertyId, t, assignCleaning),
    balanceRows(today, { propertyId, canRecord: canRecordPayment }, t, i18n.language),
  ), [rows, stayTasks, propertyId, today, canRecordPayment, assignCleaning, t, i18n.language]);
  const items = useMemo(() => buildWorkItems(allRows, today, calendar.data), [allRows, today, calendar.data]);

  const picked = pick?.kind === 'item' ? items.find((item) => item.row.id === pick.id) : undefined;
  const bar = pick?.kind === 'bar' ? pick.item : undefined;
  const barStay = bar?.type === 'Booking' ? stayOf(bar.id, today, calendar.data) : undefined;
  const activity = pick?.kind === 'activity' ? pick.activity : undefined;
  const subject: WorkSubject | null = picked ? { kind: 'item', item: picked }
    : barStay ? { kind: 'stay', stay: barStay }
      : activity ? { kind: 'activity', activity } : null;
  const highlight = {
    propertyId: picked?.propertyId ?? bar?.propertyId ?? activity?.propertyId,
    bookingId: picked?.bookingId ?? (bar?.type === 'Booking' ? bar.id : undefined) ?? activity?.bookingId,
  };
  const barLabel = barStay ? [barStay.guestName, barStay.bookingCode].filter(Boolean).join(' · ') : '';
  const filters: WorkFilter[] = [
    ...(onlyCheckIn ? [{
      id: 'checkin', text: t('dashboard.work.onlyCheckIn'), clearLabel: t('dashboard.work.showAllWork'), empty: t('dashboard.work.emptyCheckIn'),
      matches: isCheckInWork, onClear: onClearCheckIn,
    }] : []),
    ...(barStay ? [{
      id: 'booking', text: t('dashboard.week.selected', { label: barLabel }), clearLabel: t('dashboard.week.clear'), empty: t('dashboard.work.emptyBooking'),
      matches: (item: WorkItem) => item.bookingId === barStay.bookingId, onClear: () => setPick(null),
    }] : []),
  ];
  const selectedLabel = picked
    ? [picked.row.title, propertyLabel(picked.propertyId, calendar.data?.properties)].filter(Boolean).join(' · ')
    : bar ? barLabel : activity?.title;
  const pickedActivityId = picked?.row.taskType && picked.bookingId ? `work-${picked.row.taskType}-${picked.bookingId}` : activity?.id;

  const pickActivity = (chosen: CalendarActivity) => {
    const work = chosen.workAction && chosen.bookingId
      ? items.find((item) => item.row.taskType === chosen.workAction && item.bookingId === chosen.bookingId)
      : undefined;
    setPick(work ? { kind: 'item', id: work.row.id } : { kind: 'activity', activity: chosen });
  };
  const pickItem = (item: HostCalendarItem) => {
    if (item.type === 'Booking') setPick({ kind: 'bar', item });
  };
  const clear = () => setPick(null);

  return (
    <>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] xl:gap-8">
        <WorkList
          items={items}
          today={today.today}
          calendar={calendar.data}
          pickedId={picked?.row.id}
          filters={filters}
          onPick={(item) => setPick({ kind: 'item', id: item.row.id })}
          allHref={allHref}
        />
        {phone ? null : <WorkContext subject={subject} today={today} calendar={calendar.data} onClose={clear} phone={false} />}
      </div>
      {phone ? <WorkContext subject={subject} today={today} calendar={calendar.data} onClose={clear} phone /> : null}
      {stayJourney ? <StayTaskPanel tasks={stayTasks} /> : null}
      {children}
      <CalendarActivityLayer
        enabled={canReadProperties}
        query={{ from: query.from, to: addDays(query.from, WEEK_DAYS - 1), propertyId: propertyId || undefined }}
        properties={calendar.data?.properties ?? []}
        onPick={pickActivity}
        pickedId={pickedActivityId}
      >
        <HomeWeek
          start={today.today}
          calendar={calendar}
          highlight={highlight}
          selectedLabel={selectedLabel}
          onClear={clear}
          onPickItem={pickItem}
        />
      </CalendarActivityLayer>
    </>
  );
}
