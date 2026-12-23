import { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Mail, Smartphone, type LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { FilterPill, FilterRow, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { ErrorState } from '@/components/shared/error-state';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { NOTIFICATION_PREFERENCES_PATH } from '@/features/profile/notification-preferences-model';
import { useTaskPanelParams } from '@/features/stay-journey/task-panel-params';
import { StayTaskPanel } from '@/features/stay-journey/task-panel/stay-task-panel';
import { useWorkspace } from '@/hooks/use-workspace';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useCheckinQueue } from '@/queries/use-checkin-queue';
import { useProperties } from '@/queries/use-properties';
import { CHECKIN_QUEUE_FILTERS, type CheckinQueueItem } from '@/types/checkin-queue.types';
import { CheckinQueueCard } from './checkin-queue-card';
import { ARRIVAL_WINDOWS, arrivalRange, arrivalWindowOf, queueFilterOf, queueTasks, taskTypeOf } from './checkin-queue-model';

/**
 * Check-in e identità: the daily queue of the next arrivals, built like Richieste ospiti. The decision stays the case of the
 * verification desk, opened in the task panel above the list; the log of the decisions stays in Adempimenti › Registro verifiche.
 */
export function CheckinQueuePage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { hasPermission } = useWorkspace();
  const directBooking = useCommercialModule('direct-booking');
  const filter = queueFilterOf(params.get('filter'));
  const arrival = arrivalWindowOf(params.get('arrival'));
  const propertyId = params.get('property') ?? '';
  const range = arrivalRange(arrival, todayInRome());
  const queue = useCheckinQueue(filter, { ...(propertyId ? { propertyId } : {}), ...(filter === 'closed' ? {} : range) });
  const properties = useProperties();
  const { openTask } = useTaskPanelParams();
  const items = useMemo(() => queue.data?.items ?? [], [queue.data]);
  const canDecide = hasPermission('short-rent', 'verification.decision');
  const tasks = useMemo(() => queueTasks(items, filter, canDecide), [items, filter, canDecide]);
  const counts = queue.data?.counts;

  const set = (key: string, value: string | null) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (value === null || value === '') next.delete(key);
    else next.set(key, value);
    return next;
  }, { replace: true });

  // The notifications of an incomplete check-in link `/app/short-rent/checkin?booking=<id>`: it lands here with that booking's task open.
  const linkedBooking = params.get('task') ? null : params.get('booking');
  useEffect(() => {
    if (linkedBooking) openTask('checkin', linkedBooking);
  }, [linkedBooking, openTask]);

  const open = (item: CheckinQueueItem) => openTask(taskTypeOf(item, filter), item.bookingId);

  return (
    <div className="space-y-[18px]" data-testid="checkin-queue-page">
      <PageHeader title={t('checkinQueue.title')} description={t('checkinQueue.description')} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="flex min-w-0 flex-col gap-3.5" aria-label={t('checkinQueue.listLabel')}>
          <FilterRow
            label={t('listView.filters.title')}
            pillsLabel={t('checkinQueue.filters.label')}
            pills={CHECKIN_QUEUE_FILTERS.map((value) => (
              <FilterPill
                key={value}
                aria-pressed={value === filter}
                count={counts ? counts[value] ?? 0 : undefined}
                onClick={() => setParams(new URLSearchParams(value === 'toVerify' ? {} : { filter: value }), { replace: true })}
                data-testid={`checkin-queue-filter-${value}`}
              >
                {t(`checkinQueue.filters.${value}`)}
              </FilterPill>
            ))}
            end={
              <FiltersMenu
                count={(propertyId ? 1 : 0) + (filter !== 'closed' && arrival !== 'week' ? 1 : 0)}
                onClear={propertyId || arrival !== 'week' ? () => setParams(new URLSearchParams(filter === 'toVerify' ? {} : { filter }), { replace: true }) : undefined}
                triggerTestId="checkin-queue-filters-button"
                panelTestId="checkin-queue-filters-panel"
              >
                <FiltersFields>
                  <Field label={t('checkinQueue.filters.property')}>
                    <Select value={propertyId} onChange={(event) => set('property', event.target.value)} data-testid="checkin-queue-property">
                      <option value="">{t('checkinQueue.filters.allProperties')}</option>
                      {(properties.data ?? []).map((property) => <option key={property.id} value={property.id}>{property.name}</option>)}
                    </Select>
                  </Field>
                  {filter !== 'closed' && (
                    <Segmented
                      label={t('checkinQueue.filters.arrival')}
                      value={arrival}
                      onValueChange={(value) => set('arrival', value === 'week' ? null : value)}
                      options={ARRIVAL_WINDOWS.map((value) => ({ value, label: t(`checkinQueue.filters.window.${value}`), testId: `checkin-queue-arrival-${value}` }))}
                    />
                  )}
                </FiltersFields>
              </FiltersMenu>
            }
          />

          {queue.isPending ? (
            <div role="status" aria-busy="true" className="space-y-3.5">
              <span className="sr-only">{t('checkinQueue.loading')}</span>
              <Skeleton className="h-44 w-full rounded-xl motion-reduce:animate-none" />
              <Skeleton className="h-44 w-full rounded-xl motion-reduce:animate-none" />
            </div>
          ) : queue.isError && !queue.data ? (
            <ErrorState testId="checkin-queue-error" title={t('checkinQueue.loadError')} error={queue.error} onRetry={() => void queue.refetch()} />
          ) : items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border-strong bg-card p-10 text-center text-sm text-foreground/75" data-testid="checkin-queue-empty">
              {t(`checkinQueue.empty.${filter}`)}
            </p>
          ) : (
            items.map((item) => (
              <CheckinQueueCard key={item.bookingId} item={item} filter={filter} onOpen={open}
                canWrite={hasPermission('short-rent', 'booking.write')} canMessage={directBooking && hasPermission('short-rent', 'booking.read')}
                canDecide={canDecide} />
            ))
          )}
        </section>

        <aside className="flex flex-col gap-3.5 text-sm" aria-label={t('checkinQueue.side.label')}>
          <section className="flex flex-col gap-3 rounded-xl border bg-card p-[18px]">
            <h2 className="m-0 text-[15px] font-bold">{t('checkinQueue.side.channelsTitle')}</h2>
            <Channel icon={Bell} tile="bg-primary-soft text-primary-text" title={t('checkinQueue.side.app')} hint={t('checkinQueue.side.appHint')} />
            <Channel icon={Smartphone} tile="bg-[var(--salvia-100)] text-[var(--salvia-600)]" title={t('checkinQueue.side.push')} hint={t('checkinQueue.side.pushHint')} />
            <Channel icon={Mail} tile="bg-info-soft text-info-foreground" title={t('checkinQueue.side.email')} hint={t('checkinQueue.side.emailHint')} />
            <Link to={NOTIFICATION_PREFERENCES_PATH} className="min-h-11 content-center text-[13px] font-semibold text-primary-text hover:underline">
              {t('checkinQueue.side.change')}
            </Link>
          </section>
          <section className="flex flex-col gap-2 rounded-xl bg-surface-2 p-[18px] text-[13px] leading-normal text-foreground/85">
            <h2 className="m-0 text-[15px] font-bold text-foreground">{t('checkinQueue.side.rulesTitle')}</h2>
            <p>{t('checkinQueue.side.ruleCode')}</p>
            <p>{t('checkinQueue.side.ruleManual')}</p>
            <p>{t('checkinQueue.side.rulePhotos')}</p>
            <p>{t('checkinQueue.side.ruleReminder')}</p>
            <p>{t('checkinQueue.side.ruleTicino')}</p>
            <p>
              {t('checkinQueue.side.ruleLog')}{' '}
              <Link to="/app/short-rent/verifications" className="font-semibold text-primary-text hover:underline">{t('nav.verificationLog')}</Link>
            </p>
          </section>
        </aside>
      </div>

      <StayTaskPanel tasks={tasks} />
    </div>
  );
}

function Channel({ icon: Icon, tile, title, hint }: { icon: LucideIcon; tile: string; title: string; hint: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden="true" className={cn('grid size-[34px] shrink-0 place-items-center rounded-[9px]', tile)}>
        <Icon className="size-[18px]" strokeWidth={1.8} />
      </span>
      <div>
        <div className="font-semibold">{title}</div>
        <div className="text-xs text-muted-foreground">{hint}</div>
      </div>
    </div>
  );
}
