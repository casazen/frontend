import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import { STAY_TASK_TYPES, type StayTaskList, type StayTaskType } from '@/types/stay-journey.types';
import { TASK_ICONS, queuePathOf } from './stay-journey-model';

interface StayQueueTilesProps {
  counts: StayTaskList['counts'];
  testIdPrefix: string;
  /** Labels tried before the ones of Da fare: the Cruscotto words some queues its own way. */
  labelPrefix?: string;
  className?: string;
}

/** One tile per queue with something in it: the tile opens the page of the queue with the right filter. */
export function StayQueueTiles({ counts, testIdPrefix, labelPrefix, className }: StayQueueTilesProps) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const types = STAY_TASK_TYPES.filter((type) => (counts.byType[type] ?? 0) > 0);
  if (types.length === 0) return null;
  const labelOf = (type: StayTaskType) => {
    const keys = [`stayJourney.todo.tile.${type}`];
    if (labelPrefix) keys.unshift(`${labelPrefix}.${type}`);
    return t(keys, { count: counts.byType[type] ?? 0 });
  };
  return (
    <ul className={cn('flex flex-wrap gap-2', className)} aria-label={t('stayJourney.todo.queues')}>
      {types.map((type) => {
        const Icon = TASK_ICONS[type];
        const path = queuePathOf(type, flags.checkinQueue);
        return (
          <li key={type} className="shrink-0">
            {path ? (
              <Link to={path} className="inline-flex min-h-11 items-center gap-2 rounded-lg border bg-card px-3 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid={`${testIdPrefix}-${type}`}>
                <Icon aria-hidden="true" className="size-4 shrink-0" />{labelOf(type)}
              </Link>
            ) : <span className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm"><Icon aria-hidden="true" className="size-4" />{labelOf(type)}</span>}
          </li>
        );
      })}
    </ul>
  );
}
