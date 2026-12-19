import { useAppShell } from '@/components/layout/app-shell-context';
import { useUiStore } from '@/store/ui-store';
import { useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, CalendarRange, ChartNoAxesColumn, Plus, Workflow, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
import { Select } from '@/components/ui/select';
import { CurrencyScopeNote, CurrencySelect } from '@/components/finance/currency-choice';
import { offersCurrencyChoice, shownCurrency } from '@/components/finance/currency-scope';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { useWorkspace } from '@/hooks/use-workspace';
import { requestInterventionPath } from '@/features/service-requests/interventions/paths';
import { complianceActionRoute } from '@/lib/compliance-routes';
import { formatStayDate } from '@/lib/stay-dates';
import { useMessageHubThreads } from '@/queries/use-message-hub';
import { useDashboardIcalFeeds, useDashboardOverview, useDashboardToday } from '@/queries/use-dashboard';
import { useProperties } from '@/queries/use-properties';
import { usePropertyPhotoMap } from '@/queries/use-property-photo-map';
import { useCurrentUser } from '@/queries/use-users';
import { planResumeHref } from '@/features/onboarding/plan-resume';
import { usePlanResume } from '@/features/onboarding/use-plan-resume';
import { HomeFilterBar } from './components/home-filter-bar';
import { HomeKpis } from './components/home-kpis';
import { HomeNumbers } from './components/home-numbers';
import { HomeQueues } from './components/home-queues';
import { OtaStatusCard } from './components/ota-status-card';
import { RevenueChart } from './components/revenue-chart';
import { TodayCard } from './components/today-card';
import { TodoSection } from './components/todo-section';
import { StayTodayCard } from '@/features/stay-journey/stay-today-card';
import { buildTodayRows, buildTodoRows, daySummary, organizeDay } from './lib/home-model';
import { HOME_PERIODS, overviewQueryFor, parseHomePeriod } from './lib/home-period';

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

  const canReadProperties = hasPermission('short-rent', 'property.read');
  const properties = useProperties({ mode: 'short' }, { enabled: canReadProperties });
  const propertyPhotos = usePropertyPhotoMap(canReadProperties);
  const propertyList = useMemo(() => (Array.isArray(properties.data) ? properties.data : []), [properties.data]);
  // Keep the scope of a deep link even if the property was removed or the caller cannot read its name.
  const propertyId = params.get('propertyId') ?? '';
  const analytics = params.get('view') === 'analytics' || (!params.has('view') && params.has('period'));
  const period = parseHomePeriod(params.get('period'));
  const askedCurrency = params.get('currency') ?? '';
  const showAllTodo = params.get('todo') === 'all';

  const today = useDashboardToday(canReadBookings);
  const canReview = flags.checkInFollowUp && hasPermission('short-rent', 'verification.decision');
  const reviews = usePendingVerifications(canReview);
  const overview = useDashboardOverview(overviewQueryFor(period, propertyId, askedCurrency), canReadBookings);
  const currencyChoice = offersCurrencyChoice(overview.data?.currencies) ? overview.data.currencies : null;
  const chosenCurrency = shownCurrency(askedCurrency, currencyChoice, overview.data?.currency ?? '');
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
    }, { t, locale }) : []),
    [today.data, propertyId, canWrite, showRoutineStatus, routines.isSuccess, routines.data, queuesLook, hasPermission, t, locale],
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
  const loading = threads.isLoading || reviews.isLoading || (canReadProperties && feeds.isLoading);
  // The card of the stay tasks has its own «Tutto in ordine»: with the tiles it stays, so the blocked arrival can open its panel.
  const sections = onlyCheckIn ? ['tasks'] : !priorities.length && !loading && !incomplete && !queueTiles
    ? ['today'] : tasksFirst ? ['tasks', 'today'] : ['today', 'tasks'];

  const createBooking = canWrite
    ? { label: t(queuesLook ? 'dashboard.queues.createBooking' : 'dashboard.actions.createBooking'), icon: Plus, to: '/app/short-rent/bookings/create', testId: 'home-create-booking' }
    : undefined;
  const firstName = user?.firstName?.includes('@') ? undefined : user?.firstName?.trim();
  const noActiveProperty = canReadBookings && overview.data?.propertyCount === 0 && !propertyId && canWriteProperty;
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

  return (
    <AppShell>
      <div className="space-y-3 md:space-y-6" data-testid="sr-home">
        <div className="space-y-4">
          <PageHeader
            title={queuesLook ? t('nav.dashboard') : firstName ? t('dashboard.title', { name: firstName }) : t('dashboard.titleNoName')}
            description={queuesLook ? dayLine : canReadBookings && today.data && !today.isError && !noActiveProperty && !flags.checkInFollowUp ? formatStayDate(today.data.today, locale, { weekday: 'long', day: 'numeric', month: 'long' }) : undefined}
            action={queuesLook && canReadBookings ? (
              <Button asChild variant="outline" className="max-md:min-h-11">
                <Link to="/app/short-rent/bookings/calendar" data-testid="home-open-planner"><CalendarRange aria-hidden="true" />{t('dashboard.queues.openPlanner')}</Link>
              </Button>
            ) : undefined}
            primary={phone && !queuesLook ? undefined : createBooking}
            secondary={[
              ...(canReadBookings ? [{ label: t(analytics ? 'nav.dashboard' : 'dashboard.numbers.label'), icon: ChartNoAxesColumn, onClick: () => setQuery({ view: analytics ? null : 'analytics', period: null }) }] : []),
              ...(phone && createBooking && !queuesLook ? [createBooking] : []),
              ...(canWriteProperty ? [{ label: t('dashboard.actions.addProperty'), icon: Building2, to: '/app/short-rent/properties/create' }] : []),
              ...(canRequestService
                ? [{ label: t('dashboard.actions.requestService'), icon: Wrench, to: requestInterventionPath(propertyId || undefined), testId: 'home-request-service' }]
                : []),
              ...(showRoutineStatus && routines.isSuccess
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
          {flags.octorateOnboarding && <ResumeOnboardingLink userId={user?.id} orgId={user?.org?.id} />}
        </div>

        {canReadBookings && !noActiveProperty && (propertyList.length > 1 || propertyId) ? (
          <HomeFilterBar
            properties={propertyList}
            propertyId={propertyId}
            onPropertyChange={(value) => setQuery({ propertyId: value || null })}
            onReset={() => setQuery({ propertyId: null, period: null, today: null, currency: null })}
          />
        ) : null}

        {queueTiles && canReadBookings && !noActiveProperty && !analytics && today.data ? <HomeQueues today={today.data.today} /> : null}

        {noActiveProperty ? (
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
                <TodayCard
                  key="today"
                  rows={day.rows}
                  today={today.data}
                  propertyId={propertyId}
                  propertyPhotos={propertyPhotos}
                  onFindIncomplete={flags.checkInFollowUp ? () => setQuery({ todo: 'checkin' }) : undefined}
                />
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

        {canReadBookings && !noActiveProperty && dailyKpis ? (
          overview.data && !overview.isError && !overview.isPlaceholderData ? (
            <HomeKpis overview={overview.data} period={period} canOpenReports={hasPermission('short-rent', 'payment.read') && canOpenPath('/app/short-rent/reports')} />
          ) : overview.isError ? (
            today.isError ? null : <ErrorState title={t('dashboard.error.overview')} error={overview.error} onRetry={() => void overview.refetch()} />
          ) : (
            <SkeletonLine lines={3} />
          )
        ) : null}

        {canReadBookings && !noActiveProperty && !dailyKpis && (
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
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="text-sm font-medium">{t('dashboard.filter.period')}</span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Select
                    size="sm"
                    aria-label={t('dashboard.filter.period')}
                    wrapperClassName="w-auto max-w-full"
                    data-testid="dashboard-period"
                    value={period}
                    onChange={event => setQuery({ period: event.target.value === 'month' ? null : event.target.value })}
                  >
                    {HOME_PERIODS.map(value => <option key={value} value={value}>{t(`dashboard.period.${value}`)}</option>)}
                  </Select>
                  {currencyChoice && chosenCurrency ? (
                    <label className="flex items-center gap-x-3">
                      <span className="text-sm font-medium">{t('finance.currency.label')}</span>
                      <CurrencySelect
                        size="sm"
                        wrapperClassName="w-auto"
                        currencies={currencyChoice}
                        value={chosenCurrency}
                        onValueChange={(currency) => setQuery({ currency })}
                        data-testid="dashboard-currency"
                      />
                    </label>
                  ) : null}
                </div>
              </div>
              {currencyChoice && overview.data?.currency ? (
                <CurrencyScopeNote currency={overview.data.currency} scope="money" testId="home-currency-note" />
              ) : null}
              {overview.data && !overview.isError && !overview.isPlaceholderData ? (
                <HomeNumbers overview={overview.data} period={period} />
              ) : overview.isError ? (
                // One error is enough when the day failed too: its retry reloads both.
                today.isError ? null : (
                  <ErrorState title={t('dashboard.error.overview')} error={overview.error} onRetry={() => void overview.refetch()} />
                )
              ) : (
                <SkeletonLine lines={3} />
              )}
              {overview.data && !overview.isError && !overview.isPlaceholderData ? (
                overview.data.series && overview.data.revenue ? (
                  <RevenueChart series={overview.data.series} currency={overview.data.currency ?? overview.data.revenue.currency} />
                ) : (
                  // Not news, only why the chart is not there (UX round 2026-11): a quiet line instead of a blue box.
                  <p className="text-sm text-foreground/70" data-testid="home-chart-locked">
                    {t('dashboard.chart.locked.title')}. {t('dashboard.chart.locked.text')}
                  </p>
                )
              ) : null}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}

        {analytics && otaEnabled ? <OtaStatusCard /> : null}
      </div>
    </AppShell>
  );
}
