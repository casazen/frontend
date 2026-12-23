import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrushCleaning, Check, ChevronRight, type LucideIcon } from 'lucide-react';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { UnreadMessagesBadge } from '@/components/shared/unread-messages-badge';
import { Button } from '@/components/ui/button';
import { HOME_ACTION } from './home-action';
import { useApproveBookingRequest, useDeclineBookingRequest } from '@/queries/use-bookings';
import { useRefreshDashboard } from '@/queries/use-dashboard';
import { cn } from '@/lib/utils';
import { ChannelBadge } from '@/features/messages/components/channel-badge';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import { useTaskPanelParams } from '@/features/stay-journey/task-panel-params';
import type { HomeRow, RowAction } from '../lib/home-model';
import { CleaningAssignButton } from './cleaning-assign';
import { ReminderStatus } from './reminder-status';
import { NoteLine } from './note-line';

const OPEN =
  'group/open flex min-h-11 min-w-0 flex-col justify-center rounded-md text-left outline-hidden ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

type ActionVariant = 'default' | 'outline';

function RespondButtons({ action, name, variant }: { action: Extract<RowAction, { kind: 'respond' }>; name: string; variant: ActionVariant }) {
  const { t } = useTranslation();
  const approve = useApproveBookingRequest();
  const decline = useDeclineBookingRequest();
  const refresh = useRefreshDashboard();
  const [declining, setDeclining] = useState(false);
  return (
    <>
      <Button
        variant={variant}
        size="sm"
        className={HOME_ACTION}
        loading={approve.isPending}
        aria-label={t('dashboard.row.actionFor', { action: action.label, name })}
        onClick={() => approve.mutate(action.bookingId, { onSettled: refresh })}
      >
        {action.label}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className={HOME_ACTION}
        aria-label={t('dashboard.row.actionFor', { action: t('booking.requests.decline'), name })}
        onClick={() => setDeclining(true)}
      >
        {t('booking.requests.decline')}
      </Button>
      <ConfirmationDialog
        open={declining}
        onOpenChange={setDeclining}
        title={t('dashboard.todo.decline.title')}
        description={t('dashboard.todo.decline.description')}
        confirmLabel={t('booking.requests.decline')}
        variant="destructive"
        isLoading={decline.isPending}
        onConfirm={() => decline.mutate({ id: action.bookingId, data: {} }, { onSuccess: () => setDeclining(false), onSettled: refresh })}
      />
    </>
  );
}

function TaskButton({ action, ariaLabel, variant, panel }: { action: Extract<RowAction, { kind: 'task' }>; ariaLabel: string; variant: ActionVariant; panel?: boolean }) {
  const { openTask } = useTaskPanelParams();
  return (
    <Button type="button" variant={variant} size="sm" className={cn(HOME_ACTION, panel && 'min-w-0')} aria-label={ariaLabel} onClick={() => openTask(action.type, action.bookingId)}
      data-testid="home-work-task-action">
      {action.label}
    </Button>
  );
}

export function RowActionControl({ action, name, variant = 'outline', panel }: { action: RowAction; name: string; variant?: ActionVariant; panel?: boolean }) {
  const { t } = useTranslation();
  const ariaLabel = t('dashboard.row.actionFor', { action: action.label, name });
  switch (action.kind) {
    case 'link':
      return (
        <Button asChild variant={variant} size="sm" className={cn(HOME_ACTION, panel && 'min-w-0')}>
          <Link to={action.to} aria-label={ariaLabel}>
            {action.label}
          </Link>
        </Button>
      );
    case 'respond':
      return <RespondButtons action={action} name={name} variant={variant} />;
    case 'task':
      return <TaskButton action={action} ariaLabel={ariaLabel} variant={variant} panel={panel} />;
    case 'cleaning':
      return <CleaningAssignButton action={action} name={name} className={cn(HOME_ACTION, panel && 'min-w-0')} variant={variant} panel={panel} />;
  }
}

function RowSub({ row, propertyPhotos, className }: { row: HomeRow; propertyPhotos?: ReadonlyMap<string, readonly string[]>; className?: string }) {
  if (!row.property && !row.sub) return null;
  const photos = row.property?.id ? propertyPhotos?.get(row.property.id) : undefined;
  return (
    <span className={cn('block min-w-0 text-sm text-pretty break-words', className)}>
      {row.property && photos?.length ? (
        <PropertyNameWithThumb name={row.property.name} photoUrls={photos} className="max-w-full align-middle" />
      ) : row.property?.name}
      {row.property && row.sub ? ' · ' : null}
      {row.sub}
    </span>
  );
}

interface HomeRowItemProps {
  row: HomeRow;
  icon?: LucideIcon;
  /** The deadline above the title ("Da fare"), instead of under it. */
  noteFirst?: boolean;
  className?: string;
  propertyPhotos?: ReadonlyMap<string, readonly string[]>;
}

export function HomeRowItem({ row, icon: Icon, noteFirst = false, className, propertyPhotos }: HomeRowItemProps) {
  const { t } = useTranslation();
  const drawer = useDetailDrawer();
  const { search } = useLocation();
  const note = row.note ? <NoteLine note={row.note} /> : null;
  const stayCleaning = row.stayCleaning ? <span className="block" data-testid="home-row-cleaning"><NoteLine note={row.stayCleaning} icon={BrushCleaning} /></span> : null;
  const done = row.done === true;

  if (row.kind === 'arrivals' && row.arrivalTask) {
    const task = row.arrivalTask;
    const urgent = task.note?.tone === 'danger';
    return (
      <li data-testid="home-row" data-kind="arrivals" className={cn('border-l-4 py-2.5', urgent ? 'border-l-danger bg-danger-soft/40' : 'border-l-warning bg-warning-soft/40', className)}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="min-w-0 wrap-anywhere font-semibold">{row.title}</h3>
          <span className="text-sm text-muted-foreground">{row.arrivalDates}</span>
        </div>
        <RowSub row={{ ...row, sub: row.guestCount }} propertyPhotos={propertyPhotos} className="mt-1 text-muted-foreground" />
        <div className="mt-1 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 text-sm">
            <NoteLine note={{ tone: urgent ? 'danger' : 'warning', text: t(task.identityPending ? 'checkInFollowUp.identityPending' : 'dashboard.today.action.pending') }} />
            <p className="order-last basis-full wrap-anywhere text-foreground/80">{task.sub || row.note?.text}</p>
            {task.note && task.checkInArrival && <NoteLine note={task.note} />}
            {task.showReminder && row.bookingId && <ReminderStatus bookingId={row.bookingId} />}
          </div>
          <Button asChild size="sm" className={HOME_ACTION}>
            <Link to={task.to} state={{ arrivalsSearch: search }} aria-label={t('dashboard.row.actionFor', { action: t('dashboard.today.action.openPending'), name: row.title })}>
              {t('dashboard.today.action.openPending')}<ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          </Button>
        </div>
      </li>
    );
  }

  if (row.kind && row.kind !== 'arrivals') {
    return (
      <li data-testid="home-row" data-kind={row.kind} data-done={done || undefined}
        className={cn('flex flex-wrap items-center gap-x-2 py-1 hover:bg-muted/50', className)}>
        <Link to={row.to} className={cn(OPEN, 'flex-1 basis-52 py-1')}
          onClick={event => {
            if (row.bookingId && drawer.open('booking', row.bookingId, { opener: event.currentTarget })) event.preventDefault();
          }}>
          <span className="flex w-full items-start gap-2">
            {Icon && <Icon aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />}
            <span className="min-w-0 flex-1 wrap-anywhere">
              <span className="sr-only">{t(`dashboard.today.kinds.${row.kind}`)} </span>
              <span className="font-semibold">{row.title}</span>
              <span className="ml-2 text-sm text-muted-foreground">{row.sub}</span>
              <span className="flex flex-wrap items-center gap-x-2">
                <RowSub row={{ ...row, sub: undefined }} propertyPhotos={propertyPhotos} className="text-muted-foreground" />
                {note}
              </span>
              {stayCleaning}
            </span>
            {!row.action && <ChevronRight aria-hidden="true" className="size-4 self-center" />}
          </span>
        </Link>
        {row.action && <RowActionControl action={row.action} name={row.title} />}
      </li>
    );
  }

  if (row.kind === 'arrivals') {
    return (
      <li data-testid="home-row" data-kind={row.kind} data-done={done || undefined}>
        <Link
          to={row.to}
          state={{ arrivalsSearch: search }}
          className={cn('group grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 rounded-md py-2 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:grid-cols-[auto_minmax(0,1fr)_auto]', className)}
        >
          {Icon ? <Icon aria-hidden="true" className="mt-0.5 size-5 text-muted-foreground" /> : null}
          <span className="col-start-2 min-w-0 space-y-1">
            <span className="block break-words font-semibold">{row.title}</span>
            <RowSub row={row} propertyPhotos={propertyPhotos} className="text-muted-foreground" />
            {note}
            {stayCleaning}
          </span>
          <span className="col-start-3 inline-flex items-center gap-1 self-center text-sm font-semibold text-muted-foreground group-hover:underline">
            <span className="max-sm:sr-only">{t('dashboard.today.action.openCheckIn')}</span><ChevronRight aria-hidden="true" className="size-4" />
          </span>
        </Link>
      </li>
    );
  }

  return (
    <li
      data-testid="home-row"
      data-kind={row.kind}
      data-done={done || undefined}
      className={cn(
        'grid gap-x-3 gap-y-1 py-3 sm:items-center',
        Icon ? 'grid-cols-[auto_minmax(0,1fr)] sm:grid-cols-[auto_minmax(0,1fr)_auto]' : 'grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-4',
        className,
      )}
    >
      {Icon ? (
        <span
          aria-hidden="true"
          className={cn('mt-0.5 self-start', done ? 'text-success-foreground' : 'text-muted-foreground')}
        >
          {done ? <Check className="size-5" /> : <Icon className="size-5" />}
        </span>
      ) : null}

      <div className="min-w-0">
        {noteFirst ? note : null}
        <Link
          to={row.to}
          className={OPEN}
          onClick={(event) => {
            // The drawer of the booking, when there is one; otherwise (or on a page without the drawer) the link goes to the page.
            if (row.bookingId && drawer.open('booking', row.bookingId, { opener: event.currentTarget })) event.preventDefault();
          }}
        >
          <span className={cn('block break-words font-semibold group-hover/open:underline', done && 'text-foreground/70')}>
            {row.title}
            {row.channel ? <span className="ml-2 inline-flex align-middle"><ChannelBadge channel={row.channel} /></span> : null}
            {row.unread ? <UnreadMessagesBadge count={row.unread} className="ml-2 align-middle" /> : null}
          </span>
          <RowSub row={row} propertyPhotos={propertyPhotos} className="text-foreground/70" />
        </Link>
        {noteFirst ? null : note}
      </div>

      {row.action ? (
        <div className={cn('flex flex-wrap items-center gap-2 pt-1 sm:justify-end sm:pt-0', Icon ? 'col-start-2 sm:col-start-3' : 'col-start-1 sm:col-start-2')}>
          <RowActionControl action={row.action} name={row.subject ?? row.title} />
        </div>
      ) : null}
    </li>
  );
}
