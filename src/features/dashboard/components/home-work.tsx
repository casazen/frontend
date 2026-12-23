import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { timelineQuery } from '@/features/bookings/lib/host-timeline';
import { blockedArrivalOf, flattenTasks } from '@/features/stay-journey/stay-journey-model';
import { StayTaskPanel } from '@/features/stay-journey/task-panel/stay-task-panel';
import type { PermissionPredicate } from '@/config/route-manifest';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';
import { useHostCalendar } from '@/queries/use-host-calendar';
import { useActivities } from '@/queries/internalActivities';
import { useStayTasks } from '@/queries/use-stay-journey';
import type { DashboardToday } from '@/types/dashboard.types';
import type { HomeRow } from '../lib/home-model';
import { useWaitingPages } from '../use-dashboard-section';
import { activityRows } from '../lib/activity-rows';
import { balanceRows, buildWorkItems, stayTaskRows, workRows } from '../lib/work-model';
import { WorkContext } from './work-context';
import { WorkList } from './work-list';

const CONTEXT_DAYS = 7;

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
}

/** The Cruscotto as one list: what the person has to do today. Picking a line opens what it is about. */
export function HomeWork({ today, rows, propertyId, phone, stayJourney, properties, hasPermission, assignCleaning, loading, incomplete }: HomeWorkProps) {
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
    stayTaskRows(stayTasks, propertyId, t, assignCleaning),
    balanceRows(today, { propertyId, canRecord: hasPermission('short-rent', 'payment.write') }, t, i18n.language),
  );
  const others = activityRows(Array.isArray(activities.data) ? activities.data : [], known, {
    t, exists: (key) => i18n.exists(key), locale: i18n.language, propertyId, hasPermission, pathOf, aiAccess, sdiAccess,
    propertyNames: new Map(properties.map((property) => [property.id, property.name])),
  });
  const items = buildWorkItems([...known, ...others], today, calendar.data);
  const picked = items.find((item) => item.row.id === pickedId) ?? null;

  return (
    <>
      <WorkList
        items={items}
        today={today.today}
        calendar={calendar.data}
        pickedId={picked?.row.id}
        onPick={(item) => setPickedId(item.row.id)}
        loading={loading || mine.isLoading || everyone.isLoading || activities.isLoading}
        incomplete={incomplete || mine.isError || everyone.isError || activities.isError}
        links={waitingPages}
      />
      <WorkContext item={picked} today={today} calendar={calendar.data} onClose={() => setPickedId(null)} phone={phone} />
      {stayJourney ? <StayTaskPanel tasks={stayTasks} /> : null}
    </>
  );
}
