import { useMemo, useState, type ReactNode } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { timelineQuery } from '@/features/bookings/lib/host-timeline';
import { blockedArrivalOf, flattenTasks } from '@/features/stay-journey/stay-journey-model';
import { StayTaskPanel } from '@/features/stay-journey/task-panel/stay-task-panel';
import type { PermissionPredicate } from '@/config/route-manifest';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';
import { bookingsApi } from '@/api/bookings.api';
import { isTruncatedList } from '@/features/todo/lib/todo-model';
import { BOOKINGS_KEY } from '@/queries/use-bookings';
import { useHostCalendar } from '@/queries/use-host-calendar';
import { useActivities } from '@/queries/internalActivities';
import { useStayTasks } from '@/queries/use-stay-journey';
import type { DashboardToday } from '@/types/dashboard.types';
import type { HomeRow } from '../lib/home-model';
import { useWaitingPages } from '../use-dashboard-section';
import { activityRows, withoutReadyTwice } from '../lib/activity-rows';
import { balanceRows, buildWorkItems, stayOf, stayTaskRows, workRows, type WorkItem } from '../lib/work-model';
import { TodayCards, type TodayHeader } from './today-cards';
import { WorkContext } from './work-context';
import { WorkList } from './work-list';

const CONTEXT_DAYS = 7;
// The bookings outside the week that are read to say whose the work is: a bound, so a long list never becomes a burst of requests.
const BOOKINGS_READ = 50;

interface HomeWorkProps {
  today: DashboardToday;
  rows: readonly HomeRow[];
  propertyId: string;
  phone: boolean;
  /** The stay tasks of the agency, with their panel, as the «Da fare oggi» card of the stay journey had them. */
  stayJourney: boolean;
  properties: readonly { id: string; name: string }[];
  hasPermission: PermissionPredicate;
  assignCleaning: boolean;
  loading: boolean;
  incomplete: boolean;
  /** Some of the work read by the page did not fit in its first page. */
  cut: boolean;
  onRetry: () => void;
  /** `DashboardTodayCards`: the work as cards, under a header that counts it. */
  cardsHeader?: (content: TodayHeader) => ReactNode;
}

/** The Cruscotto as one list: what the person has to do today. Picking a line opens what it is about. */
export function HomeWork({ today, rows, propertyId, phone, stayJourney, properties, hasPermission, assignCleaning, loading, incomplete, cut, onRetry, cardsHeader }: HomeWorkProps) {
  const { t, i18n } = useTranslation();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const waitingPages = useWaitingPages();
  const query = useMemo(() => timelineQuery(today.today, CONTEXT_DAYS, propertyId), [today.today, propertyId]);
  const calendar = useHostCalendar(query);
  const mine = useStayTasks({ who: 'me' }, stayJourney);
  const everyone = useStayTasks({}, stayJourney);
  const stayTasks = useMemo(() => {
    if (!stayJourney) return [];
    const tasks = flattenTasks(mine.data);
    // An arrival of today that is blocked needs the host even while the task is up to the guest.
    const blocked = blockedArrivalOf(everyone.data, today.today);
    return blocked && !tasks.some((task) => task.id === blocked.id) ? [blocked, ...tasks] : tasks;
  }, [stayJourney, mine.data, everyone.data, today.today]);
  const canReadActivities = hasPermission('short-rent', 'property.read');
  const activities = useActivities({ enabled: canReadActivities });
  const { aiAccess, sdiAccess } = useFeatureFlags();
  const { pathOf } = useMovedPagePath();
  const known = workRows(
    rows,
    stayTaskRows(stayTasks, propertyId, t, i18n.language, { assignCleaning, canRequest: hasPermission('short-rent', 'servicerequest.write') }),
    balanceRows(today, { propertyId, canRecord: hasPermission('short-rent', 'payment.write'), calendar: calendar.data }, t, i18n.language),
  );
  const activityList = Array.isArray(activities.data) ? activities.data : [];
  const others = activityRows(activityList, known, {
    t, exists: (key) => i18n.exists(key), locale: i18n.language, propertyId, hasPermission, pathOf, aiAccess, sdiAccess,
    propertyNames: new Map(properties.map((property) => [property.id, property.name])),
  });
  const all = withoutReadyTwice(known, others);
  const settled = calendar.isSuccess || calendar.isError;
  const unknownStays = settled ? [...new Set(all.flatMap((row) => (row.bookingId && !stayOf(row.bookingId, today, calendar.data) ? [row.bookingId] : [])))].slice(0, BOOKINGS_READ) : [];
  const read = useQueries({
    queries: unknownStays.map((id) => ({ queryKey: [BOOKINGS_KEY, id], queryFn: () => bookingsApi.getById(id), staleTime: 60_000, retry: false })),
  });
  const bookings = new Map(read.flatMap(({ data }) => (data ? [[data.id, data] as const] : [])));
  const items = buildWorkItems(all, today, calendar.data, new Date(), bookings);
  const picked = items.find((item) => item.row.id === pickedId) ?? null;

  const list = {
    items,
    today: today.today,
    calendar: calendar.data,
    pickedId: picked?.row.id,
    onPick: (item: WorkItem) => setPickedId(item.row.id),
    loading: loading || mine.isLoading || everyone.isLoading || activities.isLoading,
    incomplete: incomplete || mine.isError || everyone.isError || activities.isError,
    onRetry: () => {
      onRetry();
      for (const query of [mine, everyone, activities]) if (query.isError) void query.refetch();
    },
    cut: cut || today.todo.count > today.todo.items.length || isTruncatedList(activityList.length),
    links: waitingPages,
  };

  return (
    <>
      {cardsHeader ? <TodayCards {...list} phone={phone} header={cardsHeader} /> : <WorkList {...list} />}
      <WorkContext item={picked} today={today} calendar={calendar.data} onClose={() => setPickedId(null)} phone={phone} />
      {stayJourney ? <StayTaskPanel tasks={stayTasks} /> : null}
    </>
  );
}
