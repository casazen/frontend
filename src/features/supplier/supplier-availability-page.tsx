import { CalendarDays } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ServicePageHeader } from '@/features/supplier/components/service-page-header';
import { AgendaCalendarSync } from './components/agenda-calendar-sync';
import { FocusBlock } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { SkeletonList } from '@/components/ui/skeleton';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getProblemMessage } from '@/lib/api-errors';
import { isStayDate, todayInRome } from '@/lib/stay-dates';
import { useCalendarSyncStatus, usePendingFreeEvents, useSupplierAgendaCalendar, useSupplierConflicts, useSupplierHours, useUpdateSupplierAvailability } from '@/queries/supplier/use-calendar';
import { AgendaConflicts } from './components/agenda-conflicts';
import { AgendaDayView } from './components/agenda-day-view';
import { AgendaMonthView } from './components/agenda-month-view';
import { AgendaToolbar } from './components/agenda-toolbar';
import { AgendaWeekView } from './components/agenda-week-view';
import { FreeEventsBanner } from './components/free-events-banner';
import { WeeklyHoursSection } from './components/weekly-hours-section';
import { conflictSeverities } from './lib/agenda-conflicts';
import { agendaParams, agendaRange, eachDay, readAgendaView, type AgendaView } from './lib/agenda-range';
import { pendingFreeEventDates } from './lib/free-events';
import { buildWorkingDays } from './lib/supplier-agenda';
import { useSupplierPortal } from './delegation/supplier-portal-context';
import { AgendaHourGrid } from './components/agenda-hour-grid';
import { PageHeader } from '@/components/layout/page-header';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

export function SupplierAvailabilityPage() {
  const { t } = useTranslation();
  const { paths, delegation } = useSupplierPortal();
  const [params, setParams] = useSearchParams();
  const phone = useMediaQuery(PHONE_QUERY);
  const { flags } = useFeatureFlags();
  const layout = flags.supplierPortalLayout;
  const today = todayInRome();

  const view = readAgendaView(params.get('vista')) ?? (phone ? 'day' : 'week');
  const requestedDate = params.get('data') ?? '';
  const date = isStayDate(requestedDate) ? requestedDate : today;
  const { from, to } = agendaRange(view, date);
  const [editingHours, setEditingHours] = useState(false);

  const agendaQuery = useSupplierAgendaCalendar(from, to);
  const conflictsQuery = useSupplierConflicts();
  const hoursQuery = useSupplierHours();
  // The calendar feeds are the supplier's own accounts: the agency working on its behalf neither reads nor answers them.
  const freeEventsQuery = usePendingFreeEvents(!delegation);
  const syncQuery = useCalendarSyncStatus(true, !delegation);
  const updateAvailability = useUpdateSupplierAvailability();

  const agenda = agendaQuery.data;
  const freeEvents = freeEventsQuery.data?.items;
  const pendingDates = useMemo(() => pendingFreeEventDates(freeEvents ?? []), [freeEvents]);
  const conflictsData = conflictsQuery.data;
  const conflicts = conflictsData && Array.isArray(conflictsData.items) ? conflictsData.items : undefined;
  const conflictMarks = useMemo(() => conflictSeverities(conflicts), [conflicts]);
  const days = useMemo(
    () =>
      agenda
        ? buildWorkingDays({
            dates: eachDay(from, to),
            workingHours: agenda.workingHours,
            closedDays: agenda.closedDays,
            timeOff: agenda.timeOff,
            blocks: agenda.blocks,
            guestOrders: agenda.guestOrders,
            requests: agenda.requests,
            conflicts: conflictMarks,
          })
        : [],
    [agenda, conflictMarks, from, to],
  );
  const hoursMissing = hoursQuery.data !== undefined && !hoursQuery.data.days.some((day) => day.bands.length > 0);
  const entries = days.reduce((total, day) => total + day.events.length, 0);

  const show = (next: { view?: AgendaView; date?: string }) =>
    setParams(agendaParams(next.view ?? view, next.date ?? date, today), { replace: true });

  const setDayOpen = async (day: string, available: boolean) => {
    try {
      await updateAvailability.mutateAsync([{ date: day, available }]);
      toast.success(t('supplier.availabilityUpdated'));
    } catch (saveError) {
      toast.error(getProblemMessage(saveError, t) ?? t('supplier.availabilitySaveError'));
    }
  };

  // The one thing the page asks for: the answers on the calendar events marked "Disponibile"; if there are none, the hours; if they
  // are set, the jobs whose time does not fit them (without hours every job would be one).
  // A read that failed is the error state of the app (what failed, the server's reason and the retry), not a warning with a button of its own.
  const notice = freeEventsQuery.isError ? (
    <ErrorState testId="free-events-error" title={t('supplier.freeEventsLoadError')} error={freeEventsQuery.error} onRetry={() => void freeEventsQuery.refetch()} />
  ) : freeEventsQuery.isLoading ? (
    <p className="text-sm text-foreground/70" role="status" data-testid="free-events-loading">
      {t('supplier.freeEventsLoading')}
    </p>
  ) : freeEventsQuery.data && freeEventsQuery.data.pendingCount > 0 ? (
    <FreeEventsBanner
      items={freeEventsQuery.data.items}
      pendingCount={freeEventsQuery.data.pendingCount}
      syncing={syncQuery.data?.lastSyncStatus === 'Syncing'}
    />
  ) : hoursMissing ? (
    <FocusBlock
      data-testid="supplier-hours-empty"
      title={t('supplier.hoursNotSetTitle')}
      body={t('supplier.hoursNotSetHint')}
      primary={{ label: t('supplier.hoursSetCta'), onClick: () => setEditingHours(true) }}
    />
  ) : conflictsData && conflicts && conflicts.length > 0 ? (
    <AgendaConflicts items={conflicts} truncated={conflictsData.truncated === true} limit={conflictsData.limit} />
  ) : null;

  const agendaCard = (
    <div className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-2 sm:p-5" data-testid="supplier-agenda">
      <AgendaToolbar
        view={view}
        date={date}
        today={today}
        onViewChange={(next) => show({ view: next })}
        onDateChange={(next) => show({ date: next })}
      />

      {agendaQuery.isError ? (
        <ErrorState
          testId="supplier-availability-error"
          title={t('supplier.availabilityLoadError')}
          error={agendaQuery.error}
          onRetry={() => void agendaQuery.refetch()}
        />
      ) : !agenda ? (
        <SkeletonList items={3} label={t('supplier.availabilityLoading')} />
      ) : (
        <>
          {entries === 0 && view !== 'day' ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="agenda-empty">
              <p className="min-w-0 break-words text-sm text-foreground/70">{t('supplier.agenda.emptyRange')}</p>
              <Button asChild variant="outline" size="sm">
                <Link to={paths.inbox}>{t('supplier.agenda.emptyRangeCta')}</Link>
              </Button>
            </div>
          ) : null}
          {view === 'day' ? (
            days[0] ? (
              <AgendaDayView
                day={days[0]}
                today={today}
                pending={pendingDates.has(days[0].date)}
                busy={updateAvailability.isPending}
                onToggle={(open) => void setDayOpen(days[0].date, open)}
              />
            ) : null
          ) : view === 'week' ? (
            layout ? (
              <AgendaHourGrid days={days} today={today} pendingDates={pendingDates} />
            ) : (
              <AgendaWeekView days={days} today={today} pendingDates={pendingDates} />
            )
          ) : (
            <AgendaMonthView days={days} today={today} pendingDates={pendingDates} />
          )}
        </>
      )}
    </div>
  );

  if (layout) {
    return (
      <div className="min-w-0 space-y-6" data-testid="supplier-availability-page">
        <PageHeader
          title={t('nav.supplierAvailability')}
          description={t('supplier.agenda.description')}
          crumbs="auto"
          primary={{ label: t('supplier.agenda.hours.edit'), onClick: () => setEditingHours(true), variant: 'outline', testId: 'supplier-availability-edit-hours' }}
          mobilePrimary="none"
        />

        {notice}

        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
          {agendaCard}
          <aside className="min-w-0 space-y-6" aria-label={t('supplier.agenda.sideLabel')} data-testid="supplier-availability-side">
            <WeeklyHoursSection panel editing={editingHours} onEditingChange={setEditingHours} />
            {delegation ? null : <AgendaCalendarSync query={syncQuery} />}
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6" data-testid="supplier-availability-page">
      <ServicePageHeader
        icon={CalendarDays}
        title={t('supplier.agenda.title')}
        description={t('supplier.agenda.description')}
        crumbs="auto"
      />

      {delegation ? null : <AgendaCalendarSync query={syncQuery} />}

      {notice}

      {agendaCard}

      <WeeklyHoursSection editing={editingHours} onEditingChange={setEditingHours} />
    </div>
  );
}
