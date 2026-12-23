import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ChevronDown, ChevronUp, ExternalLink, ScanFace } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { workbenchPathOf } from '@/features/verification/workbench/workbench-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { formatRomeDateTime, formatStayDate, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useBooking } from '@/queries/use-bookings';
import { invalidateStayWork, useStayJourney } from '@/queries/use-stay-journey';
import { useWizardOpenFlag } from '@/store/use-wizard-open-flag';
import type { StayStepKey, StayTask, StayTaskType } from '@/types/stay-journey.types';
import type { AccessCodeDelivery } from '@/types/verification.types';
import { actorKey, stepOfTask, taskKey } from '../stay-journey-model';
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
  const { open, openTask, openStep, close } = useTaskPanelParams(bookingOfPage);
  // What was just done is said in the panel of the next task, which is a new instance: the sentence lives here.
  const [announce, setAnnounce] = useState('');
  const [approved, setApproved] = useState<{ bookingId: string; delivery: AccessCodeDelivery | null } | null>(null);
  if (!open) return null;
  return (
    <OpenStayTaskPanel
      key={`${open.type ?? open.step}:${open.bookingId}`}
      tasks={tasks}
      open={open}
      openTask={openTask}
      openStep={openStep}
      ofBooking={bookingOfPage === open.bookingId}
      approved={approved?.bookingId === open.bookingId ? approved : null}
      setApproved={setApproved}
      close={() => {
        setAnnounce('');
        setApproved(null);
        close();
      }}
      announce={announce}
      setAnnounce={setAnnounce}
    />
  );
}

function OpenStayTaskPanel({ tasks, open, openTask, openStep, ofBooking, approved, setApproved, close, announce, setAnnounce }: {
  tasks: readonly StayTask[];
  open: NonNullable<ReturnType<typeof useTaskPanelParams>['open']>;
  openTask: (type: StayTaskType, bookingId: string) => void;
  openStep: (step: StayStepKey) => void;
  ofBooking: boolean;
  approved: { bookingId: string; delivery: AccessCodeDelivery | null } | null;
  setApproved: (approved: { bookingId: string; delivery: AccessCodeDelivery | null } | null) => void;
  close: () => void;
  announce: string;
  setAnnounce: (text: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  useWizardOpenFlag();
  const index = tasks.findIndex((task) => task.type === open.type && task.bookingId === open.bookingId);
  const task = index >= 0 ? tasks[index] : undefined;
  const phone = useMediaQuery(PHONE_QUERY);
  const { flags } = useFeatureFlags();
  const booking = useBooking(open.bookingId, { enabled: !task || ofBooking });
  const step = open.type ? stepOfTask(open.type) : open.step;
  const journey = useStayJourney(open.bookingId, step !== null);
  const steps = journey.data?.steps ?? [];
  const stepIndex = steps.findIndex((candidate) => candidate.key === step);
  const current = steps[stepIndex];

  // On the booking the arrows follow the path of the stay, then what has to be decided outside it; in a queue they follow the queue.
  const stops: { key: string; open: () => void }[] = ofBooking
    ? [
      ...steps.map((candidate) => ({ key: candidate.key as string, open: () => openStep(candidate.key) })),
      ...tasks.filter((candidate) => stepOfTask(candidate.type) === null).map((candidate) => ({ key: taskKey(candidate), open: () => openTask(candidate.type, candidate.bookingId) })),
    ]
    : tasks.map((candidate) => ({ key: taskKey(candidate), open: () => openTask(candidate.type, candidate.bookingId) }));
  const here = stops.findIndex((stop) => stop.key === (ofBooking && step ? step : taskKey({ type: open.type ?? 'identity', bookingId: open.bookingId })));
  const previous = here > 0 ? stops[here - 1] : undefined;
  const next = here >= 0 ? stops[here + 1] : undefined;

  const go = (target: { open: () => void } | undefined) => {
    if (!target) return;
    setAnnounce('');
    setApproved(null);
    target.open();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || isTyping(event.target)) return;
      if (event.key === 'j' || event.key === 'J') go(previous);
      else if (event.key === 'k' || event.key === 'K') go(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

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
  const guestName = task?.guestName
    ?? ([booking.data?.guest?.firstName, booking.data?.guest?.lastName].filter(Boolean).join(' ').trim() || t('booking.messages.guestFallback'));
  const code = task?.bookingCode ?? booking.data?.bookingCode;
  const property = task ? [task.propertyShortCode, task.propertyName].filter(Boolean).join(' ') : booking.data?.propertyName;
  const arrival = task?.arrival ?? booking.data?.checkInDate?.slice(0, 10);
  const bookingHref = `${BOOKINGS_PATH}/${open.bookingId}${step ? `?step=${step}` : ''}`;

  const openBooking = (
    <Link to={bookingHref} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline" data-testid="stay-task-open-booking">
      <ExternalLink aria-hidden="true" className="size-4" />{t('stayJourney.panel.openBooking')}
    </Link>
  );
  const identityCase = type === 'identity' && (task?.canDecide ?? true) && flags.identityOperatorWorkbench;
  const openWorkbench = identityCase && (
    <Link to={workbenchPathOf(open.bookingId)} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline md:text-foreground" data-testid="stay-task-open-workbench">
      {phone ? <ScanFace aria-hidden="true" className="size-4" /> : <ExternalLink aria-hidden="true" className="size-4" />}{t('verification.workbench.openWorkbench')}
    </Link>
  );
  const title = type && !step ? t(`stayJourney.taskTitle.${type}`) : t(`stayJourney.steps.${step ?? 'arrival'}`);
  const arrivalTime = booking.data?.agreedCheckInTime ?? booking.data?.expectedArrivalTime;
  const arrivalBlocked = task?.arrivalBlocked ?? journey.data?.arrivalBlocked ?? false;
  const arrivalNote = arrival
    ? {
      blocked: arrivalBlocked,
      text: t(arrival === todayInRome() ? 'verification.workbench.arrivesToday' : 'verification.workbench.arrivesOn', {
        day: formatStayDate(arrival, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' }),
        time: arrivalTime?.slice(0, 5) ?? '',
      }).trim(),
    }
    : undefined;
  const approve = ofBooking && steps.some((candidate) => candidate.key === 'accessCode' && candidate.state !== 'NotRequired')
    ? (delivery: AccessCodeDelivery | null) => {
      void invalidateStayWork(client, open.bookingId);
      setApproved({ bookingId: open.bookingId, delivery });
      setAnnounce(`${t('stayJourney.panel.identityApproved')} ${t('stayJourney.panel.codeUnlocked')}`);
      openStep('accessCode');
    }
    : undefined;

  return (
    <Sheet open onOpenChange={(value) => (value ? undefined : close())}>
      <SheetContent
        side={phone ? 'bottom' : 'right'}
        className={cn('gap-0 bg-card', phone ? 'h-[calc(100dvh-1.5rem)] max-h-none [&>button]:top-[18px]' : 'w-[min(40rem,92vw)] max-w-none sm:max-w-none')}
        data-testid="stay-task-panel"
        data-task={type ?? open.step ?? undefined}
      >
        <div className={cn('flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 px-4 pe-14 sm:px-6 sm:pe-14', phone ? '-mt-2.5 border-b pb-2' : cn('pt-1', !identityCase && 'border-b pb-1'))}>
          <SheetTitle className="min-w-0 flex-1 text-xs font-semibold uppercase tracking-wider text-foreground/75">
            {stepIndex >= 0 ? t('stayJourney.panel.stepPosition', { index: stepIndex + 1, total: steps.length, step: title }) : title}
          </SheetTitle>
          {!ofBooking && index >= 0 && (
            <span className="text-xs text-muted-foreground" data-testid="stay-task-position">{t('stayJourney.panel.position', { index: index + 1, total: tasks.length })}</span>
          )}
          {!phone && openWorkbench}
          <span className="inline-flex">
            <Button type="button" variant="ghost" size="icon" disabled={!previous} onClick={() => go(previous)} aria-label={t(ofBooking ? 'stayJourney.panel.previousStep' : 'stayJourney.panel.previous')} aria-keyshortcuts="J" data-testid="stay-task-previous">
              <ChevronUp aria-hidden="true" className="size-5" />
            </Button>
            <Button type="button" variant="ghost" size="icon" disabled={!next} onClick={() => go(next)} aria-label={t(ofBooking ? 'stayJourney.panel.nextStep' : 'stayJourney.panel.next')} aria-keyshortcuts="K" data-testid="stay-task-next">
              <ChevronDown aria-hidden="true" className="size-5" />
            </Button>
          </span>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-3 sm:px-6">
          <div className={cn('flex flex-wrap gap-x-4', (!identityCase || (!phone && ofBooking)) && 'hidden')}>
            {phone && openWorkbench}
            {identityCase && !ofBooking && openBooking}
          </div>
          <SheetDescription asChild>
            <div className={cn('space-y-0.5 text-sm', identityCase && 'sr-only')}>
              <p className="flex flex-wrap items-center gap-2 text-xl font-semibold text-foreground">
                {guestName}
                {arrivalBlocked && (
                  <StatusPill tone="danger" icon={AlertTriangle}>{t('stayJourney.strip.blocked')}</StatusPill>
                )}
              </p>
              <p className="text-muted-foreground">
                {[code, property, arrival ? formatStayDate(arrival, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' }) : null].filter(Boolean).join(' · ')}
              </p>
              {task && (
                <p className="text-muted-foreground">
                  {t(actorKey(task.actor))}
                  {task.dueAt ? ` · ${t('stayJourney.strip.due', { when: formatRomeDateTime(task.dueAt, i18n.language, { weekday: 'short', hour: '2-digit', minute: '2-digit' }) })}` : ''}
                </p>
              )}
              {!ofBooking && !identityCase && openBooking}
            </div>
          </SheetDescription>
          <p className="sr-only" role="status" aria-live="polite">{announce}</p>
          <div className={cn(!identityCase && 'pb-6')}>
            {type ? (
              <TaskBody
                type={type}
                bookingId={open.bookingId}
                guestName={guestName}
                refId={task?.refId ?? null}
                canDecide={task?.canDecide ?? true}
                text={task?.text ?? current?.text}
                arrival={arrival}
                arrivalNote={arrivalNote}
                delivery={type === 'accessCode' ? approved?.delivery : undefined}
                onApproved={approve}
                onDone={done}
              />
            ) : (
              <p className="text-sm text-muted-foreground">{current?.text || t('stayJourney.panel.nothingToDo')}</p>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
