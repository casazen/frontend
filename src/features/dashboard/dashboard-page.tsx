import { useAppShell } from '@/components/layout/app-shell-context';
import { useUiStore } from '@/store/ui-store';
import { useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, CalendarRange, ChartNoAxesColumn, ListChecks, Plus, Workflow, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AGENTS_PATH } from '@/features/agents/agents-paths';
import { TodayAgents } from '@/features/agents/places/today-agents';
import { useActiveFlows } from '@/features/agents/places/use-active-flows';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { FocusBlock } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { SkeletonCard, SkeletonLine } from '@/components/ui/skeleton';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { usePendingVerifications } from '@/queries/verification';
import { toReview } from '@/features/verification/lib/verification-stage';
import { useRoutines } from '@/queries/routines';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { useWorkspace } from '@/hooks/use-workspace';
import { requestInterventionPath } from '@/features/service-requests/interventions/paths';
import { complianceActionRoute } from '@/lib/compliance-routes';
import { cn } from '@/lib/utils';
import { formatStayDate } from '@/lib/stay-dates';
import { useMessageHubThreads } from '@/queries/use-message-hub';
import { useDashboardIcalFeeds, useDashboardOverview, useDashboardToday } from '@/queries/use-dashboard';
import { useProperties } from '@/queries/use-properties';
import { usePropertyPhotoMap } from '@/queries/use-property-photo-map';
import { useCurrentUser } from '@/queries/use-users';
import { planResumeHref } from '@/features/onboarding/plan-resume';
import { usePlanResume } from '@/features/onboarding/use-plan-resume';
import { useSectionPages } from './use-dashboard-section';
import { HomeFilterBar } from './components/home-filter-bar';
import { HomeKpis } from './components/home-kpis';
import { HomeNumbersPanel } from './components/home-numbers-panel';
import { HomeQueues } from './components/home-queues';
import { HomeWork } from './components/home-work';
import { OtaStatusCard } from './components/ota-status-card';
import { TodayCard } from './components/today-card';
import type { TodayHeader } from './components/today-cards';
import { TODO_LIST_PATH } from '@/features/todo/lib/todo-model';
import { TodoSection } from './components/todo-section';
import { StayTodayCard } from '@/features/stay-journey/stay-today-card';
import { buildTodayRows, buildTodoRows, daySummary, organizeDay } from './lib/home-model';
import { overviewQueryFor, parseHomePeriod } from './lib/home-period';

function ResumeOnboardingLink({ userId, orgId }: { userId?: string; orgId?: string }) {
  const { t } = useTranslation();
  const { step } = usePlanResume(userId, orgId);
  return step ? (
    <Link className="inline-flex items-center py-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
      data-testid="home-resume-onboarding" to={planResumeHref(step)}>
      {t('commercial.resume')}
    </Link>
  ) : null;
}

const TWO_COLUMNS = 'grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-8';

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const phone = useMediaQuery(PHONE_QUERY);
  const [params, setParams] = useSearchParams();
  const { hasPermission } = useWorkspace();
  const { user } = useCurrentUser();
  const viewKey = useAppShell()?.viewKey;
  const tasksFirst = useUiStore(state => Boolean(viewKey && state.workspaceViews[viewKey]?.tasksFirst));

  const { flags } = useFeatureFlags();
  const otaEnabled = flags.otaPartnerApi;
  const queuesLook = flags.dashboardQueues;
  const queueTiles = queuesLook && flags.stayJourney;
  const canWrite = hasPermission('short-rent', 'booking.write');
  const canReadBookings = hasPermission('short-rent', 'booking.read');
  const canWriteProperty = hasPermission('short-rent', 'property.write');
  const canRequestService = hasPermission('short-rent', 'servicerequest.write');
  const canOpenPath = useCommercialRouteAccess();
  const showRoutineStatus = flags.routines && canWriteProperty && hasPermission('short-rent', ORG_BILLING_ADMIN_PERMISSION) && canOpenPath('/app/short-rent/automations');
  const routines = useRoutines(showRoutineStatus);
  const activeRoutineCount = showRoutineStatus && routines.isSuccess
    ? routines.data.filter(routine => routine.active && !routine.testMode).length
    : 0;

  const agents = useActiveFlows();

  const canReadProperties = hasPermission('short-rent', 'property.read');
  const properties = useProperties({ mode: 'short' }, { enabled: canReadProperties });
  const propertyPhotos = usePropertyPhotoMap(canReadProperties);
  const propertyList = useMemo(() => (Array.isArray(properties.data) ? properties.data : []), [properties.data]);
  // Keep the scope of a deep link even if the property was removed or the caller cannot read its name.
  const propertyId = params.get('propertyId') ?? '';
  const canOpenReports = hasPermission('short-rent', 'payment.read') && canOpenPath('/app/short-rent/reports');
  // With the unified navigation the Cruscotto is only the work of the day (the product owner, 2026-12-19): the numbers of the month,
  // «I numeri essenziali» and the revenue chart are «Il mese» of Report. Who cannot open Report keeps them here, so nothing is lost.
  const moneyHere = !flags.unifiedNavigation || !canOpenReports;
  const analytics = moneyHere && (params.get('view') === 'analytics' || (!params.has('view') && params.has('period')));
  const period = parseHomePeriod(params.get('period'));
  const askedCurrency = params.get('currency') ?? '';
  const showAllTodo = params.get('todo') === 'all';

  const today = useDashboardToday(canReadBookings);
  const canReview = flags.checkInFollowUp && hasPermission('short-rent', 'verification.decision');
  const reviews = usePendingVerifications(canReview);
  const overview = useDashboardOverview(overviewQueryFor(period, propertyId, askedCurrency), canReadBookings);
  const feeds = useDashboardIcalFeeds(canReadProperties && canReadBookings);
  const feedList = useMemo(() => (Array.isArray(feeds.data) ? feeds.data : []), [feeds.data]);
  const threads = useMessageHubThreads({ needsReply: true, pageSize: 20 }, hasPermission('short-rent', 'booking.read'));
  const threadList = useMemo(() => threads.data?.items ?? [], [threads.data]);

  const setQuery = useCallback(
    (changes: Record<string, string | null>) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const todayRows = useMemo(
    () => (today.data ? buildTodayRows(today.data, {
      propertyId, canWrite, routines: showRoutineStatus && routines.isSuccess ? routines.data : undefined,
      payment: { show: queuesLook, record: queuesLook && hasPermission('short-rent', 'payment.write') }, mergeStayCleaning: queuesLook,
    }, { t, locale, agents: agents.on }) : []),
    [today.data, propertyId, canWrite, agents.on, showRoutineStatus, routines.isSuccess, routines.data, queuesLook, hasPermission, t, locale],
  );
  const todoRows = useMemo(
    () => (today.data ? buildTodoRows(today.data, feedList, {
      propertyId, canWrite, hasPermission, threads: threadList,
      reviews: canReview ? toReview(reviews.data) : [],
    }, { t, locale }) : []),
    [today.data, feedList, threadList, canReview, reviews.data, propertyId, canWrite, hasPermission, t, locale],
  );

  const onlyCheckIn = flags.checkInFollowUp && params.get('todo') === 'checkin';
  const day = organizeDay(todayRows, todoRows, params.get('today'), flags.checkInFollowUp);
  const priorities = onlyCheckIn ? todoRows : day.tasks;
  const incomplete = threads.isError || (canReview && reviews.isError) || (canReadProperties && feeds.isError);
  const noActivePropertyYet = canReadBookings && overview.data?.propertyCount === 0 && !propertyId && canWriteProperty;
  const workHere = flags.dashboardPlanner && canReadBookings && !noActivePropertyYet && !analytics;
  const sectionPages = useSectionPages(workHere);
  const loading = threads.isLoading || reviews.isLoading || (canReadProperties && feeds.isLoading);
  // The card of the stay tasks has its own «Tutto in ordine»: with the tiles it stays, so the blocked arrival can open its panel.
  const sections = onlyCheckIn ? ['tasks'] : !priorities.length && !loading && !incomplete && !queueTiles
    ? ['today'] : tasksFirst ? ['tasks', 'today'] : ['today', 'tasks'];

  const createBooking = canWrite
    ? { label: t(queuesLook ? 'dashboard.queues.createBooking' : 'dashboard.actions.createBooking'), icon: Plus, to: '/app/short-rent/bookings/create', testId: 'home-create-booking' }
    : undefined;
  const firstName = user?.firstName?.includes('@') ? undefined : user?.firstName?.trim();
  const noActiveProperty = noActivePropertyYet;
  const pendingActivation = today.data?.todo.items.find((item) => item.action === 'ActivateProperty');
  const dayLine = canReadBookings && today.data && !today.isError && !noActiveProperty
    ? t(firstName ? 'dashboard.queues.greeting' : 'dashboard.queues.greetingNoName', {
        name: firstName,
        date: formatStayDate(today.data.today, locale, { weekday: 'long', day: 'numeric', month: 'long' }),
        summary: daySummary(today.data, { t, locale }),
      })
    : undefined;
  const dailyKpis = queuesLook && !analytics;

  const activationRoute = pendingActivation
    ? complianceActionRoute({ action: 'ActivateProperty', propertyId: pendingActivation.propertyId, bookingId: null }, hasPermission)
    : null;

  const agenda = today.data && !today.isError ? (
    <TodayCard
      key="today"
      rows={day.rows}
      today={today.data}
      propertyId={propertyId}
      propertyPhotos={propertyPhotos}
      onFindIncomplete={flags.checkInFollowUp ? () => setQuery({ todo: 'checkin' }) : undefined}
    />
  ) : null;

  const cardsHere = workHere && flags.dashboardTodayCards && today.data !== undefined && !today.isError;
  const pageHeader = (content?: TodayHeader) => (
    <PageHeader
      title={content ? content.title : queuesLook ? t('nav.dashboard') : firstName ? t('dashboard.title', { name: firstName }) : t('dashboard.titleNoName')}
      description={content ? content.description : queuesLook ? dayLine : canReadBookings && today.data && !today.isError && !noActiveProperty && !flags.checkInFollowUp ? formatStayDate(today.data.today, locale, { weekday: 'long', day: 'numeric', month: 'long' }) : undefined}
      action={content ? content.action : queuesLook && canReadBookings && !workHere ? (
        <Button asChild variant="outline" className="max-md:min-h-11">
          <Link to="/app/short-rent/bookings/calendar" data-testid="home-open-planner"><CalendarRange aria-hidden="true" />{t('dashboard.queues.openPlanner')}</Link>
        </Button>
      ) : undefined}
      primary={workHere || (phone && !queuesLook) ? undefined : createBooking}
      sectionTabs={!workHere}
      secondary={[
        ...(workHere && createBooking ? [createBooking] : []),
        ...(workHere ? [{ label: t('dashboard.queues.openPlanner'), icon: CalendarRange, to: '/app/short-rent/bookings/calendar', testId: 'home-open-planner' }] : []),
        ...sectionPages,
        ...(content && !sectionPages.some((page) => page.to === TODO_LIST_PATH) ? [{ label: t('todayCards.allActivities'), icon: ListChecks, to: TODO_LIST_PATH }] : []),
        ...(canReadBookings && moneyHere ? [{ label: t(analytics ? 'nav.dashboard' : 'dashboard.numbers.label'), icon: ChartNoAxesColumn, onClick: () => setQuery({ view: analytics ? null : 'analytics', period: null }) }] : []),
        ...(!moneyHere && canOpenReports ? [{ label: t('dashboard.kpi.openReport'), icon: ChartNoAxesColumn, to: '/app/short-rent/reports', testId: 'home-open-report' }] : []),
        ...(!workHere && phone && createBooking && !queuesLook ? [createBooking] : []),
        ...(canWriteProperty ? [{ label: t('dashboard.actions.addProperty'), icon: Building2, to: '/app/short-rent/properties/create' }] : []),
        ...(canRequestService
          ? [{ label: t('dashboard.actions.requestService'), icon: Wrench, to: requestInterventionPath(propertyId || undefined), testId: 'home-request-service' }]
          : []),
        ...(agents.on
          ? [{ label: agents.active > 0 ? t('agents.places.activeFlows', { count: agents.active }) : t('nav.agents'), icon: Workflow, to: AGENTS_PATH, testId: 'home-routines' }]
          : showRoutineStatus && routines.isSuccess
          ? [{
              label: activeRoutineCount > 0 ? t('routines.dashboardActive', { count: activeRoutineCount }) : t(routines.data.length ? 'nav.routines' : 'aiSettings.firstRoutine'),
              icon: Workflow,
              to: routines.data.length ? '/app/short-rent/automations' : '/app/short-rent/automations?view=library',
              testId: 'home-routines',
            }]
          : []),
      ]}
      mobilePrimary="none"
    />
  );

  return (
    <AppShell>
      <div className={cn('space-y-3 md:space-y-6', workHere && !flags.dashboardTodayCards && 'max-w-4xl')} data-testid="sr-home">
        <div className="space-y-4">
          {cardsHere ? null : pageHeader()}
          {flags.octorateOnboarding && <ResumeOnboardingLink userId={user?.id} orgId={user?.org?.id} />}
        </div>

        {cardsHere || noActiveProperty || analytics ? null : <TodayAgents />}

        {canReadBookings && !noActiveProperty && (propertyId || (!workHere && propertyList.length > 1)) ? (
          <HomeFilterBar
            properties={propertyList}
            propertyId={propertyId}
            onPropertyChange={(value) => setQuery({ propertyId: value || null })}
            onReset={() => setQuery({ propertyId: null, period: null, today: null, currency: null })}
          />
        ) : null}

        {queueTiles && !workHere && canReadBookings && !noActiveProperty && !analytics && today.data ? <HomeQueues today={today.data.today} /> : null}

        {workHere && today.data && !today.isError ? (
          <HomeWork
            today={today.data}
            rows={todoRows}
            propertyId={propertyId}
            phone={phone}
            stayJourney={flags.stayJourney}
            properties={propertyList}
            hasPermission={hasPermission}
            assignCleaning={flags.dashboardCleaningAssign}
            loading={loading}
            incomplete={incomplete}
            cut={(threads.data?.totalCount ?? 0) > threadList.length}
            cardsHeader={cardsHere ? (content) => <>{pageHeader(content)}<TodayAgents /></> : undefined}
            onRetry={() => {
              if (threads.isError) void threads.refetch();
              if (reviews.isError) void reviews.refetch();
              if (feeds.isError) void feeds.refetch();
            }}
          />
        ) : noActiveProperty ? (
          <FocusBlock
            kicker={t('dashboard.first.kicker')}
            title={t(activationRoute ? 'dashboard.first.titleResume' : 'dashboard.first.titleNew')}
            body={t('dashboard.first.body')}
            primary={{
              label: t(activationRoute ? 'dashboard.first.ctaResume' : 'dashboard.first.ctaNew'),
              href: activationRoute ?? '/app/short-rent/properties/create',
              testId: 'home-first-property-cta',
            }}
          />
        ) : canReadBookings && !analytics ? (
          <div className={sections.length === 2 || !today.data || today.isError ? TWO_COLUMNS : undefined}>
            {today.data && !today.isError ? (
              sections.map(section => section === 'today' ? (
                agenda
              ) : flags.stayJourney ? (
                <StayTodayCard key="tasks" />
              ) : (
                <TodoSection
                  key="tasks"
                  rows={priorities}
                  propertyPhotos={propertyPhotos}
                  onlyCheckIn={onlyCheckIn}
                  followUp={flags.checkInFollowUp}
                  incomplete={incomplete}
                  loading={loading}
                  showAll={showAllTodo}
                  onToggleAll={() => setQuery({ todo: onlyCheckIn || showAllTodo ? null : 'all' })}
                />
              ))
            ) : today.isError ? (
              <div className="xl:col-span-2">
                <ErrorState
                  title={t('dashboard.error.today')}
                  error={today.error}
                  onRetry={() => {
                    void today.refetch();
                    if (overview.isError) void overview.refetch();
                  }}
                  testId="dashboard-error"
                />
              </div>
            ) : (
              <>
                <SkeletonCard lines={5} />
                <SkeletonCard lines={4} />
              </>
            )}
          </div>
        ) : null}

        {moneyHere && !workHere && canReadBookings && !noActiveProperty && dailyKpis ? (
          overview.data && !overview.isError && !overview.isPlaceholderData ? (
            <HomeKpis overview={overview.data} period={period} canOpenReports={canOpenReports} />
          ) : overview.isError ? (
            today.isError ? null : <ErrorState title={t('dashboard.error.overview')} error={overview.error} onRetry={() => void overview.refetch()} />
          ) : (
            <SkeletonLine lines={3} />
          )
        ) : null}

        {moneyHere && !workHere && canReadBookings && !noActiveProperty && !dailyKpis && (
          <Accordion type="single" collapsible key={analytics || flags.checkInFollowUp ? 'expanded' : 'daily'} defaultValue={analytics || flags.checkInFollowUp ? 'performance' : undefined}
            className="border-y" data-testid="home-performance">
            <AccordionItem value="performance">
              <AccordionTrigger className="min-h-14 py-3 text-lg tracking-tight text-(--ink-800) hover:text-primary-text">
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                  {t('dashboard.numbers.label')}
                  <span className="wrap-anywhere text-sm font-normal text-muted-foreground">
                    {propertyId ? propertyList.find(property => property.id === propertyId)?.name ?? t('dashboard.filter.requestedProperty') : t('dashboard.filter.allProperties')}
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="space-y-4 pb-5">
                <HomeNumbersPanel
                  overview={overview}
                  period={period}
                  askedCurrency={askedCurrency}
                  onPeriod={(value) => setQuery({ period: value === 'month' ? null : value })}
                  onCurrency={(currency) => setQuery({ currency })}
                  quietError={today.isError}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}

        {otaEnabled && (analytics || !moneyHere) ? <OtaStatusCard /> : null}
      </div>
    </AppShell>
  );
}
