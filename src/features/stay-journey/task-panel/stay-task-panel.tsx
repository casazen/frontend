import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { useBooking } from '@/queries/use-bookings';
import { invalidateStayWork } from '@/queries/use-stay-journey';
import { useWizardOpenFlag } from '@/store/use-wizard-open-flag';
import type { StayTask, StayTaskType } from '@/types/stay-journey.types';
import { TASK_ICONS, actorKey, stepOfTask, taskKey } from '../stay-journey-model';
import { useTaskPanelParams } from '../task-panel-params';
import { TaskBody } from './task-bodies';

interface StayTaskPanelProps {
  /** The list behind the panel with its filters: Precedente and Successiva move along it. */
  tasks: readonly StayTask[];
  /** On the booking page `?step=` opens the panel for that booking. */
  bookingOfPage?: string;
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function StayTaskPanel({ tasks, bookingOfPage }: StayTaskPanelProps) {
  const { open, openTask, close } = useTaskPanelParams(bookingOfPage);
  // What was just done is said in the panel of the next task, which is a new instance: the sentence lives here.
  const [announce, setAnnounce] = useState('');
  if (!open) return null;
  return (
    <OpenStayTaskPanel
      key={`${open.type ?? open.step}:${open.bookingId}`}
      tasks={tasks}
      open={open}
      openTask={openTask}
      close={() => {
        setAnnounce('');
        close();
      }}
      announce={announce}
      setAnnounce={setAnnounce}
    />
  );
}

function OpenStayTaskPanel({ tasks, open, openTask, close, announce, setAnnounce }: {
  tasks: readonly StayTask[];
  open: NonNullable<ReturnType<typeof useTaskPanelParams>['open']>;
  openTask: (type: StayTaskType, bookingId: string) => void;
  close: () => void;
  announce: string;
  setAnnounce: (text: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  useWizardOpenFlag();
  const index = tasks.findIndex((task) => task.type === open.type && task.bookingId === open.bookingId);
  const task = index >= 0 ? tasks[index] : undefined;
  const booking = useBooking(open.bookingId, { enabled: !task });
  const previous = index > 0 ? tasks[index - 1] : undefined;
  const next = index >= 0 && index < tasks.length - 1 ? tasks[index + 1] : undefined;

  const go = useCallback((target: StayTask | undefined) => {
    if (!target) return;
    setAnnounce('');
    openTask(target.type, target.bookingId);
  }, [openTask, setAnnounce]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || isTyping(event.target)) return;
      if (event.key === 'j' || event.key === 'J') go(previous);
      else if (event.key === 'k' || event.key === 'K') go(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, previous, next]);

  const done = useCallback(() => {
    void invalidateStayWork(client, open.bookingId);
    const following = tasks.find((candidate, position) => position > index && taskKey(candidate) !== taskKey({ type: open.type ?? 'identity', bookingId: open.bookingId }));
    if (index >= 0 && following) {
      const label = t('stayJourney.panel.nextAfterDone', { guest: following.guestName, task: t(`stayJourney.taskType.${following.type}`) });
      setAnnounce(label);
      toast.success(label);
      openTask(following.type, following.bookingId);
    } else {
      toast.success(t('stayJourney.panel.allDone'));
      close();
    }
  }, [client, open, tasks, index, t, openTask, close, setAnnounce]);

  const type = open.type;
  const Icon = type ? TASK_ICONS[type] : null;
  const guestName = task?.guestName
    ?? ([booking.data?.guest?.firstName, booking.data?.guest?.lastName].filter(Boolean).join(' ').trim() || t('booking.messages.guestFallback'));
  const code = task?.bookingCode ?? booking.data?.bookingCode;
  const property = task ? [task.propertyShortCode, task.propertyName].filter(Boolean).join(' ') : booking.data?.propertyName;
  const arrival = task?.arrival ?? booking.data?.checkInDate?.slice(0, 10);
  const step = type ? stepOfTask(type) : open.step;
  const bookingHref = `${BOOKINGS_PATH}/${open.bookingId}${step ? `?step=${step}` : ''}`;

  return (
    <Sheet open onOpenChange={(value) => (value ? undefined : close())}>
      <SheetContent side="right" className="w-full max-w-none overflow-y-auto sm:w-[min(40rem,92vw)] sm:max-w-none" data-testid="stay-task-panel" data-task={type ?? open.step ?? undefined}>
        <div className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2 pe-10 text-xs text-muted-foreground">
            {index >= 0 && <span data-testid="stay-task-position">{t('stayJourney.panel.position', { index: index + 1, total: tasks.length })}</span>}
            <span className="ms-auto inline-flex gap-1">
              <Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-8" disabled={!previous} onClick={() => go(previous)} aria-keyshortcuts="J" data-testid="stay-task-previous">
                <ChevronLeft aria-hidden="true" />{t('stayJourney.panel.previous')}
              </Button>
              <Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-8" disabled={!next} onClick={() => go(next)} aria-keyshortcuts="K" data-testid="stay-task-next">
                {t('stayJourney.panel.next')}<ChevronRight aria-hidden="true" />
              </Button>
            </span>
          </div>
          <header className="space-y-1">
            <SheetTitle className="flex flex-wrap items-center gap-2 font-display text-xl">
              {Icon && <Icon aria-hidden="true" className="size-5 shrink-0" />}
              {type ? t(`stayJourney.taskTitle.${type}`) : t(`stayJourney.steps.${open.step}`)}
              {task?.arrivalBlocked && (
                <span className="inline-flex items-center gap-1 rounded-sm bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive ring-1 ring-inset ring-destructive/40">
                  <AlertTriangle aria-hidden="true" className="size-3.5" />{t('stayJourney.strip.blocked')}
                </span>
              )}
            </SheetTitle>
            <SheetDescription asChild>
              <div className="space-y-0.5 text-sm">
                <p className="font-medium text-foreground">{guestName}</p>
                <p className="text-muted-foreground">
                  {[code, property, arrival ? formatStayDate(arrival, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' }) : null].filter(Boolean).join(' · ')}
                </p>
                {task && (
                  <p className="text-muted-foreground">
                    {t(actorKey(task.actor))}
                    {task.dueAt ? ` · ${t('stayJourney.strip.due', { when: formatRomeDateTime(task.dueAt, i18n.language, { weekday: 'short', hour: '2-digit', minute: '2-digit' }) })}` : ''}
                  </p>
                )}
              </div>
            </SheetDescription>
            <Link to={bookingHref} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary-text hover:underline" data-testid="stay-task-open-booking">
              {t('stayJourney.panel.openBooking')}<ExternalLink aria-hidden="true" className="size-4" />
            </Link>
          </header>
          <p className="sr-only" role="status" aria-live="polite">{announce}</p>
          {type ? (
            <TaskBody
              type={type}
              bookingId={open.bookingId}
              guestName={guestName}
              refId={task?.refId ?? null}
              canDecide={task?.canDecide ?? true}
              text={task?.text}
              arrival={arrival}
              onDone={done}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{t('stayJourney.panel.nothingToDo')}</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
