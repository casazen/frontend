import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StayQueueTiles } from '@/features/stay-journey/stay-queue-tiles';
import { useTaskPanelParams } from '@/features/stay-journey/task-panel-params';
import { blockedArrivalOf } from '@/features/stay-journey/stay-journey-model';
import { useStayTasks } from '@/queries/use-stay-journey';
import type { StayTask } from '@/types/stay-journey.types';

const TODO_PATH = '/app/short-rent/activities';

function BlockedArrival({ task }: { task: StayTask }) {
  const { t } = useTranslation();
  const { openTask } = useTaskPanelParams();
  const reason = task.type === 'identity' || task.type === 'checkin' ? task.type : 'other';
  const action = task.type === 'identity' ? t('dashboard.queues.blocked.openCase') : t(`stayJourney.taskAction.${task.type}`);
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm" data-testid="home-blocked-arrival">
      <AlertTriangle aria-hidden="true" className="size-5 shrink-0 text-destructive" />
      <p className="min-w-0 flex-1 basis-60">
        <span className="font-semibold text-destructive">{t('stayJourney.strip.blocked')}:</span>{' '}
        {t(`dashboard.queues.blocked.${reason}`, { guest: task.guestName, property: task.propertyName, text: task.text })}
      </p>
      <Button type="button" className="min-h-11 shrink-0" onClick={() => openTask(task.type, task.bookingId)} data-testid="home-blocked-arrival-open">
        {action}
      </Button>
    </div>
  );
}

/** The blocked arrival of today and one tile per queue: every tile opens its queue already filtered, the link opens Da fare. */
export function HomeQueues({ today }: { today: string }) {
  const { t } = useTranslation();
  const list = useStayTasks({});
  if (!list.data) return null;
  const blocked = blockedArrivalOf(list.data, today);
  const { counts } = list.data;
  return (
    <div className="space-y-3" data-testid="home-queues">
      {blocked && <BlockedArrival task={blocked} />}
      {counts.all > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <StayQueueTiles counts={counts} testIdPrefix="home-queue-tile" labelPrefix="dashboard.queues.tile" className="max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:pb-1" />
          <p className="text-sm text-muted-foreground">
            {t('dashboard.queues.tilesHint')}{' '}
            <Link to={TODO_PATH} className="font-semibold text-primary-text hover:underline" data-testid="home-queues-see-all">
              {t('dashboard.queues.seeAll', { count: counts.all })}
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
